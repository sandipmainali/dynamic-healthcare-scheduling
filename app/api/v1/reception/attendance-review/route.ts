import { requireRole } from "@/src/server/auth/require-user";
import { prisma } from "@/src/server/db";
import { jsonError, jsonOk } from "@/src/server/http";
import { ReceptionService } from "@/src/server/services/reception-service";

export const runtime = "nodejs";

export async function GET() {
  try {
    await requireRole(["RECEPTIONIST", "ADMIN", "SUPERADMIN"]);
    const { appointments: rows, graceMinutes } = await new ReceptionService(prisma).listNoShowReviews();
    return jsonOk({
      graceMinutes,
      appointments: rows.map((row) => ({
        id: row.id,
        status: row.status,
        startsAt: row.startsAt.toISOString(),
        endsAt: row.endsAt.toISOString(),
        reference: row.publicReference,
        patientName: `${row.patient.givenName} ${row.patient.familyName}`,
        medicalRecordNo: row.patient.medicalRecordNo,
        doctorName: row.doctor.user.displayName ?? "Doctor",
        departmentName: row.department.name,
        paymentStatus: row.payments.find((payment) => payment.status === "PAID")?.status ?? row.payments[0]?.status ?? "UNPAID",
      })),
    });
  } catch (error) {
    return jsonError(error);
  }
}
