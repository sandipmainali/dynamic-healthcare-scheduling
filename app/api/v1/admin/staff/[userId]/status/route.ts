import { prisma } from "@/src/server/db";
import { requireRole } from "@/src/server/auth/require-user";
import { jsonError, jsonOk } from "@/src/server/http";
import { DomainError } from "@/src/server/errors";
import { createAdminSupabase } from "@/src/lib/supabase/admin";
import { revokeTrustedDevices } from "@/src/server/auth/trusted-device";

export const runtime = "nodejs";

export async function PATCH(request: Request, context: { params: Promise<{ userId: string }> }) {
  try {
    const actor = await requireRole(["ADMIN", "SUPERADMIN"]);
    const { userId } = await context.params;
    const body = await request.json() as { status?: "ACTIVE" | "SUSPENDED" | "DISABLED"; departmentId?: string };
    const status = body.status;
    if (!status) throw new DomainError("status is required");
    if (userId === actor.user.id) throw new DomainError("You cannot change your own access", 403);
    const target = await prisma.user.findUnique({ where: { id: userId }, include: { roles: { include: { role: true } } } });
    if (!target) throw new DomainError("User not found", 404);
    if (target.roles.some((r) => r.role.code === "SUPERADMIN") && !actor.roleCodes.includes("SUPERADMIN")) throw new DomainError("Only a super-admin can manage super-admins", 403);
    const isDoctor = target.roles.some((r) => r.role.code === "DOCTOR");
    const doctor = isDoctor ? await prisma.doctor.findUnique({ where: { userId }, include: { departments: true } }) : null;
    if (status === "ACTIVE" && isDoctor && (!doctor || !doctor.licenseNo || (!doctor.departments.length && !body.departmentId))) {
      throw new DomainError("Doctor profile, license number, and department assignment are required before activation", 409);
    }
    if (status === "ACTIVE" && doctor && !doctor.active) {
      throw new DomainError("This doctor was deactivated. Reactivate them from the Doctors page.", 409);
    }
    if (body.departmentId) {
      if (!doctor) throw new DomainError("A doctor profile is required for department assignment", 409);
      const department = await prisma.department.findUnique({ where: { id: body.departmentId, active: true } });
      if (!department) throw new DomainError("Department not found", 404);
    }
    const updated = await prisma.$transaction(async (tx) => {
      if (body.departmentId && doctor) {
        await tx.doctorDepartment.upsert({
          where: { doctorId_departmentId: { doctorId: doctor.id, departmentId: body.departmentId } },
          create: { doctorId: doctor.id, departmentId: body.departmentId, isPrimary: doctor.departments.length === 0 },
          update: {},
        });
      }
      const user = await tx.user.update({ where: { id: userId }, data: { status } });
      await tx.auditLog.create({ data: { action: `staff.status.${status.toLowerCase()}`, entityType: "user", entityId: userId, actorUserId: actor.user.id, after: { status, departmentId: body.departmentId ?? null } } });
      return user;
    });
    if (status !== "ACTIVE") {
      await revokeTrustedDevices(updated.id);
      await createAdminSupabase().auth.admin.signOut(updated.authSubject, "global");
    }
    return jsonOk({ userId: updated.id, status: updated.status });
  } catch (error) { return jsonError(error); }
}
