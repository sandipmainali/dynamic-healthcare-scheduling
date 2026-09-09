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
}
