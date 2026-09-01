import { requireRole } from "@/src/server/auth/require-user";
import { prisma } from "@/src/server/db";
import { jsonError, jsonOk } from "@/src/server/http";
import { ReceptionService } from "@/src/server/services/reception-service";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    await requireRole(["RECEPTIONIST", "ADMIN", "SUPERADMIN"]);
    const date = new URL(request.url).searchParams.get("date") ?? new Date().toISOString().slice(0, 10);
    const rows = await new ReceptionService(prisma).listQueue(date);
    return jsonOk({
      date,
      queue: rows.map((row) => ({
        id: row.id,
        appointmentId: row.appointmentId,
        priorityScore: row.priorityScore,
        arrivedAt: row.arrivedAt?.toISOString() ?? null,
        calledAt: row.calledAt?.toISOString() ?? null,
        completedAt: row.completedAt?.toISOString() ?? null,
        status: row.appointment.status,
        startsAt: row.appointment.startsAt.toISOString(),
        reference: row.appointment.publicReference,
        patientName: `${row.appointment.patient.givenName} ${row.appointment.patient.familyName}`,
        doctorName: row.appointment.doctor.user.displayName,
        departmentName: row.appointment.department.name,
        visitType: row.appointment.visitType,
      })),
    });
  } catch (error) {
    return jsonError(error);
  }
}
