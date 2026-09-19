import { randomUUID } from "node:crypto";
import { AppointmentStatus, type PrismaClient, VisitType } from "@/src/generated/prisma/client";
import { DomainError } from "@/src/server/errors";
import { BookingService } from "@/src/server/services/booking-service";

export class ReceptionService {
  constructor(
    private readonly db: PrismaClient,
    private readonly clock: () => Date = () => new Date(),
  ) {}

  async listQueue(queueDate: string) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(queueDate)) throw new DomainError("date must be YYYY-MM-DD");
    const day = new Date(`${queueDate}T00:00:00.000Z`);
    return this.db.queueEntry.findMany({
      where: { queueDate: day },
      include: {
        appointment: {
          include: {
            patient: true,
            doctor: { include: { user: true } },
            department: true,
          },
        },
      },
      orderBy: [{ priorityScore: "desc" }, { arrivedAt: "asc" }],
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
      priority: "URGENT",
      actorUserId: input.actorUserId,
    });
    const payment = await this.db.payment.create({
      data: {
        appointmentId: appointment.id,
        provider: "CASH",
        providerReference: `cash-${appointment.id}`,
        status: "PENDING",
        amountMinor: appointment.consultationFeeMinor,
        currency: appointment.feeCurrency,
        idempotencyKey: randomUUID(),
      },
    });
    await booking.markPendingPayment(appointment.id, payment.id);
    const confirmed = await booking.confirmPaidAppointment(payment.id, input.actorUserId);
    return { appointment: confirmed, patient };
  }

  async confirmCash(appointmentId: string, actorUserId: string) {
    const appointment = await this.db.appointment.findUnique({ where: { id: appointmentId } });
    if (!appointment) throw new DomainError("Appointment not found", 404);
    if (appointment.status !== "HELD" && appointment.status !== "PENDING_PAYMENT") {
      throw new DomainError("Appointment is not awaiting payment");
    }
    const booking = new BookingService(this.db, this.clock);
    const existing = await this.db.payment.findFirst({
      where: { appointmentId, provider: "CASH" },
      orderBy: { createdAt: "desc" },
    });
    const payment =
      existing ??
      (await this.db.payment.create({
        data: {
          appointmentId,
          provider: "CASH",
          providerReference: `cash-${appointmentId}-${Date.now()}`,
          status: "PENDING",
          amountMinor: appointment.consultationFeeMinor,
          currency: appointment.feeCurrency,
          idempotencyKey: randomUUID(),
        },
      }));
    if (appointment.status === "HELD") {
      await booking.markPendingPayment(appointmentId, payment.id);
    }
    const confirmed = await booking.confirmPaidAppointment(payment.id, actorUserId);
    return { id: confirmed.id, status: confirmed.status };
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
