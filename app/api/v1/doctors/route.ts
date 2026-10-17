import { prisma } from "@/src/server/db";
import { jsonError, jsonOk } from "@/src/server/http";
import { activeStatusWindow, effectiveStatus, isOpenEndedlyOffline } from "@/src/server/lib/doctor-status";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const departmentId = url.searchParams.get("departmentId");
    // Patient-facing booking list. Doctors who are Busy/Emergency/Unavailable for a limited
    // window stay listed (their open slots simply skip that window); only doctors with no end
    // time on an offline status are hidden.
    const doctors = await prisma.doctor.findMany({
      where: {
        active: true,
        ...(departmentId ? { departments: { some: { departmentId } } } : {}),
      },
      include: {
        user: { select: { displayName: true, email: true } },
        departments: { include: { department: { select: { id: true, name: true, code: true } } } },
      },
      orderBy: { createdAt: "asc" },
    });
    const now = new Date();
    return jsonOk({
      doctors: doctors
        .filter((doctor) => !isOpenEndedlyOffline(doctor, now))
        .map((doctor) => ({
          id: doctor.id,
          name: doctor.user.displayName,
          email: doctor.user.email,
          licenseNo: doctor.licenseNo,
          specialization: doctor.specialization,
          photoUrl: doctor.photoUrl,
          experienceYears: doctor.experienceYears,
          clinicalStatus: effectiveStatus(doctor, now),
          statusUntil: activeStatusWindow(doctor, now)?.endsAt ?? null,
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
