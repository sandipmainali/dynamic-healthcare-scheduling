import { requireRole } from "@/src/server/auth/require-user";
import { prisma } from "@/src/server/db";
import { jsonError, jsonOk } from "@/src/server/http";
import { ReceptionService } from "@/src/server/services/reception-service";
import { formatInTimeZone } from "date-fns-tz";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    await requireRole(["RECEPTIONIST", "ADMIN", "SUPERADMIN"]);
    const date = new URL(request.url).searchParams.get("date") ?? formatInTimeZone(new Date(), "Asia/Kathmandu", "yyyy-MM-dd");
    const rows = await new ReceptionService(prisma).listQueue(date);
    return jsonOk({
      date,
      appointments: rows.map((row) => ({
        id: row.id,
        status: row.status,
        startsAt: row.startsAt.toISOString(),
        reference: row.publicReference,
        patientName: `${row.patient.givenName} ${row.patient.familyName}`,
        priority: row.priority,
        medicalRecordNo: row.patient.medicalRecordNo,
        doctorName: row.doctor.user.displayName ?? "Doctor",
        departmentName: row.department.name,
        visitType: row.visitType,
        consultationFeeMinor: row.consultationFeeMinor,
        feeCurrency: row.feeCurrency,
        paymentStatus: row.payments.find((payment) => payment.status === "PAID")?.status ?? row.payments[0]?.status ?? "UNPAID",
        paymentProvider: row.payments.find((payment) => payment.status === "PAID")?.provider ?? row.payments[0]?.provider ?? null,
        arrivedAt: row.queueEntry?.arrivedAt?.toISOString() ?? null,
      })),
    });
  } catch (error) {
    return jsonError(error);
  }
}
