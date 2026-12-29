import { randomUUID } from "node:crypto";
import { AppointmentStatus, type PrismaClient, VisitType } from "@/src/generated/prisma/client";
import { DomainError } from "@/src/server/errors";
import { BookingService } from "@/src/server/services/booking-service";
import { PaymentService } from "@/src/server/services/payment-service";
import { getEnv } from "@/src/server/env";
import { fromZonedTime } from "date-fns-tz";

export class ReceptionService {
  constructor(
    private readonly db: PrismaClient,
    private readonly clock: () => Date = () => new Date(),
  ) {}

  async listQueue(queueDate: string) {
    const parsedDate = /^\d{4}-\d{2}-\d{2}$/.test(queueDate) ? new Date(`${queueDate}T00:00:00.000Z`) : null;
    if (!parsedDate || Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== queueDate) {
      throw new DomainError("date must be YYYY-MM-DD");
    }
    const nextDate = new Date(parsedDate.getTime() + 24 * 60 * 60_000).toISOString().slice(0, 10);
    const start = fromZonedTime(`${queueDate}T00:00:00`, "Asia/Kathmandu");
    const end = fromZonedTime(`${nextDate}T00:00:00`, "Asia/Kathmandu");
    const reviewCutoff = new Date(this.clock().getTime() - getEnv().NO_SHOW_GRACE_MINUTES * 60_000);
    return this.db.appointment.findMany({
      where: {
        startsAt: { gte: start, lt: end },
        OR: [
          { status: { in: ["HELD", "PENDING_PAYMENT", "CHECKED_IN", "IN_CONSULTATION"] } },
          { status: "CONFIRMED", endsAt: { gt: reviewCutoff } },
        ],
      },
      include: {
        patient: { select: { givenName: true, familyName: true, medicalRecordNo: true } },
        doctor: { include: { user: { select: { displayName: true } } } },
        department: { select: { name: true } },
        payments: { orderBy: { createdAt: "desc" } },
        queueEntry: { select: { arrivedAt: true } },
      },
      orderBy: [{ startsAt: "asc" }, { createdAt: "asc" }],
    });
  }

  async listNoShowReviews() {
    const now = this.clock();
    const graceMinutes = getEnv().NO_SHOW_GRACE_MINUTES;
    const reviewCutoff = new Date(now.getTime() - graceMinutes * 60_000);
    const appointments = await this.db.appointment.findMany({
      where: {
        status: "CONFIRMED",
        checkedInAt: null,
        endsAt: { lte: reviewCutoff },
      },
      include: {
        patient: { select: { givenName: true, familyName: true, medicalRecordNo: true } },
        doctor: { include: { user: { select: { displayName: true } } } },
        department: { select: { name: true } },
        payments: { orderBy: { createdAt: "desc" } },
      },
      orderBy: [{ endsAt: "asc" }, { id: "asc" }],
    });
    return { appointments, graceMinutes };
  }

  async markNoShow(appointmentId: string, actorUserId: string) {
    const now = this.clock();
    const reviewCutoff = new Date(now.getTime() - getEnv().NO_SHOW_GRACE_MINUTES * 60_000);

    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM appointments WHERE id = ${appointmentId}::uuid FOR UPDATE`;
      const appointment = await tx.appointment.findUnique({
        where: { id: appointmentId },
        include: { patient: { select: { userId: true } } },
      });
      if (!appointment) throw new DomainError("Appointment not found", 404, "NOT_FOUND");
      if (appointment.status === "NO_SHOW") {
        return { id: appointment.id, status: appointment.status, alreadyMarked: true };
      }
      if (appointment.status !== "CONFIRMED" || appointment.checkedInAt !== null) {
        throw new DomainError("Only confirmed appointments without a recorded check-in can be marked no-show", 409);
      }
      if (appointment.endsAt > reviewCutoff) {
        throw new DomainError("The appointment grace period has not elapsed", 409);
      }

      const changed = await tx.appointment.updateMany({
        where: { id: appointmentId, status: "CONFIRMED", checkedInAt: null, endsAt: { lte: reviewCutoff } },
        data: { status: AppointmentStatus.NO_SHOW, version: { increment: 1 } },
      });
      if (changed.count !== 1) {
        throw new DomainError("Appointment attendance changed. Refresh and review it again.", 409);
      }

      await tx.appointmentStatusHistory.create({
        data: {
          appointmentId,
          fromStatus: "CONFIRMED",
          toStatus: "NO_SHOW",
          reason: "Reception confirmed patient absence after the attendance review grace period.",
          actorUserId,
          actorType: "USER",
          occurredAt: now,
        },
      });

      if (appointment.patient.userId) {
        await tx.notification.create({
          data: {
            userId: appointment.patient.userId,
            channel: "IN_APP",
            templateKey: "appointment-no-show",
            payload: { appointmentId },
            outbox: { create: { topic: "notification.send", payload: { appointmentId } } },
          },
        });
      }

      return { id: appointment.id, status: AppointmentStatus.NO_SHOW, alreadyMarked: false };
    });
  }

  async createWalkIn(input: {
    doctorId: string;
    departmentId: string;
    givenName: string;
    familyName: string;
    phoneE164?: string;
    startsAt: Date;
    visitType?: VisitType;
    actorUserId: string;
  }) {
    const patient = await this.db.patient.create({
      data: {
        medicalRecordNo: `WALK-${randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase()}`,
        givenName: input.givenName,
        familyName: input.familyName,
        phoneE164: input.phoneE164,
      },
    });
    const booking = new BookingService(this.db, this.clock);
    const appointment = await booking.create({
      requestId: randomUUID(),
      patientId: patient.id,
      doctorId: input.doctorId,
      departmentId: input.departmentId,
      startsAt: input.startsAt,
      visitType: input.visitType ?? "WALK_IN",
      priority: "ROUTINE",
      actorUserId: input.actorUserId,
    });
    await new PaymentService(this.db, booking).createCashHold(appointment.id);
    const pending = await this.db.appointment.findUniqueOrThrow({ where: { id: appointment.id } });
    return { appointment: pending, patient };
  }

  async confirmCash(appointmentId: string, actorUserId: string) {
    const appointment = await this.db.appointment.findUnique({
      where: { id: appointmentId },
      include: { payments: { where: { provider: "CASH", status: "PAID" } } },
    });
    if (!appointment) throw new DomainError("Appointment not found", 404);
    if (appointment.payments.length) {
      return {
        id: appointment.id,
        status: appointment.status,
        paymentStatus: "PAID",
        amountMinor: appointment.payments[0].amountMinor,
        receiptReference: appointment.payments[0].providerReference,
      };
    }
    if (appointment.status !== "HELD" && appointment.status !== "PENDING_PAYMENT") {
      throw new DomainError("Appointment is not awaiting cash payment");
    }
    const cashHold = await new PaymentService(this.db).createCashHold(appointmentId);
    const confirmed = await new BookingService(this.db, this.clock).confirmPaidAppointment(cashHold.paymentId, actorUserId);
    const payment = await this.db.payment.findUniqueOrThrow({ where: { id: cashHold.paymentId } });
    return {
      id: confirmed.id,
      status: confirmed.status,
      paymentStatus: payment.status,
      amountMinor: payment.amountMinor,
      receiptReference: payment.providerReference,
    };
  }

  async startConsultation(appointmentId: string, actorUserId: string, note?: string) {
    const appointment = await this.db.appointment.findUniqueOrThrow({ where: { id: appointmentId } });
    if (appointment.status !== "CHECKED_IN" && appointment.status !== "IN_CONSULTATION") {
      throw new DomainError("Consultation can start only after check-in");
    }
    const status = appointment.status === "CHECKED_IN" ? AppointmentStatus.IN_CONSULTATION : appointment.status;
    const updated = await this.db.appointment.update({
      where: { id: appointmentId },
      data: {
        status,
        consultationNote: note ?? appointment.consultationNote,
        version: { increment: 1 },
      },
    });
    if (appointment.status === "CHECKED_IN") {
      await this.db.appointmentStatusHistory.create({
        data: {
          appointmentId,
          fromStatus: "CHECKED_IN",
          toStatus: "IN_CONSULTATION",
          actorUserId,
          actorType: "USER",
        },
      });
    }
    return updated;
  }

  async completeConsultation(appointmentId: string, actorUserId: string, note?: string) {
    const appointment = await this.db.appointment.findUniqueOrThrow({ where: { id: appointmentId } });
    if (appointment.status === "CHECKED_IN") {
      await this.startConsultation(appointmentId, actorUserId, note);
    }
    const current = await this.db.appointment.findUniqueOrThrow({ where: { id: appointmentId } });
    if (current.status !== "IN_CONSULTATION") throw new DomainError("Consultation is not in progress");
    const updated = await this.db.appointment.update({
      where: { id: appointmentId },
      data: {
        status: AppointmentStatus.COMPLETED,
        consultationNote: note ?? current.consultationNote,
        checkedOutAt: this.clock(),
        version: { increment: 1 },
      },
    });
    await this.db.appointmentStatusHistory.create({
      data: {
        appointmentId,
        fromStatus: "IN_CONSULTATION",
        toStatus: "COMPLETED",
        actorUserId,
        actorType: "USER",
      },
    });
    await this.db.queueEntry.updateMany({
      where: { appointmentId },
      data: { completedAt: this.clock() },
    });
    return updated;
  }
}
