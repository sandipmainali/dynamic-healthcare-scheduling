import { prisma } from "@/src/server/db";
import { jsonError, jsonOk } from "@/src/server/http";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const departmentId = url.searchParams.get("departmentId");
    // This endpoint is patient-facing (booking flow): only clinicians who are currently
    // marked Available should be offered for a new booking. Busy/Emergency/Unavailable
    // doctors are hidden here; staff manage the full roster via /api/v1/admin/doctors.
    const doctors = await prisma.doctor.findMany({
      where: {
        active: true,
        clinicalStatus: "AVAILABLE",
        ...(departmentId ? { departments: { some: { departmentId } } } : {}),
      },
      include: {
        user: { select: { displayName: true, email: true } },
        departments: { include: { department: { select: { id: true, name: true, code: true } } } },
      },
      orderBy: { createdAt: "asc" },
    });
    return jsonOk({
      doctors: doctors.map((doctor) => ({
        id: doctor.id,
        name: doctor.user.displayName,
        email: doctor.user.email,
        licenseNo: doctor.licenseNo,
        specialization: doctor.specialization,
        clinicalStatus: doctor.clinicalStatus,
        defaultDurationMinutes: doctor.defaultDurationMinutes,
        departments: doctor.departments.map((row) => ({
          id: row.department.id,
          name: row.department.name,
          code: row.department.code,
          primary: row.isPrimary,
        })),
      })),
    });
  } catch (error) {
    return jsonError(error);
  }
}
