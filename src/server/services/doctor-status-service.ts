import type { PrismaClient } from "@/src/generated/prisma/client";
import { DomainError } from "@/src/server/errors";
import { AvailabilityService } from "@/src/server/services/availability-service";
import { BookingService } from "@/src/server/services/booking-service";
import { isPatientProfileComplete } from "@/src/server/lib/patient-profile";

/** Minimum notice before any rebooked slot, and how far ahead we search for one. */
const TRANSFER_LEAD_MS = 30 * 60_000;
const TRANSFER_SEARCH_DAYS = 14;
const MAX_STATUS_WINDOW_MS = 24 * 3_600_000;

export class DoctorStatusService {
  constructor(
    private readonly db: PrismaClient,
    private readonly clock: () => Date = () => new Date(),
  ) {}

  /**
   * Earliest open slot for a doctor that starts after `notBefore`. Never returns a time in the past:
   * the search begins at the later of the original appointment time and now + lead time, and scans
   * forward day by day so a fully booked day rolls over to the next working day.
   */
  private async nextOpenSlot(
    doctorId: string,
    visitType: Parameters<AvailabilityService["listSlots"]>[2],
    notBefore: Date,
    patientDateOfBirth?: Date | null,
  ) {
    const availability = new AvailabilityService(this.db);
    const earliest = new Date(Math.max(notBefore.getTime(), this.clock().getTime() + TRANSFER_LEAD_MS));
    // Start one day early so doctors in timezones ahead/behind UTC are not skipped.
    const first = new Date(earliest.getTime() - 86_400_000);
    for (let offset = 0; offset <= TRANSFER_SEARCH_DAYS; offset += 1) {
      const day = new Date(first.getTime() + offset * 86_400_000).toISOString().slice(0, 10);
      const slots = await availability.listSlots(doctorId, day, visitType, { patientDateOfBirth });
      const slot = slots.find((candidate) => candidate.startsAt >= earliest);
      if (slot) return slot;
    }
    return null;
  }

  async setStatus(
    doctorId: string,
    clinicalStatus: "AVAILABLE" | "BUSY" | "UNAVAILABLE" | "EMERGENCY",
    actorUserId?: string,
    reason?: string,
    until?: Date,
  ) {
    const now = this.clock();
    if (clinicalStatus !== "AVAILABLE") {
      if (!until || until <= now) throw new DomainError("Choose when you will be back (a future time)", 400, "STATUS_UNTIL_REQUIRED");
      if (until.getTime() - now.getTime() > MAX_STATUS_WINDOW_MS) {
        throw new DomainError("A status can last at most 24 hours. Use Schedule blocks for longer leave.", 400, "STATUS_WINDOW_TOO_LONG");
      }
    }
    const window = clinicalStatus === "AVAILABLE" ? null : { until: until! };
    await this.db.doctor.update({
      where: { id: doctorId },
      data: {
        clinicalStatus,
        statusUntil: window?.until ?? null,
        statusReason: window ? reason ?? null : null,
        statusChangedAt: now,
      },
    });
    await this.db.auditLog.create({
      data: {
        action: "doctor.status.change",
        entityType: "doctor",
        entityId: doctorId,
        actorUserId,
        after: { clinicalStatus, reason, until: window?.until.toISOString() ?? null },
      },
    });
    if (!window) return { doctorId, clinicalStatus, statusUntil: null, offersCreated: 0, patientsNotified: 0 };
    const outcome =
      clinicalStatus === "BUSY"
        ? await this.notifyDelayed(doctorId, window.until)
        : await this.offerTransfers(doctorId, window.until, actorUserId, reason);
    return { doctorId, clinicalStatus, statusUntil: window.until.toISOString(), ...outcome };
  }

  /** How many patients a status window would touch; shown to the doctor before they confirm. */
  async previewImpact(doctorId: string, until: Date) {
    return { affectedPatients: (await this.affectedAppointments(doctorId, until)).length };
  }

  /** Appointments the status window actually touches: starting inside it, or already waiting. */
  private affectedAppointments(doctorId: string, until: Date) {
    const now = this.clock();
    return this.db.appointment.findMany({
      where: {
        doctorId,
        status: { in: ["CONFIRMED", "PENDING_PAYMENT", "HELD", "CHECKED_IN"] },
        OR: [{ status: "CHECKED_IN" }, { startsAt: { gte: now, lt: until } }],
      },
      include: { patient: true, department: true },
      orderBy: { startsAt: "asc" },
    });
  }

  /** Busy: appointments are kept, but patients inside the window are told about the delay. */
  private async notifyDelayed(doctorId: string, until: Date) {
    const affected = await this.affectedAppointments(doctorId, until);
    let patientsNotified = 0;
    for (const appointment of affected) {
      if (!appointment.patient.userId) continue;
      await this.db.notification.create({
        data: {
          userId: appointment.patient.userId,
          channel: "IN_APP",
          templateKey: "appointment-doctor-delayed",
          payload: { appointmentId: appointment.id, until: until.toISOString(), actions: ["WAIT", "RESCHEDULE", "CANCEL"] },
          outbox: { create: { topic: "notification.send", payload: { appointmentId: appointment.id } } },
        },
      });
      patientsNotified += 1;
    }
    return { offersCreated: 0, patientsNotified };
  }

  private async offerTransfers(doctorId: string, until: Date, actorUserId?: string, reason?: string) {
    const upcoming = await this.affectedAppointments(doctorId, until);
    const availability = new AvailabilityService(this.db);
    let offersCreated = 0;
    let patientsNotified = 0;
    for (const appointment of upcoming) {
      const peers = await this.db.doctor.findMany({
        where: {
          id: { not: doctorId },
          active: true,
          departments: { some: { departmentId: appointment.departmentId } },
        },
      });
      let offered = false;
      for (const peer of peers) {
        const date = appointment.startsAt.toISOString().slice(0, 10);
        const slots = await availability.listSlots(peer.id, date, appointment.visitType, {
          patientDateOfBirth: appointment.patient.dateOfBirth,
        });
        const slot = slots[0];
        if (!slot) continue;
        await this.db.transferOffer.updateMany({
          where: { appointmentId: appointment.id, status: "OFFERED" },
          data: { status: "SUPERSEDED" },
        });
        await this.db.transferOffer.create({
          data: {
            appointmentId: appointment.id,
            fromDoctorId: doctorId,
            toDoctorId: peer.id,
            departmentId: appointment.departmentId,
            initiatedBy: "SYSTEM",
            reason,
            proposedStartsAt: slot.startsAt,
            proposedEndsAt: slot.endsAt,
            expiresAt: new Date(this.clock().getTime() + 30 * 60_000),
          },
        });
        if (appointment.patient.userId) {
          patientsNotified += 1;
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
        patientsNotified += 1;
        await this.db.notification.create({
          data: {
            userId: appointment.patient.userId,
            channel: "IN_APP",
            templateKey: "appointment-doctor-unavailable",
            payload: { appointmentId: appointment.id, until: until.toISOString(), actions: ["REFUND", "RESCHEDULE"] },
            outbox: { create: { topic: "notification.send", payload: { appointmentId: appointment.id } } },
          },
        });
      }
    }
    await this.db.auditLog.create({
      data: { action: "doctor.transfer.offers", entityType: "doctor", entityId: doctorId, actorUserId, after: { offersCreated, patientsNotified } },
    });
    return { offersCreated, patientsNotified };
  }

  /**
   * Doctor-initiated referral: hand a specific patient off to a colleague, optionally in a
   * different department (e.g. the patient's condition needs a different specialty), independent
   * of the doctor's own clinical status. Mirrors the system-generated emergency fallback flow so
   * the patient sees and decides on the same accept/reject/refund/reschedule offer UI.
   */
  async requestManualTransfer(params: {
    appointmentId: string;
    fromDoctorId: string;
    targetDepartmentId: string;
    targetDoctorId?: string;
    reason: string;
    actorUserId?: string;
  }) {
    const appointment = await this.db.appointment.findUniqueOrThrow({
      where: { id: params.appointmentId },
      include: { patient: true },
    });
    if (appointment.doctorId !== params.fromDoctorId) {
      throw new DomainError("Appointment is not assigned to this doctor", 403);
    }
    if (!["CONFIRMED", "PENDING_PAYMENT", "HELD", "CHECKED_IN"].includes(appointment.status)) {
      throw new DomainError("Appointment is not in a transferable state");
    }

    let targetDoctor: { id: string } | null = null;
    if (params.targetDoctorId) {
      targetDoctor = await this.db.doctor.findFirst({
        where: {
          id: params.targetDoctorId,
          active: true,
          departments: { some: { departmentId: params.targetDepartmentId } },
        },
        select: { id: true },
      });
      if (!targetDoctor) throw new DomainError("Target doctor is not part of the target department");
    } else {
      const candidates = await this.db.doctor.findMany({
        where: {
          id: { not: params.fromDoctorId },
          active: true,
          clinicalStatus: "AVAILABLE",
          departments: { some: { departmentId: params.targetDepartmentId } },
        },
        select: { id: true },
      });
      let best: Awaited<ReturnType<DoctorStatusService["nextOpenSlot"]>> = null;
      for (const candidate of candidates) {
        const found = await this.nextOpenSlot(
          candidate.id,
          appointment.visitType,
          appointment.startsAt,
          appointment.patient.dateOfBirth,
        );
        if (found && (!best || found.startsAt < best.startsAt)) {
          best = found;
          targetDoctor = candidate;
        }
      }
    }
    if (!targetDoctor) throw new DomainError("No available doctor was found in the target department");

    const slot = await this.nextOpenSlot(
      targetDoctor.id,
      appointment.visitType,
      appointment.startsAt,
      appointment.patient.dateOfBirth,
    );
    if (!slot) throw new DomainError("The target doctor has no open upcoming slots in the next two weeks");

    await this.db.transferOffer.updateMany({
      where: { appointmentId: appointment.id, status: "OFFERED" },
      data: { status: "SUPERSEDED" },
    });

    const offer = await this.db.transferOffer.create({
      data: {
        appointmentId: appointment.id,
        fromDoctorId: params.fromDoctorId,
        toDoctorId: targetDoctor.id,
        departmentId: params.targetDepartmentId,
        initiatedBy: "DOCTOR",
        reason: params.reason,
        proposedStartsAt: slot.startsAt,
        proposedEndsAt: slot.endsAt,
        expiresAt: new Date(this.clock().getTime() + 60 * 60_000),
      },
    });

    if (appointment.patient.userId) {
      await this.db.notification.create({
        data: {
          userId: appointment.patient.userId,
          channel: "IN_APP",
          templateKey: "appointment-referral-offer",
          payload: {
            appointmentId: appointment.id,
            reason: params.reason,
            toDoctorId: targetDoctor.id,
            departmentId: params.targetDepartmentId,
            proposedStartsAt: slot.startsAt.toISOString(),
            actions: ["ACCEPT", "REJECT", "REFUND", "RESCHEDULE"],
          },
          outbox: { create: { topic: "notification.send", payload: { appointmentId: appointment.id } } },
        },
      });
    }

    await this.db.auditLog.create({
      data: {
        action: "doctor.transfer.request",
        entityType: "appointment",
        entityId: appointment.id,
        actorUserId: params.actorUserId,
        after: { toDoctorId: targetDoctor.id, departmentId: params.targetDepartmentId, reason: params.reason },
      },
    });

    return offer;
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
      include: { appointment: { include: { patient: { select: { dateOfBirth: true } } } } },
    });
    if (offer.appointment.patientId !== params.patientId) throw new DomainError("Offer does not belong to this patient", 403);
    if (offer.status !== "OFFERED") throw new DomainError("Offer is no longer active");
    if (params.decision === "RESCHEDULE") {
      const patient = await this.db.patient.findUnique({ where: { id: params.patientId } });
      if (!patient || !isPatientProfileComplete(patient)) {
        throw new DomainError("Complete your name, date of birth, and phone number before rescheduling.", 409, "PATIENT_PROFILE_INCOMPLETE");
      }
    }
    if (params.decision === "ACCEPT") {
      // The offer may have sat unanswered: re-verify the proposed time is still in the future and free,
      // otherwise move to the next open slot rather than booking into the past or a taken slot.
      let startsAt = offer.proposedStartsAt;
      let endsAt = offer.proposedEndsAt;
      const next = await this.nextOpenSlot(
        offer.toDoctorId,
        offer.appointment.visitType,
        startsAt,
        offer.appointment.patient.dateOfBirth,
      );
      if (!next) throw new DomainError("No upcoming slot is available with this doctor. Please choose a refund or reschedule.", 409);
      if (next.startsAt.getTime() !== startsAt.getTime()) {
        startsAt = next.startsAt;
        endsAt = next.endsAt;
      }
      const updated = await this.db.appointment.update({
        where: { id: offer.appointmentId },
        data: {
          doctorId: offer.toDoctorId,
          departmentId: offer.departmentId,
          startsAt,
          endsAt,
          etaStartsAt: startsAt,
          version: { increment: 1 },
        },
      });
      await this.db.transferOffer.update({ where: { id: offer.id }, data: { status: "ACCEPTED" } });
      await this.db.transferOffer.updateMany({
        where: { appointmentId: offer.appointmentId, status: "OFFERED", id: { not: offer.id } },
        data: { status: "SUPERSEDED" },
      });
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
