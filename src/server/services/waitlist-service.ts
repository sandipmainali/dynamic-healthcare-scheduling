import { randomUUID } from "node:crypto";
import { formatInTimeZone } from "date-fns-tz";
import type { Appointment, AppointmentPriority, PrismaClient, VisitType, WaitlistEntry } from "@/src/generated/prisma/client";
import { DomainError } from "@/src/server/errors";
import { AvailabilityService, type AvailableSlot } from "@/src/server/services/availability-service";
import { BookingService, isExclusionConstraintViolation } from "@/src/server/services/booking-service";
import { pickEarlierSlot } from "@/src/server/lib/earlier-slot";

const NOTIFY_WINDOW_MINUTES = 30;
/** Moving up an existing booking is time-critical (the slot is usually hours away), so the hold is shorter. */
const EARLIER_NOTIFY_WINDOW_MINUTES = 10;
const EARLIER_ELIGIBLE_STATUSES = ["HELD", "PENDING_PAYMENT", "CONFIRMED"] as const;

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

function isEligibleForEarlier(appointment: Pick<Appointment, "status">) {
  return EARLIER_ELIGIBLE_STATUSES.some((status) => status === appointment.status);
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

type MoveResult = { ok: false; error: string } | { ok: true; appointment: Appointment; vacated: Date };

type EntryWithAppointment = WaitlistEntry & { currentAppointment: Appointment | null };

export class WaitlistService {
  constructor(
    private readonly db: PrismaClient,
    private readonly clock: () => Date = () => new Date(),
  ) {}

  private availability(db: PrismaClient = this.db) {
    return new AvailabilityService(db, undefined, this.clock);
  }

  /** Patient asks to be notified if a slot opens for a doctor/date that currently has none. */
  async join(input: JoinWaitlistInput) {
    if (input.currentAppointmentId) return this.joinForEarlierAppointment(input.patientId, input.currentAppointmentId);

    const preferredDate = new Date(`${input.preferredDate}T00:00:00.000Z`);
    if (preferredDate.getTime() < new Date(this.clock().toISOString().slice(0, 10)).getTime()) {
      throw new DomainError("preferredDate must not be in the past");
    }
    const doctor = await this.db.doctor.findFirst({
      where: { id: input.doctorId, active: true, departments: { some: { departmentId: input.departmentId } } },
    });
    if (!doctor) throw new DomainError("Doctor is not available for this department");

    const existing = await this.db.waitlistEntry.findFirst({
      where: {
        patientId: input.patientId,
        doctorId: input.doctorId,
        preferredDate,
        visitType: input.visitType,
        currentAppointmentId: null,
        status: { in: ["WAITING", "NOTIFIED"] },
      },
    });
    if (existing) return existing;

    const priority = input.priority ?? "ROUTINE";
    return this.db.waitlistEntry.create({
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
  }

  /** "Notify me if an earlier appointment becomes available": the patient keeps their booking meanwhile. */
  private async joinForEarlierAppointment(patientId: string, appointmentId: string) {
    const appointment = await this.db.appointment.findFirst({
      where: { id: appointmentId, patientId },
      include: { doctor: { select: { consultationTimezone: true } } },
    });
    if (!appointment) throw new DomainError("Appointment not found", 404);
    if (!isEligibleForEarlier(appointment) || appointment.startsAt <= this.clock()) {
      throw new DomainError("Only an upcoming appointment can be moved earlier", 409);
    }
    const existing = await this.db.waitlistEntry.findFirst({
      where: { currentAppointmentId: appointment.id, status: { in: ["WAITING", "NOTIFIED"] } },
    });
    if (existing) return existing;

    const today = formatInTimeZone(this.clock(), appointment.doctor.consultationTimezone, "yyyy-MM-dd");
    return this.db.waitlistEntry.create({
      data: {
        patientId: appointment.patientId,
        doctorId: appointment.doctorId,
        departmentId: appointment.departmentId,
        visitType: appointment.visitType,
        priority: appointment.priority,
        preferredDate: new Date(`${today}T00:00:00.000Z`),
        currentAppointmentId: appointment.id,
        reason: "Earlier appointment requested",
        priorityScore: computePriorityScore(appointment.priority, appointment.visitType),
      },
    });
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
    if (!["WAITING", "NOTIFIED"].includes(entry.status)) {
      throw new DomainError("Waitlist entry can no longer be cancelled");
    }
    const updated = await this.db.waitlistEntry.update({ where: { id: waitlistId }, data: { status: "CANCELLED" } });
    if (entry.status === "NOTIFIED") await this.notifyNext(entry.doctorId, entry.preferredDate);
    return updated;
  }

  /** The appointment an earlier-slot request protects was cancelled or expired, so the request no longer applies. */
  async cancelForAppointment(appointmentId: string) {
    return this.db.waitlistEntry.updateMany({
      where: { currentAppointmentId: appointmentId, status: { in: ["WAITING", "NOTIFIED"] } },
      data: { status: "CANCELLED" },
    });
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
    const candidates: EntryWithAppointment[] = await this.db.waitlistEntry.findMany({
      where: {
        doctorId,
        status: "WAITING",
        OR: [{ preferredDate, currentAppointmentId: null }, { preferredDate: { lte: preferredDate }, currentAppointmentId: { not: null } }],
      },
      include: { currentAppointment: true },
      orderBy: [{ priorityScore: "desc" }, { createdAt: "asc" }],
    });
    const availability = this.availability();
    const now = this.clock();
    for (const candidate of candidates) {
      const slots = await availability.listSlots(doctorId, localDate, candidate.visitType);
      const current = candidate.currentAppointment;
      const earlier = candidate.currentAppointmentId !== null;
      let slot: AvailableSlot | null = slots[0] ?? null;
      if (earlier) {
        if (!current || current.status !== "CONFIRMED") continue;
        slot = pickEarlierSlot(slots, { currentStartsAt: current.startsAt, now, skipStartsAt: candidate.offeredStartsAt });
      }
      if (!slot) continue;
      const notifyExpiresAt = new Date(now.getTime() + (earlier ? EARLIER_NOTIFY_WINDOW_MINUTES : NOTIFY_WINDOW_MINUTES) * 60_000);
      const updated = await this.db.waitlistEntry.update({
        where: { id: candidate.id },
        data: {
          status: "NOTIFIED",
          notifiedAt: now,
          notifyExpiresAt,
          offeredStartsAt: slot.startsAt,
          offeredEndsAt: slot.endsAt,
        },
      });
      const patient = await this.db.patient.findUnique({ where: { id: candidate.patientId } });
      if (patient?.userId) {
        await this.db.notification.create({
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
  }

  /** Patient accepts the offered slot: re-checks availability and books (or moves their booking) atomically. */
  async confirm(waitlistId: string, patientId: string, actorUserId?: string) {
    const entry = await this.db.waitlistEntry.findFirst({ where: { id: waitlistId, patientId } });
    if (!entry) throw new DomainError("Waitlist entry not found", 404);
    if (entry.status !== "NOTIFIED") throw new DomainError("This waitlist offer is no longer active");
    if (!entry.notifyExpiresAt || entry.notifyExpiresAt < this.clock()) {
      await this.release(entry, "EXPIRED");
      await this.notifyNext(entry.doctorId, entry.preferredDate);
      throw new DomainError(
        entry.currentAppointmentId
          ? "This offer has expired. Your current appointment is unchanged and you are still on the waiting list."
          : "This offer has expired; you have been kept lower on the waiting list",
        409,
      );
    }
    if (entry.currentAppointmentId) return this.confirmEarlier(entry, actorUserId);

    const localDate = entry.preferredDate.toISOString().slice(0, 10);
    const slots = await this.availability().listSlots(entry.doctorId, localDate, entry.visitType, { ignoreOfferForEntryId: entry.id });
    const slot = slots.find((row) => row.startsAt.getTime() === entry.offeredStartsAt?.getTime()) ?? slots[0];
    if (!slot) {
      await this.db.waitlistEntry.update({ where: { id: waitlistId }, data: { status: "EXPIRED" } });
      await this.notifyNext(entry.doctorId, entry.preferredDate);
      throw new DomainError("That slot was just taken; you have been kept on the waiting list", 409);
    }

    const booking = new BookingService(this.db, this.clock);
    const appointment = await booking.create({
      requestId: randomUUID(),
      patientId: entry.patientId,
      doctorId: entry.doctorId,
      departmentId: entry.departmentId,
      startsAt: slot.startsAt,
      visitType: entry.visitType,
      priority: entry.priority,
      reason: entry.reason ?? "Booked from waiting list",
      actorUserId,
    });
    await this.db.waitlistEntry.update({
      where: { id: waitlistId },
      data: { status: "CONFIRMED", resultingAppointmentId: appointment.id },
    });
    return appointment;
  }

  /**
   * Moves the patient's existing appointment to the offered earlier slot in place, so reference,
   * payment and documents stay attached. The vacated slot is then offered to the next person.
   */
  private async confirmEarlier(entry: WaitlistEntry, actorUserId?: string) {
    const currentId = entry.currentAppointmentId!;
    const offeredStartsAt = entry.offeredStartsAt;
    if (!offeredStartsAt) throw new DomainError("This waitlist offer is no longer active");
    const localDate = offeredStartsAt.toISOString().slice(0, 10);

    const moved = await this.db
      .$transaction(async (tx): Promise<MoveResult> => {
        await tx.$queryRaw`SELECT id FROM doctors WHERE id = ${entry.doctorId}::uuid FOR UPDATE`;
        const current = await tx.appointment.findUnique({ where: { id: currentId } });
        if (!current || !isEligibleForEarlier(current) || current.startsAt <= this.clock()) {
          await tx.waitlistEntry.update({ where: { id: entry.id }, data: { status: "CANCELLED" } });
          return { ok: false, error: "Your current appointment is no longer eligible to be moved." };
        }
        const slots = await this.availability(tx as unknown as PrismaClient).listSlots(entry.doctorId, localDate, entry.visitType, {
          ignoreOfferForEntryId: entry.id,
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
        return { ok: true, appointment: updated, vacated: current.startsAt };
      })
      .catch((error: unknown): MoveResult => {
        if (isExclusionConstraintViolation(error)) return { ok: false, error: "That time was just taken. Your current appointment is unchanged." };
        throw error;
      });

    if (!moved.ok) {
      const fresh = await this.db.waitlistEntry.findUnique({ where: { id: entry.id } });
      if (fresh?.status === "NOTIFIED") await this.release(fresh, "EXPIRED");
      await this.notifyNext(entry.doctorId, entry.preferredDate);
      throw new DomainError(moved.error, 409);
    }
    await this.notifyNext(entry.doctorId, new Date(`${moved.vacated.toISOString().slice(0, 10)}T00:00:00.000Z`)).catch((error) => {
      console.error("waitlist.notifyNext.failed", error);
    });
    return moved.appointment;
  }

  async decline(waitlistId: string, patientId: string) {
    const entry = await this.db.waitlistEntry.findFirst({ where: { id: waitlistId, patientId } });
    if (!entry) throw new DomainError("Waitlist entry not found", 404);
    if (entry.status !== "NOTIFIED") throw new DomainError("This waitlist offer is no longer active");
    const updated = await this.release(entry, "DECLINED");
    await this.notifyNext(entry.doctorId, entry.preferredDate);
    return updated;
  }

  /**
   * Ends an offer. Earlier-appointment requests go back to WAITING (they still hold a booking and
   * should hear about the next opening); standard requests end with the given terminal status.
   */
  private release(entry: WaitlistEntry, terminal: "EXPIRED" | "DECLINED") {
    return this.db.waitlistEntry.update({
      where: { id: entry.id },
      data: entry.currentAppointmentId ? { status: "WAITING", notifyExpiresAt: null } : { status: terminal },
    });
  }

  /** Cron-style sweep: expires stale offers and advances the queue for each affected doctor/date. */
  async expireStaleOffers() {
    const now = this.clock();
    const stale = await this.db.waitlistEntry.findMany({
      where: { status: "NOTIFIED", notifyExpiresAt: { lt: now } },
    });
    for (const entry of stale) {
      await this.release(entry, "EXPIRED");
      await this.notifyNext(entry.doctorId, entry.preferredDate);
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
