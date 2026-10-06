import { randomUUID } from "node:crypto";
import type { PrismaClient } from "@/src/generated/prisma/client";
import { DomainError } from "@/src/server/errors";

export class AdminDoctorService {
  constructor(private readonly db: PrismaClient) {}

  async provisionDoctor(input: {
    email: string;
    displayName: string;
    licenseNo: string;
    departmentId: string;
    authSubject: string;
    createdById?: string;
    education?: string;
    specialization?: string;
    experienceYears?: number;
    defaultDurationMinutes: number;
  }) {
    const department = await this.db.department.findUnique({ where: { id: input.departmentId } });
    if (!department) throw new DomainError("Department not found", 404);
    const doctorRole = await this.db.role.findUnique({ where: { code: "DOCTOR" } });
    if (!doctorRole) throw new DomainError("DOCTOR role is not seeded");

    return this.db.$transaction(async (tx) => {
      const user = await tx.user.upsert({
        where: { authSubject: input.authSubject },
        update: { email: input.email, displayName: input.displayName, status: "INVITED" },
        create: { authSubject: input.authSubject, email: input.email, displayName: input.displayName, status: "INVITED" },
      });
      await tx.userRole.upsert({
        where: { userId_roleId: { userId: user.id, roleId: doctorRole.id } },
        update: {},
        create: { userId: user.id, roleId: doctorRole.id },
      });
      const doctor = await tx.doctor.create({
        data: {
          userId: user.id,
          licenseNo: input.licenseNo,
          education: input.education,
          specialization: input.specialization,
          experienceYears: input.experienceYears,
          defaultDurationMinutes: input.defaultDurationMinutes,
          createdById: input.createdById,
          departments: { create: { departmentId: input.departmentId, isPrimary: true } },
        },
      });
      await tx.auditLog.create({
        data: {
          action: "doctor.provision",
          entityType: "doctor",
          entityId: doctor.id,
          actorUserId: input.createdById,
          after: { email: input.email, licenseNo: input.licenseNo },
        },
      });
      await tx.notification.create({
        data: {
          userId: user.id,
          channel: "EMAIL",
          templateKey: "doctor-password-reset",
          payload: { inviteId: randomUUID(), email: input.email },
          outbox: { create: { topic: "notification.send", payload: { userId: user.id } } },
        },
      });
      return { user, doctor };
    });
  }

  private async loadManageable(doctorId: string, actor: { userId: string; roleCodes: string[] }) {
    const doctor = await this.db.doctor.findUnique({
      where: { id: doctorId },
      include: { user: { include: { roles: { include: { role: true } } } }, departments: true },
    });
    if (!doctor) throw new DomainError("Doctor not found", 404);
    if (doctor.userId === actor.userId) throw new DomainError("You cannot change your own access", 403);
    const targetIsSuperadmin = doctor.user.roles.some((row) => row.role.code === "SUPERADMIN");
    if (targetIsSuperadmin && !actor.roleCodes.includes("SUPERADMIN")) {
      throw new DomainError("Only a super-admin can manage this account", 403);
    }
    return doctor;
  }

  /**
   * Off-board a doctor (left the hospital, suspended, licence lapsed...). The account can no longer sign in,
   * the doctor disappears from booking, and future appointments are either blocked (default) or cancelled with
   * patient notification. Historical records (appointments, notes, audit) are retained - nothing is deleted.
   */
  async deactivate(input: {
    doctorId: string;
    actor: { userId: string; roleCodes: string[] };
    reason: string;
    cancelUpcoming: boolean;
  }) {
    const doctor = await this.loadManageable(input.doctorId, input.actor);
    const now = new Date();
    const upcoming = await this.db.appointment.findMany({
      where: {
        doctorId: doctor.id,
        startsAt: { gte: now },
        status: { in: ["HELD", "PENDING_PAYMENT", "CONFIRMED", "CHECKED_IN", "IN_CONSULTATION"] },
      },
      include: { patient: { select: { userId: true } }, payments: { select: { status: true } } },
    });
    const inProgress = upcoming.filter((row) => row.status === "CHECKED_IN" || row.status === "IN_CONSULTATION");
    if (inProgress.length > 0) {
      throw new DomainError("A patient is checked in or in consultation with this doctor. Finish those visits first.", 409, "ACTIVE_VISITS");
    }
    if (upcoming.length > 0 && !input.cancelUpcoming) {
      throw new DomainError(
        `${upcoming.length} upcoming appointment(s) are still booked with this doctor. Confirm cancellation (patients are notified) to continue.`,
        409,
        "UPCOMING_APPOINTMENTS",
      );
    }

    const refundsRequired = upcoming.filter((row) => row.payments.some((p) => p.status === "PAID")).length;
    await this.db.$transaction(async (tx) => {
      for (const appointment of upcoming) {
        await tx.appointment.update({ where: { id: appointment.id }, data: { status: "CANCELLED", version: { increment: 1 } } });
        await tx.appointmentStatusHistory.create({
          data: {
            appointmentId: appointment.id,
            fromStatus: appointment.status,
            toStatus: "CANCELLED",
            reason: "Doctor is no longer available",
            actorUserId: input.actor.userId,
            actorType: "USER",
          },
        });
        if (appointment.patient.userId) {
          await tx.notification.create({
            data: {
              userId: appointment.patient.userId,
              channel: "IN_APP",
              templateKey: "appointment-doctor-unavailable",
              payload: { appointmentId: appointment.id, reason: "Your doctor is no longer available. Please rebook with another doctor.", actions: ["REFUND", "RESCHEDULE"] },
              outbox: { create: { topic: "notification.send", payload: { appointmentId: appointment.id } } },
            },
          });
        }
      }
      await tx.waitlistEntry.updateMany({ where: { doctorId: doctor.id, status: { in: ["WAITING", "NOTIFIED"] } }, data: { status: "CANCELLED" } });
      await tx.doctor.update({
        where: { id: doctor.id },
        data: { active: false, clinicalStatus: "UNAVAILABLE", deactivatedAt: now, deactivationReason: input.reason },
      });
      await tx.user.update({ where: { id: doctor.userId }, data: { status: "DISABLED" } });
      await tx.auditLog.create({
        data: {
          action: "doctor.deactivate",
          entityType: "doctor",
          entityId: doctor.id,
          actorUserId: input.actor.userId,
          before: { active: doctor.active, userStatus: doctor.user.status },
          after: { active: false, userStatus: "DISABLED", reason: input.reason, cancelledAppointments: upcoming.length, refundsRequired },
        },
      });
    });
    return { authSubject: doctor.user.authSubject, cancelledAppointments: upcoming.length, refundsRequired };
  }

  async reactivate(input: { doctorId: string; actor: { userId: string; roleCodes: string[] } }) {
    const doctor = await this.loadManageable(input.doctorId, input.actor);
    if (!doctor.licenseNo || doctor.departments.length === 0) {
      throw new DomainError("Assign at least one department and a licence number before reactivating", 409);
    }
    await this.db.$transaction(async (tx) => {
      await tx.doctor.update({ where: { id: doctor.id }, data: { active: true, deactivatedAt: null, deactivationReason: null } });
      await tx.user.update({ where: { id: doctor.userId }, data: { status: "ACTIVE" } });
      await tx.auditLog.create({
        data: { action: "doctor.reactivate", entityType: "doctor", entityId: doctor.id, actorUserId: input.actor.userId, after: { active: true, userStatus: "ACTIVE" } },
      });
    });
    return { authSubject: doctor.user.authSubject };
  }

  /** Remove a doctor from one department without disabling their account. */
  async unassignDepartment(input: { doctorId: string; departmentId: string; actor: { userId: string; roleCodes: string[] } }) {
    const doctor = await this.loadManageable(input.doctorId, input.actor);
    const link = doctor.departments.find((row) => row.departmentId === input.departmentId);
    if (!link) throw new DomainError("Doctor is not assigned to this department", 404);
    if (doctor.active && doctor.departments.length === 1) {
      throw new DomainError("An active doctor must belong to at least one department. Assign another department first, or deactivate the doctor.", 409);
    }
    const upcoming = await this.db.appointment.count({
      where: {
        doctorId: doctor.id,
        departmentId: input.departmentId,
        startsAt: { gte: new Date() },
        status: { in: ["HELD", "PENDING_PAYMENT", "CONFIRMED", "CHECKED_IN", "IN_CONSULTATION"] },
      },
    });
    if (upcoming > 0) {
      throw new DomainError(`${upcoming} upcoming appointment(s) exist in this department for the doctor. Transfer or complete them first.`, 409);
    }
    await this.db.$transaction(async (tx) => {
      await tx.doctorDepartment.delete({ where: { doctorId_departmentId: { doctorId: doctor.id, departmentId: input.departmentId } } });
      if (link.isPrimary) {
        const next = doctor.departments.find((row) => row.departmentId !== input.departmentId);
        if (next) {
          await tx.doctorDepartment.update({
            where: { doctorId_departmentId: { doctorId: doctor.id, departmentId: next.departmentId } },
            data: { isPrimary: true },
          });
        }
      }
      await tx.auditLog.create({
        data: { action: "doctor.department.unassign", entityType: "doctor", entityId: doctor.id, actorUserId: input.actor.userId, after: { departmentId: input.departmentId } },
      });
    });
  }
}
