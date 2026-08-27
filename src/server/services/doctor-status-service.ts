import type { PrismaClient } from "@/src/generated/prisma/client";
import { DomainError } from "@/src/server/errors";
import { AvailabilityService } from "@/src/server/services/availability-service";
import { BookingService } from "@/src/server/services/booking-service";

export class DoctorStatusService {
  constructor(
    private readonly db: PrismaClient,
    private readonly clock: () => Date = () => new Date(),
  ) {}

  async setStatus(doctorId: string, clinicalStatus: "AVAILABLE" | "BUSY" | "UNAVAILABLE" | "EMERGENCY", actorUserId?: string, reason?: string) {
    const doctor = await this.db.doctor.update({
      where: { id: doctorId },
      data: { clinicalStatus },
      include: { departments: true },
    });
    await this.db.auditLog.create({
      data: {
        action: "doctor.status.change",
        entityType: "doctor",
        entityId: doctorId,
        actorUserId,
        after: { clinicalStatus, reason },
      },
    });
    if (clinicalStatus === "EMERGENCY" || clinicalStatus === "UNAVAILABLE") {
      return this.offerTransfers(doctorId, actorUserId, reason);
    }
    return { doctorId, clinicalStatus, offersCreated: 0 };
  }

  private async offerTransfers(doctorId: string, actorUserId?: string, reason?: string) {
    const upcoming = await this.db.appointment.findMany({
      where: { doctorId, status: { in: ["CONFIRMED", "PENDING_PAYMENT", "HELD"] }, startsAt: { gte: this.clock() } },
      include: { patient: true, department: true },
    });
    const availability = new AvailabilityService(this.db);
    let offersCreated = 0;
    for (const appointment of upcoming) {
      const peers = await this.db.doctor.findMany({
        where: {
          id: { not: doctorId },
          active: true,
          clinicalStatus: "AVAILABLE",
          departments: { some: { departmentId: appointment.departmentId } },
        },
      });
      let offered = false;
      for (const peer of peers) {
        const date = appointment.startsAt.toISOString().slice(0, 10);
        const slots = await availability.listSlots(peer.id, date, appointment.visitType);
        const slot = slots[0];
        if (!slot) continue;
        await this.db.transferOffer.create({
          data: {
            appointmentId: appointment.id,
            fromDoctorId: doctorId,
            toDoctorId: peer.id,
            proposedStartsAt: slot.startsAt,
            proposedEndsAt: slot.endsAt,
            expiresAt: new Date(this.clock().getTime() + 30 * 60_000),
          },
        });
        if (appointment.patient.userId) {
          await this.db.notification.create({
            data: {
              userId: appointment.patient.userId,
              channel: "IN_APP",
              templateKey: "appointment-transfer-offer",
              payload: {
                appointmentId: appointment.id,
                reason,
                toDoctorId: peer.id,
                proposedStartsAt: slot.startsAt.toISOString(),
                actions: ["ACCEPT", "REJECT", "REFUND", "RESCHEDULE"],
              },
              outbox: { create: { topic: "notification.send", payload: { appointmentId: appointment.id } } },
            },
          });
        }
        offered = true;
        offersCreated += 1;
        break;
      }
      if (!offered && appointment.patient.userId) {
        await this.db.notification.create({
          data: {
            userId: appointment.patient.userId,
            channel: "IN_APP",
            templateKey: "appointment-doctor-unavailable",
            payload: { appointmentId: appointment.id, reason, actions: ["REFUND", "RESCHEDULE"] },
            outbox: { create: { topic: "notification.send", payload: { appointmentId: appointment.id } } },
          },
        });
      }
    }
    await this.db.auditLog.create({
      data: { action: "doctor.transfer.offers", entityType: "doctor", entityId: doctorId, actorUserId, after: { offersCreated } },
    });
    return { doctorId, offersCreated };
  }

  async decideTransfer(params: {
    appointmentId: string;
    offerId: string;
    patientId: string;
    decision: "ACCEPT" | "REJECT" | "REFUND" | "RESCHEDULE";
    rescheduleStartsAt?: Date;
    actorUserId?: string;
  }) {
    const offer = await this.db.transferOffer.findUniqueOrThrow({
      where: { id: params.offerId },
      include: { appointment: true },
    });
    if (offer.appointment.patientId !== params.patientId) throw new DomainError("Offer does not belong to this patient", 403);
    if (offer.status !== "OFFERED") throw new DomainError("Offer is no longer active");
    if (params.decision === "ACCEPT") {
      const updated = await this.db.appointment.update({
        where: { id: offer.appointmentId },
        data: {
          doctorId: offer.toDoctorId,
          startsAt: offer.proposedStartsAt,
          endsAt: offer.proposedEndsAt,
          etaStartsAt: offer.proposedStartsAt,
          version: { increment: 1 },
        },
      });
      await this.db.transferOffer.update({ where: { id: offer.id }, data: { status: "ACCEPTED" } });
      return updated;
    }
    if (params.decision === "REJECT") {
      await this.db.transferOffer.update({ where: { id: offer.id }, data: { status: "REJECTED" } });
      return offer.appointment;
    }
    const booking = new BookingService(this.db, this.clock);
    if (params.decision === "REFUND") {
      await this.db.transferOffer.update({ where: { id: offer.id }, data: { status: "REJECTED" } });
      const cancelled = await booking.cancel(offer.appointmentId, params.actorUserId, "Refund requested after doctor unavailability");
      await this.db.payment.updateMany({
        where: { appointmentId: offer.appointmentId, status: "PAID" },
        data: { status: "REFUNDED" },
      });
      return cancelled;
    }
    if (!params.rescheduleStartsAt) throw new DomainError("rescheduleStartsAt is required");
    await this.db.transferOffer.update({ where: { id: offer.id }, data: { status: "REJECTED" } });
    await booking.cancel(offer.appointmentId, params.actorUserId, "Rescheduled after doctor unavailability");
    return booking.create({
      requestId: crypto.randomUUID(),
      patientId: params.patientId,
      doctorId: offer.fromDoctorId,
      departmentId: offer.appointment.departmentId,
      startsAt: params.rescheduleStartsAt,
      visitType: offer.appointment.visitType,
      actorUserId: params.actorUserId,
    });
  }
}
