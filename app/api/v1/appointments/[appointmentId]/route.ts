import { prisma } from "@/src/server/db";
import { jsonError, jsonOk } from "@/src/server/http";
import { requireUserContext } from "@/src/server/auth/require-user";
import { DomainError } from "@/src/server/errors";

export const runtime = "nodejs";

export async function GET(_request: Request, context: { params: Promise<{ appointmentId: string }> }) {
  try {
    const ctx = await requireUserContext();
    const { appointmentId } = await context.params;
    const appointment = await prisma.appointment.findUnique({
      where: { id: appointmentId },
      include: {
        doctor: { include: { user: true } },
        department: true,
        payments: true,
        statusHistory: { orderBy: { occurredAt: "asc" } },
        transferOffers: true,
      },
    });
    if (!appointment) throw new DomainError("Appointment not found", 404, "NOT_FOUND");
    const isOwner = ctx.user.patient?.id === appointment.patientId;
    const isAssignedDoctor = ctx.roleCodes.includes("DOCTOR") && ctx.user.doctor?.id === appointment.doctorId;
    const isStaff = ctx.roleCodes.some((code) => ["ADMIN", "SUPERADMIN", "RECEPTIONIST"].includes(code));
    if (!isOwner && !isAssignedDoctor && !isStaff) throw new DomainError("Forbidden", 403);
    return jsonOk({
      id: appointment.id,
      reference: appointment.publicReference,
      status: appointment.status,
      visitType: appointment.visitType,
      priority: appointment.priority,
      startsAt: appointment.startsAt.toISOString(),
      endsAt: appointment.endsAt.toISOString(),
      etaStartsAt: appointment.etaStartsAt?.toISOString() ?? null,
      delayMinutes: appointment.delayMinutes,
      estimatedMinutes: appointment.estimatedMinutes,
      holdExpiresAt: appointment.holdExpiresAt?.toISOString() ?? null,
      consultationFeeMinor: appointment.consultationFeeMinor,
      feeCurrency: appointment.feeCurrency,
      doctorName: appointment.doctor.user.displayName,
      departmentName: appointment.department.name,
      payments: appointment.payments,
      statusHistory: appointment.statusHistory,
      transferOffers: appointment.transferOffers.map((offer) =>
        isOwner || isAssignedDoctor ? offer : { ...offer, reason: null },
      ),
    });
  } catch (error) {
    return jsonError(error);
  }
}
