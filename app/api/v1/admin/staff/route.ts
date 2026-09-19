import { prisma } from "@/src/server/db";
import { requireRole } from "@/src/server/auth/require-user";
import { jsonError, jsonOk } from "@/src/server/http";

export const runtime = "nodejs";

export async function GET() {
  try {
    await requireRole(["ADMIN", "SUPERADMIN"]);
    const users = await prisma.user.findMany({
      where: { roles: { some: { role: { code: { in: ["DOCTOR", "RECEPTIONIST", "ADMIN"] } } } } },
      include: {
        roles: { include: { role: true } },
        doctor: { include: { departments: { include: { department: { select: { id: true, name: true } } } } } },
      },
      orderBy: { createdAt: "desc" },
    });
    return jsonOk({ staff: users.map((user) => ({
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      status: user.status,
      roles: user.roles.map(({ role }) => role.code),
      doctor: user.doctor ? {
        id: user.doctor.id,
        licenseNo: user.doctor.licenseNo,
        education: user.doctor.education,
        specialization: user.doctor.specialization,
        experienceYears: user.doctor.experienceYears,
        departments: user.doctor.departments.map(({ department }) => department),
      } : null,
    })) });
  } catch (error) {
    return jsonError(error);
  }
}
