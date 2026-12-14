import { createHmac } from "node:crypto";
import { getDay } from "date-fns";
import { AppointmentPriority, AppointmentStatus, Prisma, PrismaClient, VisitType } from "@/src/generated/prisma/client";
import { BookingConflictError, DomainError } from "@/src/server/errors";
import { localDayRangeInTimeZone } from "@/src/server/lib/wall-time";
import { activeStatusWindow, isOpenEndedlyOffline } from "@/src/server/lib/doctor-status";
import { DurationEstimator, patientAgeInYears, priorityScore, resolveAppointmentDuration } from "@/src/server/services/duration-estimator";
import { fitsAvailabilityRule } from "@/src/server/services/availability-service";
import { resolveConsultationFee } from "@/src/server/services/fee-service";
import { expireStaleHolds } from "@/src/server/services/hold-expiration-service";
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
  visitType: VisitType;
  reason?: string;
  symptoms?: string;
  priority?: AppointmentPriority;
  actorUserId?: string;
  waitlistEntryId?: string;
  requestHash?: string;
};

type ResolvedCreateBookingInput = CreateBookingInput & { requestHash: string };

const HOLD_TTL_MS = Number(process.env.HOLD_TTL_SECONDS ?? 600) * 1000;

function databaseErrorDetails(error: unknown) {
  const codes: string[] = [];
  const messages: string[] = [];
  const pending: unknown[] = [error];
  const visited = new Set<object>();
  while (pending.length) {
    const current = pending.pop();
    if (!current || typeof current !== "object" || visited.has(current)) continue;
    visited.add(current);
    const record = current as Record<string, unknown>;
    if (typeof record.code === "string") codes.push(record.code);
    if (typeof record.message === "string") messages.push(record.message);
    if (typeof record.constraint === "string") messages.push(record.constraint);
    for (const key of ["meta", "driverAdapterError", "cause", "originalError", "database_error"]) {
      if (record[key] && typeof record[key] === "object") pending.push(record[key]);
    }
  }
  return { codes, message: messages.join(" ").toLowerCase() };
}

/** Detect only the appointment-overlap constraint, not unrelated Prisma P2004 failures. */
export function isExclusionConstraintViolation(error: unknown): boolean {
  const details = databaseErrorDetails(error);
  return details.codes.includes("23P01") || details.message.includes("appointments_no_active_overlap");
}

export function isTransientBookingTransactionConflict(error: unknown): boolean {
  const { codes } = databaseErrorDetails(error);
  return codes.some((code) => ["P2034", "40001", "40P01"].includes(code));
}

function isUniqueConstraintViolation(error: unknown): boolean {
  return databaseErrorDetails(error).codes.includes("P2002");
}

export function bookingRequestHash(input: CreateBookingInput, documentIds: string[] = []) {
  const configuredSecret = process.env.IDEMPOTENCY_HASH_SECRET;
  if (configuredSecret && configuredSecret.length < 32) {
    throw new Error("IDEMPOTENCY_HASH_SECRET must contain at least 32 characters");
  }
  const secret = configuredSecret ?? process.env.DATABASE_URL;
  if (!secret) throw new Error("IDEMPOTENCY_HASH_SECRET or DATABASE_URL is required to bind booking requests");
  const canonicalPayload = {
    patientId: input.patientId,
    doctorId: input.doctorId,
    departmentId: input.departmentId,
    startsAt: input.startsAt.toISOString(),
    visitType: input.visitType,
    reason: input.reason ?? null,
    symptoms: input.symptoms ?? null,
    priority: input.priority ?? "ROUTINE",
    waitlistEntryId: input.waitlistEntryId ?? null,
    documentIds: [...documentIds].sort(),
  };
  return createHmac("sha256", secret).update(JSON.stringify(canonicalPayload)).digest("hex");
}

async function assertReplayMatches(
  db: PrismaClient | Prisma.TransactionClient,
  input: ResolvedCreateBookingInput,
) {
  const existing = await db.auditLog.findFirst({
    where: { requestId: input.requestId, action: "appointment.hold" },
    select: { after: true },
  });
  const after = existing?.after;
  const storedHash =
    after && typeof after === "object" && !Array.isArray(after)
      ? (after as Record<string, Prisma.JsonValue>).requestHash
      : undefined;
  if (storedHash !== input.requestHash) {
    throw new DomainError("Idempotency key was already used with a different booking request", 409, "IDEMPOTENCY_KEY_REUSED");
  }
}

export class BookingService {
  constructor(
    private readonly db: PrismaClient,
    private readonly clock: () => Date = () => new Date(),
    private readonly estimator = new DurationEstimator(),
  ) {}

  async create(input: CreateBookingInput) {
    if (input.startsAt <= this.clock()) throw new DomainError("Appointment time must be in the future");
    const resolvedInput: ResolvedCreateBookingInput = {
      ...input,
      requestHash: input.requestHash ?? bookingRequestHash(input),
    };
    await this.expireHolds(input.doctorId);
    const maxAttempts = 3;
    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        return await this.createOnce(resolvedInput);
      } catch (error: unknown) {
        if (isExclusionConstraintViolation(error)) {
          throw new BookingConflictError("Selected time was just taken");
        }
        if (isUniqueConstraintViolation(error)) {
          const replay = await this.db.appointment.findUnique({
            where: { requestId: resolvedInput.requestId },
          });
          if (replay) {
            if (replay.patientId !== resolvedInput.patientId) {
              throw new DomainError("Idempotency key was already used by another patient", 409, "IDEMPOTENCY_KEY_REUSED");
            }
            await assertReplayMatches(this.db, resolvedInput);
            return replay;
          }
        }
        if (!isTransientBookingTransactionConflict(error)) throw error;
        if (attempt === maxAttempts) {
          throw new BookingConflictError("The booking could not be completed because availability changed. Please select another time.");
        }
      }
    }
    throw new Error("Unreachable booking retry state");
  }

  private async createOnce(input: ResolvedCreateBookingInput) {
    return this.db.$transaction(
        async (tx) => {
          const replay = await tx.appointment.findFirst({
            where: { requestId: input.requestId, patientId: input.patientId },
          });
          if (replay) {
            await assertReplayMatches(tx, input);
            return replay;
          }
          const existingRequest = await tx.appointment.findUnique({
            where: { requestId: input.requestId },
            select: { patientId: true },
          });
          if (existingRequest) {
            throw new DomainError("Idempotency key was already used by another patient", 409, "IDEMPOTENCY_KEY_REUSED");
          }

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
          const localDate = formatInTimeZone(input.startsAt, doctor.consultationTimezone, "yyyy-MM-dd");
          const age = patientAgeInYears(patient.dateOfBirth, localDate);
          const priority = input.priority ?? "ROUTINE";
          const estimatedMinutes = await resolveAppointmentDuration(
            tx,
            {
              doctorId: input.doctorId,
              visitType: input.visitType,
              defaultDurationMinutes: doctor.defaultDurationMinutes,
              patientDateOfBirth: patient.dateOfBirth,
              appointmentDate: localDate,
            },
            this.estimator,
          );
          if (estimatedMinutes < 5 || estimatedMinutes > 240) throw new DomainError("Invalid duration");
          const endsAt = new Date(input.startsAt.getTime() + estimatedMinutes * 60_000);
          const clinicDate = new Date(`${localDate}T00:00:00.000Z`);
          const availabilityRules = await tx.availabilityRule.findMany({
            where: {
              doctorId: input.doctorId,
              active: true,
              dayOfWeek: getDay(clinicDate),
              effectiveFrom: { lte: clinicDate },
              OR: [{ effectiveTo: null }, { effectiveTo: { gte: clinicDate } }],
            },
            select: { startLocalTime: true, endLocalTime: true, slotIntervalMinutes: true },
          });
          if (
            !availabilityRules.some((rule) =>
              fitsAvailabilityRule(input.startsAt, endsAt, localDate, doctor.consultationTimezone, rule),
            )
          ) {
            throw new DomainError("This appointment time is outside the doctor's available hours.", 409, "SLOT_NOT_AVAILABLE");
          }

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
              priority,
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
              after: {
                status: appointment.status,
                startsAt: appointment.startsAt.toISOString(),
                requestHash: input.requestHash,
              },
            },
          });
          return appointment;
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
  }

  async setPriority(appointmentId: string, priority: AppointmentPriority, actorUserId: string) {
    const now = this.clock();
    return this.db.$transaction(async (tx) => {
      const appointment = await tx.appointment.findUnique({ where: { id: appointmentId } });
      if (!appointment) throw new DomainError("Appointment not found", 404, "APPOINTMENT_NOT_FOUND");
      if (!["CONFIRMED", "CHECKED_IN", "IN_CONSULTATION"].includes(appointment.status)) {
        throw new DomainError("Priority can only be changed for active clinical appointments.", 409, "INVALID_APPOINTMENT_STATUS");
      }

      const updated = await tx.appointment.update({
        where: { id: appointmentId },
        data: { priority, version: { increment: 1 } },
      });
      await tx.queueEntry.updateMany({
        where: { appointmentId },
        data: { priorityScore: priorityScore(priority, appointment.startsAt, now) },
      });
      await tx.auditLog.create({
        data: {
          action: "appointment.priority_changed",
          entityType: "appointment",
          entityId: appointmentId,
          actorUserId,
          before: { priority: appointment.priority },
          after: { priority },
        },
      });
      return updated;
    });
  }

  async expireHolds(doctorId?: string) {
    return expireStaleHolds(this.db, this.clock(), doctorId);
  }

  async markPendingPayment(appointmentId: string, paymentId: string, holdExpiresAt?: Date) {
    return this.db.$transaction(async (tx) => {
      const appointment = await tx.appointment.findUniqueOrThrow({ where: { id: appointmentId } });
      if (appointment.status === "PENDING_PAYMENT") return appointment;
      if (appointment.status !== "HELD") throw new DomainError("Appointment is not in a payable hold");
      if (appointment.holdExpiresAt && appointment.holdExpiresAt <= this.clock()) {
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
    const result = await this.db.$transaction(async (tx) => {
      const initial = await tx.payment.findUniqueOrThrow({
        where: { id: paymentId },
        select: { appointmentId: true },
      });
      await tx.$queryRaw`SELECT id FROM appointments WHERE id = ${initial.appointmentId}::uuid FOR UPDATE`;
      const existing = await tx.payment.findUniqueOrThrow({
        where: { id: paymentId },
        include: { appointment: { include: { patient: true, doctor: { select: { consultationTimezone: true } } } } },
      });
      if (existing.status === "PAID") return { appointment: existing.appointment, expiredHold: false };
      if (existing.status !== "PENDING" && existing.status !== "AUTHORIZED") {
        // A checkout can settle immediately after its local hold expires. Preserve the financial
        // fact as PAID, but never resurrect an expired/cancelled clinical appointment.
        if (existing.status !== "VOIDED") throw new DomainError("Payment cannot be settled from its current state");
      }
      const payment = await tx.payment.update({
        where: { id: paymentId },
        data: { status: "PAID", paidAt: this.clock() },
        include: { appointment: { include: { patient: true, doctor: { select: { consultationTimezone: true } } } } },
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
      const hasActiveHold = payment.appointment.status === "PENDING_PAYMENT" || payment.appointment.status === "HELD";
      const expiredHold = hasActiveHold && (!payment.appointment.holdExpiresAt || payment.appointment.holdExpiresAt <= this.clock());
      const canConfirm = hasActiveHold && !expiredHold;
      if (expiredHold) {
        await tx.appointment.update({
          where: { id: payment.appointmentId },
          data: { status: AppointmentStatus.EXPIRED, version: { increment: 1 } },
        });
        await tx.appointmentStatusHistory.create({
          data: {
            appointmentId: payment.appointment.id,
            fromStatus: payment.appointment.status,
            toStatus: "EXPIRED",
            actorType: "SYSTEM",
            reason: "Payment settled after reservation expiry",
          },
        });
      }
      if (canConfirm) {
        let fromStatus = payment.appointment.status;
        if (fromStatus === "HELD") {
          await tx.appointment.update({
            where: { id: payment.appointmentId },
            data: { status: AppointmentStatus.PENDING_PAYMENT, version: { increment: 1 } },
          });
          await tx.appointmentStatusHistory.create({
            data: {
              appointmentId: payment.appointmentId,
              fromStatus: "HELD",
              toStatus: "PENDING_PAYMENT",
              actorType: "SYSTEM",
              reason: "Payment settled before checkout state update",
            },
          });
          fromStatus = "PENDING_PAYMENT";
        }
        await tx.appointment.update({
          where: { id: payment.appointmentId },
          data: { status: AppointmentStatus.CONFIRMED, holdExpiresAt: null, version: { increment: 1 } },
        });
        await tx.appointmentStatusHistory.create({
          data: {
            appointmentId: payment.appointmentId,
            fromStatus,
            toStatus: "CONFIRMED",
            actorUserId,
            actorType: actorUserId ? "USER" : "SYSTEM",
          },
        });
        const queueDate = new Date(payment.appointment.startsAt.toISOString().slice(0, 10));
        await tx.queueEntry.upsert({
          where: { appointmentId: payment.appointment.id },
          update: { priorityScore: priorityScore(payment.appointment.priority, payment.appointment.startsAt, this.clock()) },
          create: {
            appointmentId: payment.appointment.id,
            queueDate,
            priorityScore: priorityScore(payment.appointment.priority, payment.appointment.startsAt, this.clock()),
          },
        });
      } else {
        await tx.auditLog.create({
          data: {
            action: "payment.settled_after_appointment_closed",
            entityType: "payment",
            entityId: payment.id,
            after: { appointmentId: payment.appointment.id, appointmentStatus: expiredHold ? "EXPIRED" : payment.appointment.status, paymentStatus: "PAID" },
          },
        });
      }
      const appointment = await tx.appointment.findUniqueOrThrow({
        where: { id: payment.appointmentId },
        include: { patient: true, doctor: { select: { consultationTimezone: true } } },
      });
      if (appointment.patient.userId) {
        await tx.notification.create({
          data: {
            userId: appointment.patient.userId,
            channel: "IN_APP",
            templateKey: canConfirm ? "appointment-confirmed" : "payment-received-appointment-not-confirmed",
            payload: { appointmentId: appointment.id, startsAt: appointment.startsAt.toISOString(), appointmentStatus: appointment.status },
            outbox: { create: { topic: "notification.send", payload: { appointmentId: appointment.id } } },
          },
        });
      }
      return {
        appointment,
        expiredHold,
      };
    });
    if (result.expiredHold) {
      const localDate = formatInTimeZone(result.appointment.startsAt, result.appointment.doctor.consultationTimezone, "yyyy-MM-dd");
      const { WaitlistService } = await import("@/src/server/services/waitlist-service");
      await new WaitlistService(this.db, this.clock).notifyNext(
        result.appointment.doctorId,
        new Date(`${localDate}T00:00:00.000Z`),
      ).catch((error) => {
        console.error("waitlist.notifyNext.failed_after_late_payment", error instanceof Error ? error.name : "unknown error");
      });
    }
    return result.appointment;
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
