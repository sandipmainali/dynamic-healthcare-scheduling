import { AppointmentPriority, AppointmentStatus, Prisma, PrismaClient, VisitType } from "@/src/generated/prisma/client";
import { BookingConflictError, DomainError } from "@/src/server/errors";
import { localDayRangeInTimeZone } from "@/src/server/lib/wall-time";
import { activeStatusWindow, isOpenEndedlyOffline } from "@/src/server/lib/doctor-status";
import { DEFAULT_VISIT_DURATIONS, DurationEstimator, priorityScore } from "@/src/server/services/duration-estimator";
import { resolveConsultationFee } from "@/src/server/services/fee-service";
import { formatInTimeZone } from "date-fns-tz";
import { quotePatientRefund } from "@/src/lib/refund-policy";

/**
 * Appointment statuses that represent a booking the patient still has to keep, attend, or pay
 * for. Used to decide whether an existing row on the same day blocks a new booking; appointments
 * that are finished or never happened (COMPLETED, CANCELLED, NO_SHOW, RESCHEDULED, EXPIRED) do
 * not count.
 */
const ACTIVE_BOOKING_STATUSES: AppointmentStatus[] = ["HELD", "PENDING_PAYMENT", "CONFIRMED", "CHECKED_IN", "IN_CONSULTATION"];

export type CreateBookingInput = {
  requestId: string;
  patientId: string;
  doctorId: string;
  departmentId: string;
  startsAt: Date;
  estimatedMinutes?: number;
  visitType: VisitType;
  reason?: string;
  symptoms?: string;
  priority?: AppointmentPriority;
  actorUserId?: string;
  waitlistEntryId?: string;
};

const HOLD_TTL_MS = Number(process.env.HOLD_TTL_SECONDS ?? 600) * 1000;

/**
 * Detects a Postgres exclusion-constraint violation (SQLSTATE 23P01), raised by the
 * `appointments_no_active_overlap` constraint when two active appointments would overlap
 * for the same doctor. The Prisma driver-adapter client nests the original Postgres error
 * code at `meta.driverAdapterError.cause.code` rather than the older top-level `meta.code`,
 * so both shapes are checked to stay resilient to Prisma client/engine changes.
 */
export function isExclusionConstraintViolation(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const prismaError = error as {
    code?: string;
    meta?: { code?: string; driverAdapterError?: { cause?: { code?: string } } };
  };
  return (
    prismaError.code === "P2004" ||
    prismaError.meta?.code === "23P01" ||
    prismaError.meta?.driverAdapterError?.cause?.code === "23P01"
  );
}

export class BookingService {
  constructor(
    private readonly db: PrismaClient,
    private readonly clock: () => Date = () => new Date(),
    private readonly estimator = new DurationEstimator(),
  ) {}

  async create(input: CreateBookingInput) {
    if (input.startsAt <= this.clock()) throw new DomainError("Appointment time must be in the future");
    try {
      return await this.db.$transaction(
        async (tx) => {
          const replay = await tx.appointment.findUnique({ where: { requestId: input.requestId } });
          if (replay) return replay;

          await tx.$queryRaw`SELECT id FROM doctors WHERE id = ${input.doctorId}::uuid FOR UPDATE`;
          const doctor = await tx.doctor.findFirst({
            where: {
              id: input.doctorId,
              active: true,
              departments: { some: { departmentId: input.departmentId } },
            },
            include: { user: true },
          });
          if (!doctor) throw new DomainError("Doctor is not available for this department");
          if (isOpenEndedlyOffline(doctor, this.clock())) throw new DomainError("Doctor is not available for this department");
          const statusWindow = activeStatusWindow(doctor, this.clock());
          if (statusWindow && input.startsAt < statusWindow.endsAt) {
            throw new DomainError("The doctor is not taking appointments at this time. Please choose a later slot.", 409, "DOCTOR_STATUS_WINDOW");
          }

          if (input.waitlistEntryId) {
            const activeOffer = await tx.waitlistEntry.findFirst({
              where: {
                id: input.waitlistEntryId,
                patientId: input.patientId,
                doctorId: input.doctorId,
                status: "NOTIFIED",
                notifyExpiresAt: { gt: this.clock() },
                offeredStartsAt: input.startsAt,
              },
              select: { id: true },
            });
            if (!activeOffer) throw new DomainError("This waiting-list offer has expired or is no longer available.", 409);
          }

          const patient = await tx.patient.findUniqueOrThrow({ where: { id: input.patientId } });
          const age = patient.dateOfBirth
            ? Math.floor((this.clock().getTime() - patient.dateOfBirth.getTime()) / (365.25 * 24 * 3600_000))
            : null;
          const visitDuration = await tx.visitTypeDuration.findUnique({
            where: { doctorId_visitType: { doctorId: input.doctorId, visitType: input.visitType } },
          });
          const bounds = visitDuration ?? DEFAULT_VISIT_DURATIONS[input.visitType];
          const estimatedMinutes =
            input.estimatedMinutes ??
            this.estimator.estimate(
              {
                visitType: input.visitType,
                priority: input.priority ?? "ROUTINE",
                defaultDurationMinutes: doctor.defaultDurationMinutes,
                patientAgeYears: age,
              },
              bounds,
            );
          if (estimatedMinutes < 5 || estimatedMinutes > 240) throw new DomainError("Invalid duration");
          const endsAt = new Date(input.startsAt.getTime() + estimatedMinutes * 60_000);

          const reservedOffer = await tx.waitlistEntry.findFirst({
            where: {
              doctorId: input.doctorId,
              status: "NOTIFIED",
              notifyExpiresAt: { gt: this.clock() },
              offeredStartsAt: { lt: endsAt },
              offeredEndsAt: { gt: input.startsAt },
              ...(input.waitlistEntryId ? { id: { not: input.waitlistEntryId } } : {}),
            },
            select: { id: true },
          });
          if (reservedOffer) {
            throw new BookingConflictError("This time is reserved for a patient on the waiting list");
          }

          // Industry-standard "one active visit per doctor per day" rule: a patient cannot hold a
          // second active booking with the same doctor on the same calendar day (in the doctor's
          // clinic timezone). This is enforced here, inside the same serialized transaction that
          // already row-locks the doctor, so two concurrent requests can never both slip through.
          // Past appointments that are COMPLETED, CANCELLED, NO_SHOW, RESCHEDULED, or EXPIRED do
          // not count, so a patient is always free to book a genuinely new visit. Bookings that
          // overlap the requested window are deliberately excluded here — those are caught more
          // specifically below (schedule block) or by the DB exclusion constraint, which reports
          // a `BookingConflictError` for the exact-slot-taken case.
          const { start: dayStart, end: dayEnd } = localDayRangeInTimeZone(input.startsAt, doctor.consultationTimezone);
          const sameDayBooking = await tx.appointment.findFirst({
            where: {
              patientId: input.patientId,
              doctorId: input.doctorId,
              status: { in: ACTIVE_BOOKING_STATUSES },
              startsAt: { gte: dayStart, lt: dayEnd },
              NOT: { AND: [{ startsAt: { lt: endsAt } }, { endsAt: { gt: input.startsAt } }] },
            },
            select: { id: true, publicReference: true, startsAt: true },
            orderBy: { startsAt: "asc" },
          });
          if (sameDayBooking) {
            throw new DomainError(
              `You already have an appointment with this doctor on this day (${sameDayBooking.publicReference}). ` +
                "Please reschedule or cancel it before booking another visit the same day.",
              409,
              "DUPLICATE_SAME_DAY_BOOKING",
            );
          }

          const blocked = await tx.scheduleBlock.findFirst({
            where: { doctorId: input.doctorId, startsAt: { lt: endsAt }, endsAt: { gt: input.startsAt } },
            select: { id: true },
          });
          if (blocked) throw new BookingConflictError("Selected time is blocked");

          const fee = await resolveConsultationFee(tx, {
            doctorId: input.doctorId,
            departmentId: input.departmentId,
            visitType: input.visitType,
            appointmentDate: input.startsAt,
          });
          if (!fee || fee.amountMinor <= 0) {
            throw new DomainError(
              "This visit type is not currently available for online booking. Please contact the clinic.",
              409,
              "FEE_NOT_CONFIGURED",
            );
          }

          const holdExpiresAt = new Date(this.clock().getTime() + HOLD_TTL_MS);
          const appointment = await tx.appointment.create({
            data: {
              publicReference: `APT-${input.requestId.replaceAll("-", "").slice(0, 12).toUpperCase()}`,
              requestId: input.requestId,
              patientId: input.patientId,
              doctorId: input.doctorId,
              departmentId: input.departmentId,
              startsAt: input.startsAt,
              endsAt,
              estimatedMinutes,
              holdExpiresAt,
              etaStartsAt: input.startsAt,
              visitType: input.visitType,
              priority: input.priority ?? "ROUTINE",
              reason: input.reason,
              intakeAnswers: input.symptoms ? { symptoms: input.symptoms } : undefined,
              consultationFeeMinor: fee.amountMinor,
              feeCurrency: fee.currency,
              status: "HELD",
              statusHistory: { create: { toStatus: "HELD", reason: "Slot held", actorType: "SYSTEM" } },
              predictions: {
                create: {
                  doctorId: doctor.id,
                  modelVersion: "heuristic-v1",
                  featureSchemaVersion: "features-v1",
                  predictedMinutes: estimatedMinutes,
                  confidence: "0.7000",
                  features: { visitType: input.visitType, age, doctorId: doctor.id },
                },
              },
            },
          });
          if (input.waitlistEntryId) {
            await tx.waitlistEntry.update({
              where: { id: input.waitlistEntryId },
              data: { status: "CONFIRMED", resultingAppointmentId: appointment.id },
            });
          }
          await tx.auditLog.create({
            data: {
              action: "appointment.hold",
              entityType: "appointment",
              entityId: appointment.id,
              actorUserId: input.actorUserId,
              requestId: input.requestId,
              after: { status: appointment.status, startsAt: appointment.startsAt.toISOString() },
            },
          });
          return appointment;
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error: unknown) {
      if (isExclusionConstraintViolation(error)) {
        throw new BookingConflictError("Selected time was just taken");
      }
      throw error;
    }
  }

  async expireHolds() {
    const now = this.clock();
    const held = await this.db.appointment.findMany({
      // Checkout must not turn a time-limited reservation into an indefinite slot lock.
      // `holdExpiresAt` is deliberately retained while the appointment is awaiting payment.
      where: { status: { in: ["HELD", "PENDING_PAYMENT"] }, holdExpiresAt: { lt: now } },
      select: { id: true, status: true, doctorId: true, startsAt: true, doctor: { select: { consultationTimezone: true } } },
    });
    const released: typeof held = [];
    for (const row of held) {
      const expired = await this.db.$transaction(async (tx) => {
        const updated = await tx.appointment.updateMany({
          where: { id: row.id, status: { in: ["HELD", "PENDING_PAYMENT"] }, holdExpiresAt: { lt: now } },
          data: { status: AppointmentStatus.EXPIRED, version: { increment: 1 } },
        });
        if (updated.count !== 1) return false;
        await tx.appointmentStatusHistory.create({
          data: { appointmentId: row.id, fromStatus: row.status, toStatus: "EXPIRED", actorType: "SYSTEM", reason: "Payment hold timeout" },
        });
        return true;
      });
      if (expired) released.push(row);
    }
    const { WaitlistService } = await import("@/src/server/services/waitlist-service");
    const waitlist = new WaitlistService(this.db, this.clock);
    for (const row of released) {
      const preferredDate = new Date(
        `${formatInTimeZone(row.startsAt, row.doctor.consultationTimezone, "yyyy-MM-dd")}T00:00:00.000Z`,
      );
      await waitlist.notifyNext(row.doctorId, preferredDate);
    }
    return released.length;
  }

  async markPendingPayment(appointmentId: string, paymentId: string, holdExpiresAt?: Date) {
    return this.db.$transaction(async (tx) => {
      const appointment = await tx.appointment.findUniqueOrThrow({ where: { id: appointmentId } });
      if (appointment.status === "PENDING_PAYMENT") return appointment;
      if (appointment.status !== "HELD") throw new DomainError("Appointment is not in a payable hold");
      if (appointment.holdExpiresAt && appointment.holdExpiresAt < this.clock()) {
        throw new DomainError("Hold expired", 409, "HOLD_EXPIRED");
      }
      const updated = await tx.appointment.update({
        where: { id: appointmentId },
        data: {
          status: AppointmentStatus.PENDING_PAYMENT,
          ...(holdExpiresAt ? { holdExpiresAt } : {}),
          version: { increment: 1 },
        },
      });
      await tx.appointmentStatusHistory.create({
        data: {
          appointmentId,
          fromStatus: "HELD",
          toStatus: "PENDING_PAYMENT",
          actorType: "SYSTEM",
          reason: `checkout:${paymentId}`,
        },
      });
      return updated;
    });
  }

  async confirmPaidAppointment(paymentId: string, actorUserId?: string) {
    return this.db.$transaction(async (tx) => {
      const initial = await tx.payment.findUniqueOrThrow({
        where: { id: paymentId },
        select: { appointmentId: true },
      });
      await tx.$queryRaw`SELECT id FROM appointments WHERE id = ${initial.appointmentId}::uuid FOR UPDATE`;
      const existing = await tx.payment.findUniqueOrThrow({
        where: { id: paymentId },
        include: { appointment: { include: { patient: true } } },
      });
      if (existing.status === "PAID") return existing.appointment;
      if (existing.status !== "PENDING" && existing.status !== "AUTHORIZED") {
        // A checkout can settle immediately after its local hold expires. Preserve the financial
        // fact as PAID, but never resurrect an expired/cancelled clinical appointment.
        if (existing.status !== "VOIDED") throw new DomainError("Payment cannot be settled from its current state");
      }
      const payment = await tx.payment.update({
        where: { id: paymentId },
        data: { status: "PAID", paidAt: this.clock() },
        include: { appointment: { include: { patient: true } } },
      });
      if (payment.provider === "CASH" && actorUserId) {
        await tx.auditLog.create({
          data: {
            action: "payment.cash_received",
            entityType: "payment",
            entityId: payment.id,
            actorUserId,
            before: { status: existing.status },
            after: {
              appointmentId: payment.appointmentId,
              provider: payment.provider,
              status: payment.status,
              amountMinor: payment.amountMinor,
              currency: payment.currency,
              paidAt: payment.paidAt?.toISOString(),
            },
          },
        });
      }
      const canConfirm = payment.appointment.status === "PENDING_PAYMENT" || payment.appointment.status === "HELD";
      const appointment = canConfirm
        ? await tx.appointment.update({
            where: { id: payment.appointmentId },
            data: { status: AppointmentStatus.CONFIRMED, holdExpiresAt: null, version: { increment: 1 } },
          })
        : payment.appointment;
      if (canConfirm) {
        await tx.appointmentStatusHistory.create({
          data: {
            appointmentId: appointment.id,
            fromStatus: payment.appointment.status,
            toStatus: "CONFIRMED",
            actorUserId,
            actorType: actorUserId ? "USER" : "SYSTEM",
          },
        });
        const queueDate = new Date(appointment.startsAt.toISOString().slice(0, 10));
        await tx.queueEntry.upsert({
          where: { appointmentId: appointment.id },
          update: { priorityScore: priorityScore(appointment.priority, appointment.startsAt, this.clock()) },
          create: {
            appointmentId: appointment.id,
            queueDate,
            priorityScore: priorityScore(appointment.priority, appointment.startsAt, this.clock()),
          },
        });
      } else {
        await tx.auditLog.create({
          data: {
            action: "payment.settled_after_appointment_closed",
            entityType: "payment",
            entityId: payment.id,
            after: { appointmentId: appointment.id, appointmentStatus: appointment.status, paymentStatus: "PAID" },
          },
        });
      }
      if (payment.appointment.patient.userId) {
        await tx.notification.create({
          data: {
            userId: payment.appointment.patient.userId,
            channel: "IN_APP",
            templateKey: canConfirm ? "appointment-confirmed" : "payment-received-appointment-not-confirmed",
            payload: { appointmentId: appointment.id, startsAt: appointment.startsAt.toISOString(), appointmentStatus: appointment.status },
            outbox: { create: { topic: "notification.send", payload: { appointmentId: appointment.id } } },
          },
        });
      }
      return appointment;
    });
  }

  async cancel(appointmentId: string, actorUserId?: string, reason = "Cancelled by patient", options: { applyPatientRefundPolicy?: boolean } = {}) {
    const cancelled = await this.db.$transaction(async (tx) => {
      const appointment = await tx.appointment.findUniqueOrThrow({ where: { id: appointmentId } });
      await tx.$queryRaw`SELECT id FROM doctors WHERE id = ${appointment.doctorId}::uuid FOR UPDATE`;
      if (["COMPLETED", "CANCELLED", "EXPIRED", "NO_SHOW"].includes(appointment.status)) {
        throw new DomainError("Appointment cannot be cancelled");
      }
      if (options.applyPatientRefundPolicy) {
        const now = this.clock();
        // Card/wallet payments only; cash is settled at the desk and has nothing to refund online.
        const paid = await tx.payment.findMany({ where: { appointmentId, status: "PAID", provider: { in: ["STRIPE", "ESEWA"] } } });
        for (const payment of paid) {
          const quote = quotePatientRefund(appointment.startsAt, now, payment.amountMinor);
          if (quote.tier === "NONE") continue;
          await tx.payment.update({
            where: { id: payment.id },
            data: {
              status: quote.tier === "FULL" ? "REFUNDED" : "PARTIALLY_REFUNDED",
              providerPayload: {
                ...((payment.providerPayload as Record<string, unknown> | null) ?? {}),
                refund: { amountMinor: quote.refundMinor, percent: quote.percent, requestedAt: now.toISOString(), policy: "PATIENT_CANCELLATION", processed: false },
              },
            },
          });
        }
      }
      const updated = await tx.appointment.update({
        where: { id: appointmentId },
        data: { status: AppointmentStatus.CANCELLED, version: { increment: 1 } },
      });
      await tx.appointmentStatusHistory.create({
        data: {
          appointmentId,
          fromStatus: appointment.status,
          toStatus: "CANCELLED",
          reason,
          actorUserId,
          actorType: actorUserId ? "USER" : "SYSTEM",
        },
      });
      return updated;
    });
    const doctor = await this.db.doctor.findUnique({
      where: { id: cancelled.doctorId },
      select: { consultationTimezone: true },
    });
    if (doctor) {
      const { WaitlistService } = await import("@/src/server/services/waitlist-service");
      const waitlist = new WaitlistService(this.db, this.clock);
      await waitlist.cancelForAppointment(appointmentId).catch((error: unknown) => {
        console.error("waitlist.cancelForAppointment.failed", error);
      });
      const localDate = formatInTimeZone(cancelled.startsAt, doctor.consultationTimezone, "yyyy-MM-dd");
      await waitlist.notifyNext(cancelled.doctorId, new Date(`${localDate}T00:00:00.000Z`)).catch((error: unknown) => {
        console.error("waitlist.notifyNext.failed", error);
      });
    }
    return cancelled;
  }

  async confirmAttendance(appointmentId: string, attending: boolean, actorUserId?: string) {
    const appointment = await this.db.appointment.findUniqueOrThrow({ where: { id: appointmentId } });
    if (appointment.status !== "CONFIRMED") throw new DomainError("Attendance can only be confirmed for CONFIRMED visits");
    if (!attending) return this.cancel(appointmentId, actorUserId, "Patient declined reminder", { applyPatientRefundPolicy: true });
    return this.db.appointment.update({
      where: { id: appointmentId },
      data: { attendanceConfirmedAt: this.clock(), version: { increment: 1 } },
    });
  }
}
