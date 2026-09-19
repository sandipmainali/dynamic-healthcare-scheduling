import { randomUUID } from "node:crypto";
import type { AppointmentPriority, PrismaClient, VisitType, WaitlistEntry } from "@/src/generated/prisma/client";
import { DomainError } from "@/src/server/errors";
import { AvailabilityService } from "@/src/server/services/availability-service";
import { BookingService } from "@/src/server/services/booking-service";

const NOTIFY_WINDOW_MINUTES = 30;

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
};

export class WaitlistService {
  constructor(
    private readonly db: PrismaClient,
    private readonly clock: () => Date = () => new Date(),
  ) {}

  /** Patient asks to be notified if a slot opens for a doctor/date that currently has none. */
  async join(input: JoinWaitlistInput) {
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

  async listMine(patientId: string) {
    return this.db.waitlistEntry.findMany({
      where: { patientId },
      include: { doctor: { include: { user: true } }, department: true },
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

  /**
   * Finds the top eligible waitlisted patient for a doctor/date (highest priority, then FIFO),
   * confirms a slot is genuinely open, and notifies them with a time-boxed confirmation window.
   * Called after any cancellation frees capacity for that doctor/date.
   */
  async notifyNext(doctorId: string, preferredDate: Date): Promise<WaitlistEntry | null> {
    const localDate = preferredDate.toISOString().slice(0, 10);
    const candidates = await this.db.waitlistEntry.findMany({
      where: { doctorId, preferredDate, status: "WAITING" },
      orderBy: [{ priorityScore: "desc" }, { createdAt: "asc" }],
    });
    const availability = new AvailabilityService(this.db);
    for (const candidate of candidates) {
      const slots = await availability.listSlots(doctorId, localDate, candidate.visitType);
      if (!slots.length) continue;
      const slot = slots[0];
      const now = this.clock();
      const notifyExpiresAt = new Date(now.getTime() + NOTIFY_WINDOW_MINUTES * 60_000);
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
            },
            outbox: { create: { topic: "notification.send", payload: { waitlistId: candidate.id } } },
          },
        });
      }
      return updated;
    }
    return null;
  }

  /** Patient accepts the offered slot: re-checks availability and books atomically via BookingService. */
  async confirm(waitlistId: string, patientId: string, actorUserId?: string) {
    const entry = await this.db.waitlistEntry.findFirst({ where: { id: waitlistId, patientId } });
    if (!entry) throw new DomainError("Waitlist entry not found", 404);
    if (entry.status !== "NOTIFIED") throw new DomainError("This waitlist offer is no longer active");
    if (!entry.notifyExpiresAt || entry.notifyExpiresAt < this.clock()) {
      await this.db.waitlistEntry.update({ where: { id: waitlistId }, data: { status: "EXPIRED" } });
      await this.notifyNext(entry.doctorId, entry.preferredDate);
      throw new DomainError("This offer has expired; you have been kept lower on the waiting list", 409);
    }

    const availability = new AvailabilityService(this.db);
    const localDate = entry.preferredDate.toISOString().slice(0, 10);
    const slots = await availability.listSlots(entry.doctorId, localDate, entry.visitType);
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

  async decline(waitlistId: string, patientId: string) {
    const entry = await this.db.waitlistEntry.findFirst({ where: { id: waitlistId, patientId } });
    if (!entry) throw new DomainError("Waitlist entry not found", 404);
    if (entry.status !== "NOTIFIED") throw new DomainError("This waitlist offer is no longer active");
    const updated = await this.db.waitlistEntry.update({ where: { id: waitlistId }, data: { status: "DECLINED" } });
    await this.notifyNext(entry.doctorId, entry.preferredDate);
    return updated;
  }

  /** Cron-style sweep: expires stale offers and advances the queue for each affected doctor/date. */
  async expireStaleOffers() {
    const now = this.clock();
    const stale = await this.db.waitlistEntry.findMany({
      where: { status: "NOTIFIED", notifyExpiresAt: { lt: now } },
    });
    for (const entry of stale) {
      await this.db.waitlistEntry.update({ where: { id: entry.id }, data: { status: "EXPIRED" } });
      await this.notifyNext(entry.doctorId, entry.preferredDate);
    }
    return stale.length;
  }
}
