import { prisma } from "@/src/server/db";
import { jsonError, jsonOk } from "@/src/server/http";
import { requireDoctorContext } from "@/src/server/auth/require-user";

export const runtime = "nodejs";

export async function GET() {
  try {
    const doctor = await requireDoctorContext();
    const appointments = await prisma.appointment.findMany({
      where: {
        doctorId: doctor.doctorId,
        status: { in: ["CONFIRMED", "CHECKED_IN", "IN_CONSULTATION", "PENDING_PAYMENT", "HELD"] },
        startsAt: { gte: new Date(Date.now() - 36 * 3600_000) },
      },
      include: { patient: true, department: true, queueEntry: true },
      orderBy: { startsAt: "asc" },
    });
    return jsonOk({
      appointments: appointments.map((row) => ({
        id: row.id,
        reference: row.publicReference,
        status: row.status,
        startsAt: row.startsAt.toISOString(),
        endsAt: row.endsAt.toISOString(),
        patientName: `${row.patient.givenName} ${row.patient.familyName}`,
        visitType: row.visitType,
        priority: row.priority,
        priorityScore: row.queueEntry?.priorityScore ?? 0,
      })),
    });
  } catch (error) {
    return jsonError(error);
  }
}
