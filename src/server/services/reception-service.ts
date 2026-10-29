import { randomUUID } from "node:crypto";
import { AppointmentStatus, type PrismaClient, VisitType } from "@/src/generated/prisma/client";
import { DomainError } from "@/src/server/errors";
import { BookingService } from "@/src/server/services/booking-service";
import { PaymentService } from "@/src/server/services/payment-service";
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
    return this.db.appointment.findMany({
      where: {
        startsAt: { gte: start, lt: end },
        status: { in: ["HELD", "PENDING_PAYMENT", "CONFIRMED", "CHECKED_IN", "IN_CONSULTATION"] },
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
