import { randomUUID } from "node:crypto";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import type { Appointment, AppointmentPriority, Prisma, PrismaClient, VisitType, WaitlistEntry } from "@/src/generated/prisma/client";
import { ApiError, DomainError } from "@/src/server/errors";
import { AvailabilityService, type AvailableSlot } from "@/src/server/services/availability-service";
import { BookingService, isExclusionConstraintViolation } from "@/src/server/services/booking-service";
import { pickEarlierSlot } from "@/src/server/lib/earlier-slot";
import { isPatientProfileComplete } from "@/src/server/lib/patient-profile";
import { priorityScore } from "@/src/server/services/duration-estimator";
import { localDayRangeInTimeZone } from "@/src/server/lib/wall-time";

const NOTIFY_WINDOW_MINUTES = 30;
/** Moving up an existing booking is time-critical (the slot is usually hours away), so the hold is shorter. */
const EARLIER_NOTIFY_WINDOW_MINUTES = 10;
const EARLIER_DECLINE_COOLDOWN_HOURS = 24;
const MINIMUM_SAME_DAY_EARLIER_MINUTES = 60;
const EARLIER_ELIGIBLE_STATUSES = ["CONFIRMED"] as const;
const ACTIVE_WAITLIST_STATUSES = ["WAITING", "NOTIFIED"] as const;
const ACTIVE_APPOINTMENT_STATUSES = ["HELD", "PENDING_PAYMENT", "CONFIRMED", "CHECKED_IN", "IN_CONSULTATION"] as const;
const MAX_ACTIVE_ENTRIES_PER_PATIENT = 3;

const PRIORITY_WEIGHT: Record<AppointmentPriority, number> = { EMERGENCY: 3, URGENT: 2, ROUTINE: 1 };
/** Visit-type ordering requested by the clinic: new consultations, then follow-ups, then routine checkups. */
const VISIT_TYPE_WEIGHT: Record<VisitType, number> = {
  NEW: 3,
  FOLLOW_UP: 2,
  PROCEDURE: 2,
  TELEHEALTH: 1,
  ROUTINE_CHECKUP: 1,
  WALK_IN: 1,
};

function computePriorityScore(priority: AppointmentPriority, visitType: VisitType) {
  return PRIORITY_WEIGHT[priority] * 10 + VISIT_TYPE_WEIGHT[visitType];
}

export type JoinWaitlistInput = {
  patientId: string;
  doctorId: string;
  departmentId: string;
  visitType: VisitType;
  preferredDate: string;
  priority?: AppointmentPriority;
  reason?: string;
  /** When set, the patient already holds this later appointment and only wants to be moved earlier. */
  currentAppointmentId?: string;
};

type MoveResult = { ok: false; error: string } | { ok: true; appointment: Appointment; vacatedDate: string };

type EntryWithAppointment = WaitlistEntry & {
  currentAppointment: Appointment | null;
  declinedOffers: { startsAt: Date }[];
};

type AvailabilityRuleDateRange = {
  dayOfWeek: number;
  effectiveFrom: Date;
  effectiveTo: Date | null;
};

function dateKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

function dateMatchesRule(date: string, rules: AvailabilityRuleDateRange[]) {
  const day = new Date(`${date}T00:00:00.000Z`);
  return rules.some(
    (rule) =>
      day.getUTCDay() === rule.dayOfWeek &&
      date >= dateKey(rule.effectiveFrom) &&
      (!rule.effectiveTo || date <= dateKey(rule.effectiveTo)),
  );
}

function dateRangeForLocalDate(localDate: string, timeZone: string) {
  const localMidday = fromZonedTime(`${localDate}T12:00:00`, timeZone);
  return localDayRangeInTimeZone(localMidday, timeZone);
}

function isMeaningfullyEarlier(slot: Date, current: Date, timeZone: string) {
  const slotDate = formatInTimeZone(slot, timeZone, "yyyy-MM-dd");
  const currentDate = formatInTimeZone(current, timeZone, "yyyy-MM-dd");
  return slotDate < currentDate || current.getTime() - slot.getTime() >= MINIMUM_SAME_DAY_EARLIER_MINUTES * 60_000;
}

function activeSameDayAppointmentWhere(
  patientId: string,
  doctorId: string,
  start: Date,
  end: Date,
  now: Date,
): Prisma.AppointmentWhereInput {
  return {
    patientId,
    doctorId,
    status: { in: [...ACTIVE_APPOINTMENT_STATUSES] },
    startsAt: { gte: start, lt: end },
    OR: [
      { status: { notIn: ["HELD", "PENDING_PAYMENT"] } },
      { holdExpiresAt: null },
      { holdExpiresAt: { gt: now } },
    ],
  };
}

export class WaitlistService {
  constructor(
    private readonly db: PrismaClient,
    private readonly clock: () => Date = () => new Date(),
  ) {}

  private availability(db: PrismaClient | Prisma.TransactionClient = this.db) {
    return new AvailabilityService(db, undefined, this.clock);
  }

  /** Patient asks to be notified if a slot opens for a doctor/date that currently has none. */
  async join(input: JoinWaitlistInput) {
    if (input.currentAppointmentId) return this.joinForEarlierAppointment(input.patientId, input.currentAppointmentId);

    const preferredDate = new Date(`${input.preferredDate}T00:00:00.000Z`);
    if (preferredDate.getTime() < new Date(this.clock().toISOString().slice(0, 10)).getTime()) {
      throw new DomainError("preferredDate must not be in the past");
    }

    const priority = input.priority ?? "ROUTINE";
    const entry = await this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM patients WHERE id = ${input.patientId}::uuid FOR UPDATE`;
      await tx.$queryRaw`SELECT id FROM doctors WHERE id = ${input.doctorId}::uuid FOR UPDATE`;
      const doctor = await tx.doctor.findFirst({
        where: { id: input.doctorId, active: true, departments: { some: { departmentId: input.departmentId } } },
      });
      if (!doctor) throw new DomainError("Doctor is not available for this department");

      const { start, end } = dateRangeForLocalDate(input.preferredDate, doctor.consultationTimezone);
      const sameDayAppointment = await tx.appointment.findFirst({
        where: activeSameDayAppointmentWhere(input.patientId, input.doctorId, start, end, this.clock()),
        select: { id: true },
      });
      if (sameDayAppointment) {
        throw new DomainError("You already have an active appointment with this doctor on that date.", 409, "DUPLICATE_SAME_DAY_BOOKING");
      }

      const sameRequest = await tx.waitlistEntry.findFirst({
        where: {
          patientId: input.patientId,
          doctorId: input.doctorId,
          preferredDate,
          visitType: input.visitType,
          currentAppointmentId: null,
          status: { in: [...ACTIVE_WAITLIST_STATUSES] },
        },
      });
      if (sameRequest) return sameRequest;

      const activeForDoctorDate = await tx.waitlistEntry.findFirst({
        where: {
          patientId: input.patientId,
          doctorId: input.doctorId,
          preferredDate,
          status: { in: [...ACTIVE_WAITLIST_STATUSES] },
        },
        select: { id: true },
      });
      if (activeForDoctorDate) {
        throw new DomainError(
          "You already have an active waiting-list request for this doctor and date.",
          409,
          "WAITLIST_DUPLICATE",
        );
      }

      const activeCount = await tx.waitlistEntry.count({
        where: { patientId: input.patientId, status: { in: [...ACTIVE_WAITLIST_STATUSES] } },
      });
      if (activeCount >= MAX_ACTIVE_ENTRIES_PER_PATIENT) {
        throw new DomainError(
          `You can have up to ${MAX_ACTIVE_ENTRIES_PER_PATIENT} active waiting-list requests. Cancel one before joining another.`,
          409,
          "WAITLIST_LIMIT_REACHED",
        );
      }

      const availableSlots = await this.availability(tx).listSlots(input.doctorId, input.preferredDate, input.visitType);
      if (availableSlots.length > 0) {
        throw new DomainError(
          "Appointments are available for this date. Please book directly instead of joining the waiting list.",
          409,
          "WAITLIST_SLOTS_AVAILABLE",
        );
      }

      return tx.waitlistEntry.create({
        data: {
          patientId: input.patientId,
          doctorId: input.doctorId,
          departmentId: input.departmentId,
          visitType: input.visitType,
          priority,
          preferredDate,
          reason: input.reason,
          priorityScore: computePriorityScore(priority, input.visitType),
        },
      });
    });
    if (entry.status === "WAITING") {
      if (entry.currentAppointmentId) await this.notifyEarlierRequest(entry);
      else await this.notifyNext(entry.doctorId, entry.preferredDate);
    }
    return this.db.waitlistEntry.findUniqueOrThrow({ where: { id: entry.id } });
  }

  /** "Notify me if an earlier appointment becomes available": the patient keeps their booking meanwhile. */
  private async joinForEarlierAppointment(patientId: string, appointmentId: string) {
    const initial = await this.db.appointment.findFirst({
      where: { id: appointmentId, patientId },
      select: { doctorId: true },
    });
    if (!initial) throw new DomainError("Appointment not found", 404);
    const entry = await this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM patients WHERE id = ${patientId}::uuid FOR UPDATE`;
      await tx.$queryRaw`SELECT id FROM doctors WHERE id = ${initial.doctorId}::uuid FOR UPDATE`;
      const appointment = await tx.appointment.findFirst({
        where: { id: appointmentId, patientId },
        include: { doctor: { select: { consultationTimezone: true } } },
      });
      if (!appointment) throw new DomainError("Appointment not found", 404);
      if (appointment.status !== "CONFIRMED" || appointment.startsAt <= this.clock()) {
        throw new DomainError("Only an upcoming confirmed appointment can be added to the earlier-time list", 409);
      }
      const existing = await tx.waitlistEntry.findFirst({
        where: { currentAppointmentId: appointment.id, status: { in: ["WAITING", "NOTIFIED"] } },
      });
      if (existing) return existing;

      const today = formatInTimeZone(this.clock(), appointment.doctor.consultationTimezone, "yyyy-MM-dd");
      const preferredDate = new Date(`${today}T00:00:00.000Z`);
      const activeForDoctorDate = await tx.waitlistEntry.findFirst({
        where: {
          patientId,
          doctorId: appointment.doctorId,
          preferredDate,
          status: { in: [...ACTIVE_WAITLIST_STATUSES] },
        },
        select: { id: true },
      });
      if (activeForDoctorDate) {
        throw new DomainError(
          "You already have an active waiting-list request for this doctor and date.",
          409,
          "WAITLIST_DUPLICATE",
        );
      }
      const activeCount = await tx.waitlistEntry.count({
        where: { patientId, status: { in: [...ACTIVE_WAITLIST_STATUSES] } },
      });
      if (activeCount >= MAX_ACTIVE_ENTRIES_PER_PATIENT) {
        throw new DomainError(
          `You can have up to ${MAX_ACTIVE_ENTRIES_PER_PATIENT} active waiting-list requests. Cancel one before joining another.`,
          409,
          "WAITLIST_LIMIT_REACHED",
        );
      }

      return tx.waitlistEntry.create({
        data: {
          patientId: appointment.patientId,
          doctorId: appointment.doctorId,
          departmentId: appointment.departmentId,
          visitType: appointment.visitType,
          priority: appointment.priority,
          preferredDate,
          currentAppointmentId: appointment.id,
          reason: "Earlier appointment requested",
          priorityScore: computePriorityScore(appointment.priority, appointment.visitType),
        },
      });
    });
    if (entry.status === "WAITING") {
      if (entry.currentAppointmentId) await this.notifyEarlierRequest(entry);
      else await this.notifyNext(entry.doctorId, entry.preferredDate);
    }
    return this.db.waitlistEntry.findUniqueOrThrow({ where: { id: entry.id } });
  }

  async listMine(patientId: string) {
    return this.db.waitlistEntry.findMany({
      where: { patientId },
      include: { doctor: { include: { user: true } }, department: true, currentAppointment: { select: { startsAt: true, status: true } } },
      orderBy: { createdAt: "desc" },
    });
  }

  async cancel(waitlistId: string, patientId: string) {
    const entry = await this.db.waitlistEntry.findFirst({ where: { id: waitlistId, patientId } });
    if (!entry) throw new DomainError("Waitlist entry not found", 404);
    const result = await this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM doctors WHERE id = ${entry.doctorId}::uuid FOR UPDATE`;
      const current = await tx.waitlistEntry.findFirst({ where: { id: waitlistId, patientId } });
      if (!current || !["WAITING", "NOTIFIED"].includes(current.status)) {
        throw new DomainError("Waitlist entry can no longer be cancelled");
      }
      const changed = await tx.waitlistEntry.updateMany({
        where: { id: waitlistId, patientId, status: current.status },
        data: { status: "CANCELLED" },
      });
      if (changed.count !== 1) throw new DomainError("Waitlist entry can no longer be cancelled");
      return {
        updated: await tx.waitlistEntry.findUniqueOrThrow({ where: { id: waitlistId } }),
        wasNotified: current.status === "NOTIFIED",
        current,
      };
    });
    if (result.wasNotified) await this.notifyNext(entry.doctorId, await this.dateForOffer(result.current));
    return result.updated;
  }

  /** The appointment an earlier-slot request protects was cancelled or expired, so the request no longer applies. */
  async cancelForAppointment(appointmentId: string) {
    return this.db.waitlistEntry.updateMany({
      where: { currentAppointmentId: appointmentId, status: { in: ["WAITING", "NOTIFIED"] } },
      data: { status: "CANCELLED" },
    });
  }

  private async dateForOffer(entry: WaitlistEntry) {
    if (!entry.offeredStartsAt) return entry.preferredDate;
    const doctor = await this.db.doctor.findUniqueOrThrow({
      where: { id: entry.doctorId },
      select: { consultationTimezone: true },
    });
    const localDate = formatInTimeZone(entry.offeredStartsAt, doctor.consultationTimezone, "yyyy-MM-dd");
    return new Date(`${localDate}T00:00:00.000Z`);
  }

  private async releaseOfferAndPromote(entry: WaitlistEntry) {
    const released = await this.release(entry, "EXPIRED");
    if (!released) return false;
    await this.notifyNext(entry.doctorId, await this.dateForOffer(entry));
    return true;
  }

  /**
   * Finds the top eligible waitlisted patient for a doctor/date (highest priority, then FIFO),
   * confirms a slot is genuinely open, and notifies them with a time-boxed confirmation window.
   * Called after any cancellation frees capacity for that doctor/date. Patients who already hold a
   * later appointment ("earlier" requests) compete on the same ordering for any freed date up to
   * their current booking, but only for slots that start before it.
   */
  async notifyNext(doctorId: string, preferredDate: Date): Promise<WaitlistEntry | null> {
    const localDate = preferredDate.toISOString().slice(0, 10);
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM doctors WHERE id = ${doctorId}::uuid FOR UPDATE`;
      const doctor = await tx.doctor.findUnique({
        where: { id: doctorId },
        select: { consultationTimezone: true },
      });
      if (!doctor) throw new DomainError("Doctor was not found", 404);
      const now = this.clock();
      const candidates: EntryWithAppointment[] = await tx.waitlistEntry.findMany({
        where: {
          doctorId,
          status: "WAITING",
          AND: [
            { OR: [{ notifyAfter: null }, { notifyAfter: { lte: now } }] },
            { OR: [{ preferredDate, currentAppointmentId: null }, { preferredDate: { lte: preferredDate }, currentAppointmentId: { not: null } }] },
          ],
        },
        include: { currentAppointment: true, declinedOffers: { select: { startsAt: true } } },
        orderBy: [{ priorityScore: "desc" }, { ignoredOfferCount: "asc" }, { createdAt: "asc" }],
      });
      const availability = this.availability(tx);
      for (const candidate of candidates) {
        const patient = await tx.patient.findUnique({
          where: { id: candidate.patientId },
          select: { dateOfBirth: true, userId: true },
        });
        const slots = await availability.listSlots(doctorId, localDate, candidate.visitType, {
          patientDateOfBirth: patient?.dateOfBirth,
        });
        const current = candidate.currentAppointment;
        const earlier = candidate.currentAppointmentId !== null;
        if (!earlier) {
          const { start, end } = dateRangeForLocalDate(localDate, doctor.consultationTimezone);
          const sameDayAppointment = await tx.appointment.findFirst({
            where: activeSameDayAppointmentWhere(candidate.patientId, doctorId, start, end, now),
            select: { id: true },
          });
          if (sameDayAppointment) {
            await tx.waitlistEntry.updateMany({
              where: { id: candidate.id, status: "WAITING" },
              data: { status: "CANCELLED" },
            });
            continue;
          }
        }
        const previouslyDeclined = new Set((candidate.declinedOffers ?? []).map((offer) => offer.startsAt.getTime()));
        const eligibleSlots = slots.filter((slot) => !previouslyDeclined.has(slot.startsAt.getTime()));
        let slot: AvailableSlot | null = eligibleSlots[0] ?? null;
        if (earlier) {
          if (!current || current.status !== "CONFIRMED") continue;
          const meaningfullyEarlierSlots = eligibleSlots.filter((availableSlot) =>
            isMeaningfullyEarlier(availableSlot.startsAt, current.startsAt, doctor.consultationTimezone),
          );
          slot = pickEarlierSlot(meaningfullyEarlierSlots, { currentStartsAt: current.startsAt, now });
        }
        if (!slot) continue;
        const notifyExpiresAt = new Date(now.getTime() + (earlier ? EARLIER_NOTIFY_WINDOW_MINUTES : NOTIFY_WINDOW_MINUTES) * 60_000);
        const updated = await tx.waitlistEntry.update({
          where: { id: candidate.id },
          data: {
            status: "NOTIFIED",
            notifiedAt: now,
            notifyExpiresAt,
            offeredStartsAt: slot.startsAt,
            offeredEndsAt: slot.endsAt,
          },
        });
        if (patient?.userId) {
          await tx.notification.create({
            data: {
              userId: patient.userId,
              channel: "IN_APP",
              templateKey: "waitlist-slot-available",
              payload: {
                waitlistId: candidate.id,
                doctorId,
                offeredStartsAt: slot.startsAt.toISOString(),
                notifyExpiresAt: notifyExpiresAt.toISOString(),
                ...(earlier && current ? { earlier: true, currentStartsAt: current.startsAt.toISOString() } : {}),
              },
              outbox: { create: { topic: "notification.send", payload: { waitlistId: candidate.id } } },
            },
          });
        }
        return updated;
      }
      return null;
    });
  }

  private async notifyEarlierRequest(entry: WaitlistEntry) {
    const [doctor, appointment] = await Promise.all([
      this.db.doctor.findUnique({
        where: { id: entry.doctorId },
        select: { consultationTimezone: true },
      }),
      entry.currentAppointmentId
        ? this.db.appointment.findUnique({ where: { id: entry.currentAppointmentId }, select: { status: true, startsAt: true } })
        : null,
    ]);
    if (!doctor || !appointment || appointment.status !== "CONFIRMED" || appointment.startsAt <= this.clock()) return;

    const today = formatInTimeZone(this.clock(), doctor.consultationTimezone, "yyyy-MM-dd");
    const firstDate = dateKey(entry.preferredDate) > today ? dateKey(entry.preferredDate) : today;
    const lastDate = formatInTimeZone(appointment.startsAt, doctor.consultationTimezone, "yyyy-MM-dd");
    for (let cursor = new Date(`${firstDate}T00:00:00.000Z`); dateKey(cursor) <= lastDate; cursor.setUTCDate(cursor.getUTCDate() + 1)) {
      const date = dateKey(cursor);
      while (await this.notifyNext(entry.doctorId, new Date(`${date}T00:00:00.000Z`))) {
        // Continue while unreserved slots and eligible waitlist entries remain for this date.
      }
    }
  }

  /**
   * Rechecks waiting requests when a recurring schedule becomes available. Standard requests
   * target their selected date; earlier-time requests can match any newly opened date before
   * their current appointment.
   */
  async notifyForAvailabilityRules(doctorId: string, rules: AvailabilityRuleDateRange[]) {
    if (!rules.length) return;
    const [doctor, candidates] = await Promise.all([
      this.db.doctor.findUnique({
        where: { id: doctorId },
        select: { consultationTimezone: true },
      }),
      this.db.waitlistEntry.findMany({
        where: { doctorId, status: "WAITING" },
        include: { currentAppointment: true },
      }),
    ]);
    if (!doctor) throw new DomainError("Doctor was not found", 404);

    const now = this.clock();
    const today = formatInTimeZone(now, doctor.consultationTimezone, "yyyy-MM-dd");
    const affectedDates = new Set<string>();
    for (const candidate of candidates) {
      if (!candidate.currentAppointmentId) {
        const date = dateKey(candidate.preferredDate);
        if (date >= today && dateMatchesRule(date, rules)) affectedDates.add(date);
        continue;
      }

      const current = candidate.currentAppointment;
      if (!current || current.status !== "CONFIRMED" || current.startsAt <= now) continue;
      const firstDate = dateKey(candidate.preferredDate) > today ? dateKey(candidate.preferredDate) : today;
      const lastDate = formatInTimeZone(current.startsAt, doctor.consultationTimezone, "yyyy-MM-dd");
      for (let cursor = new Date(`${firstDate}T00:00:00.000Z`); dateKey(cursor) <= lastDate; cursor.setUTCDate(cursor.getUTCDate() + 1)) {
        const date = dateKey(cursor);
        if (dateMatchesRule(date, rules)) affectedDates.add(date);
      }
    }

    for (const date of [...affectedDates].sort()) {
      while (await this.notifyNext(doctorId, new Date(`${date}T00:00:00.000Z`))) {
        // Continue while unreserved slots and eligible waitlist entries remain for this date.
      }
    }
  }

  /** Rechecks each local date affected when removing a one-off block opens appointment time. */
  async notifyForOpenPeriod(doctorId: string, startsAt: Date, endsAt: Date) {
    if (endsAt <= startsAt) throw new DomainError("Open period end must be after its start");
    const doctor = await this.db.doctor.findUnique({
      where: { id: doctorId },
      select: { consultationTimezone: true },
    });
    if (!doctor) throw new DomainError("Doctor was not found", 404);

    const firstDate = formatInTimeZone(startsAt, doctor.consultationTimezone, "yyyy-MM-dd");
    const lastDate = formatInTimeZone(new Date(endsAt.getTime() - 1), doctor.consultationTimezone, "yyyy-MM-dd");
    for (let cursor = new Date(`${firstDate}T00:00:00.000Z`); dateKey(cursor) <= lastDate; cursor.setUTCDate(cursor.getUTCDate() + 1)) {
      while (await this.notifyNext(doctorId, new Date(`${dateKey(cursor)}T00:00:00.000Z`))) {
        // Continue while unreserved slots and eligible waitlist entries remain for this date.
      }
    }
  }

  /** Patient accepts the offered slot: re-checks availability and books (or moves their booking) atomically. */
  async confirm(waitlistId: string, patientId: string, actorUserId?: string) {
    const entry = await this.db.waitlistEntry.findFirst({ where: { id: waitlistId, patientId } });
    if (!entry) throw new DomainError("Waitlist entry not found", 404);
    if (entry.status !== "NOTIFIED") throw new DomainError("This waitlist offer is no longer active");
    if (!entry.notifyExpiresAt || entry.notifyExpiresAt < this.clock()) {
      const released = await this.release(entry, "EXPIRED");
      if (released) await this.notifyNext(entry.doctorId, await this.dateForOffer(entry));
      throw new DomainError(
        entry.currentAppointmentId
          ? "This offer has expired. Your current appointment is unchanged and you are still on the waiting list."
          : "This offer has expired and the slot was offered to the next patient. Join the waiting list again if you still need an appointment.",
        409,
      );
    }
    if (entry.currentAppointmentId) return this.confirmEarlier(entry, actorUserId);

    const patientProfile = await this.db.patient.findUnique({ where: { id: patientId } });
    if (!patientProfile || !isPatientProfileComplete(patientProfile)) {
      await this.releaseOfferAndPromote(entry);
      throw new DomainError("Complete your name, date of birth, and phone number before booking.", 409, "PATIENT_PROFILE_INCOMPLETE");
    }

    const localDate = entry.preferredDate.toISOString().slice(0, 10);
    const slots = await this.availability().listSlots(entry.doctorId, localDate, entry.visitType, {
      ignoreOfferForEntryId: entry.id,
      patientDateOfBirth: patientProfile.dateOfBirth,
    });
    const slot = slots.find((row) => row.startsAt.getTime() === entry.offeredStartsAt?.getTime()) ?? slots[0];
    if (!slot) {
      await this.releaseOfferAndPromote(entry);
      throw new DomainError("That slot is no longer available. Join the waiting list again if you still need an appointment.", 409);
    }

    const booking = new BookingService(this.db, this.clock);
    try {
      return await booking.create({
        requestId: randomUUID(),
        patientId: entry.patientId,
        doctorId: entry.doctorId,
        departmentId: entry.departmentId,
        startsAt: slot.startsAt,
        visitType: entry.visitType,
        priority: entry.priority,
        reason: entry.reason ?? "Booked from waiting list",
        actorUserId,
        waitlistEntryId: entry.id,
      });
    } catch (error) {
      if (error instanceof ApiError) await this.releaseOfferAndPromote(entry);
      throw error;
    }
  }

  /**
   * Moves the patient's existing appointment to the offered earlier slot in place, so reference,
   * payment and documents stay attached. The vacated slot is then offered to the next person.
   */
  private async confirmEarlier(entry: WaitlistEntry, actorUserId?: string) {
    const currentId = entry.currentAppointmentId!;
    const offeredStartsAt = entry.offeredStartsAt;
    if (!offeredStartsAt) throw new DomainError("This waitlist offer is no longer active");
    const moved = await this.db
      .$transaction(async (tx): Promise<MoveResult> => {
        await tx.$queryRaw`SELECT id FROM doctors WHERE id = ${entry.doctorId}::uuid FOR UPDATE`;
        const activeOffer = await tx.waitlistEntry.findFirst({
          where: {
            id: entry.id,
            patientId: entry.patientId,
            status: "NOTIFIED",
            notifyExpiresAt: { gt: this.clock() },
            offeredStartsAt,
          },
          select: { id: true },
        });
        if (!activeOffer) return { ok: false, error: "This earlier-time offer has expired. Your current appointment is unchanged." };
        const current = await tx.appointment.findUnique({ where: { id: currentId } });
        if (!current || current.status !== "CONFIRMED" || current.startsAt <= this.clock()) {
          await tx.waitlistEntry.update({ where: { id: entry.id }, data: { status: "CANCELLED" } });
          return { ok: false, error: "Your current appointment is no longer eligible to be moved." };
        }
        const doctor = await tx.doctor.findUniqueOrThrow({ where: { id: entry.doctorId }, select: { consultationTimezone: true } });
        const localDate = formatInTimeZone(offeredStartsAt, doctor.consultationTimezone, "yyyy-MM-dd");
        const vacatedDate = formatInTimeZone(current.startsAt, doctor.consultationTimezone, "yyyy-MM-dd");
        const patient = await tx.patient.findUnique({
          where: { id: current.patientId },
          select: { userId: true, dateOfBirth: true },
        });
        const slots = await this.availability(tx).listSlots(entry.doctorId, localDate, entry.visitType, {
          ignoreOfferForEntryId: entry.id,
          patientDateOfBirth: patient?.dateOfBirth,
        });
        const slot = pickEarlierSlot(
          slots.filter((row) => row.startsAt.getTime() === offeredStartsAt.getTime()),
          { currentStartsAt: current.startsAt, now: this.clock() },
        );
        if (!slot) return { ok: false, error: "That time was just taken. Your current appointment is unchanged." };

        const updated = await tx.appointment.update({
          where: { id: current.id },
          data: {
            startsAt: slot.startsAt,
            endsAt: slot.endsAt,
            etaStartsAt: slot.startsAt,
            estimatedMinutes: slot.estimatedMinutes,
            attendanceConfirmedAt: null,
            version: { increment: 1 },
          },
        });
        const queueDate = new Date(`${localDate}T00:00:00.000Z`);
        await tx.queueEntry.upsert({
          where: { appointmentId: current.id },
          create: {
            appointmentId: current.id,
            queueDate,
            priorityScore: priorityScore(current.priority, slot.startsAt, this.clock()),
          },
          update: {
            queueDate,
            priorityScore: priorityScore(current.priority, slot.startsAt, this.clock()),
          },
        });
        await tx.appointmentStatusHistory.create({
          data: {
            appointmentId: current.id,
            fromStatus: current.status,
            toStatus: current.status,
            reason: "Moved earlier from waiting list",
            actorUserId,
            actorType: actorUserId ? "USER" : "SYSTEM",
          },
        });
        await tx.auditLog.create({
          data: {
            action: "appointment.moved_earlier",
            entityType: "appointment",
            entityId: current.id,
            actorUserId,
            before: { startsAt: current.startsAt.toISOString() },
            after: { startsAt: updated.startsAt.toISOString(), waitlistId: entry.id },
          },
        });
        await tx.waitlistEntry.update({ where: { id: entry.id }, data: { status: "CONFIRMED" } });
        if (patient?.userId) {
          await tx.notification.create({
            data: {
              userId: patient.userId,
              channel: "IN_APP",
              templateKey: "appointment-moved-earlier",
              payload: { appointmentId: current.id, startsAt: updated.startsAt.toISOString() },
              outbox: { create: { topic: "notification.send", payload: { appointmentId: current.id } } },
            },
          });
        }
        return { ok: true, appointment: updated, vacatedDate };
      })
      .catch((error: unknown): MoveResult => {
        if (isExclusionConstraintViolation(error)) return { ok: false, error: "That time was just taken. Your current appointment is unchanged." };
        throw error;
      });

    if (!moved.ok) {
      const released = await this.release(entry, "EXPIRED");
      if (released) await this.notifyNext(entry.doctorId, await this.dateForOffer(entry));
      throw new DomainError(moved.error, 409);
    }
    await this.notifyNext(entry.doctorId, new Date(`${moved.vacatedDate}T00:00:00.000Z`)).catch((error) => {
      console.error("waitlist.notifyNext.failed", error);
    });
    return moved.appointment;
  }

  async decline(waitlistId: string, patientId: string) {
    const entry = await this.db.waitlistEntry.findFirst({ where: { id: waitlistId, patientId } });
    if (!entry) throw new DomainError("Waitlist entry not found", 404);
    if (entry.status !== "NOTIFIED") throw new DomainError("This waitlist offer is no longer active");
    const updated = await this.release(entry, "DECLINED");
    if (!updated) throw new DomainError("This waitlist offer is no longer active");
    await this.notifyNext(entry.doctorId, await this.dateForOffer(entry));
    return updated;
  }

  /**
   * Ends an offer. Earlier-appointment requests go back to WAITING (they still hold a booking and
   * should hear about the next opening); standard requests end with the given terminal status.
   */
  private async release(entry: WaitlistEntry, terminal: "EXPIRED" | "DECLINED") {
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM doctors WHERE id = ${entry.doctorId}::uuid FOR UPDATE`;
      const now = this.clock();
      const changed = await tx.waitlistEntry.updateMany({
        where: {
          id: entry.id,
          status: "NOTIFIED",
          offeredStartsAt: entry.offeredStartsAt,
          notifyExpiresAt: entry.notifyExpiresAt,
        },
        data: entry.currentAppointmentId
          ? terminal === "DECLINED"
            ? {
                status: "WAITING",
                notifyExpiresAt: null,
                notifyAfter: new Date(now.getTime() + EARLIER_DECLINE_COOLDOWN_HOURS * 60 * 60_000),
              }
            : { status: "WAITING", notifyExpiresAt: null, ignoredOfferCount: { increment: 1 }, notifyAfter: null }
          : { status: terminal, notifyAfter: null },
      });
      if (changed.count !== 1) return null;
      if (terminal === "DECLINED" && entry.offeredStartsAt) {
        await tx.waitlistDeclinedOffer.upsert({
          where: { waitlistEntryId_startsAt: { waitlistEntryId: entry.id, startsAt: entry.offeredStartsAt } },
          create: { waitlistEntryId: entry.id, startsAt: entry.offeredStartsAt },
          update: {},
        });
      }
      return tx.waitlistEntry.findUniqueOrThrow({ where: { id: entry.id } });
    });
  }

  /** Cron-style sweep: expires stale offers and advances the queue for each affected doctor/date. */
  async expireStaleOffers() {
    const now = this.clock();
    const stale = await this.db.waitlistEntry.findMany({
      where: { status: "NOTIFIED", notifyExpiresAt: { lt: now } },
    });
    for (const entry of stale) {
      const released = await this.release(entry, "EXPIRED");
      if (released) await this.notifyNext(entry.doctorId, await this.dateForOffer(entry));
    }
    await this.db.waitlistEntry.updateMany({
      where: {
        currentAppointmentId: { not: null },
        status: { in: ["WAITING", "NOTIFIED"] },
        currentAppointment: { OR: [{ status: { notIn: [...EARLIER_ELIGIBLE_STATUSES] } }, { startsAt: { lte: now } }] },
      },
      data: { status: "CANCELLED" },
    });
    return stale.length;
  }
}
