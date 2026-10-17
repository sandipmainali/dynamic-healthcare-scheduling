import { prisma } from "@/src/server/db";
import { jsonError, jsonOk } from "@/src/server/http";
import { AvailabilityNotFoundError } from "@/src/server/errors";
import { effectiveStatus } from "@/src/server/lib/doctor-status";

export const runtime = "nodejs";

export async function GET(_request: Request, context: { params: Promise<{ doctorId: string }> }) {
  try {
    const { doctorId } = await context.params;
    const doctor = await prisma.doctor.findFirst({
      where: { id: doctorId, active: true },
      include: {
        user: { select: { displayName: true } },
        departments: { include: { department: true } },
        fees: true,
      },
    });
    if (!doctor) throw new AvailabilityNotFoundError();
    return jsonOk({
      id: doctor.id,
      name: doctor.user.displayName,
      licenseNo: doctor.licenseNo,
      specialization: doctor.specialization,
      education: doctor.education,
      clinicalStatus: effectiveStatus(doctor, new Date()),
      photoUrl: doctor.photoUrl,
      defaultDurationMinutes: doctor.defaultDurationMinutes,
      departments: doctor.departments.map((row) => row.department),
      fees: doctor.fees,
    });
  } catch (error) {
    return jsonError(error);
  }
}
