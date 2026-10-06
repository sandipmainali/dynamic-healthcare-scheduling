import { prisma } from "@/src/server/db";
import { requireRole } from "@/src/server/auth/require-user";
import { jsonError, jsonOk } from "@/src/server/http";
import { AdminDoctorService } from "@/src/server/services/admin-doctor-service";

export const runtime = "nodejs";

export async function DELETE(_request: Request, context: { params: Promise<{ doctorId: string; departmentId: string }> }) {
  try {
    const actor = await requireRole(["ADMIN", "SUPERADMIN"]);
    const { doctorId, departmentId } = await context.params;
    await new AdminDoctorService(prisma).unassignDepartment({ doctorId, departmentId, actor: { userId: actor.user.id, roleCodes: actor.roleCodes } });
    return jsonOk({ doctorId, departmentId, unassigned: true });
  } catch (error) {
    return jsonError(error);
  }
}
