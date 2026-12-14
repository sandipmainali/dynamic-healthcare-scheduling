import { AppointmentStatus } from "@/src/generated/prisma/client";
import { prisma } from "@/src/server/db";
import { jsonError, jsonOk } from "@/src/server/http";
import { requireRole } from "@/src/server/auth/require-user";
import { DomainError } from "@/src/server/errors";

export const runtime = "nodejs";

export async function POST(_request: Request, context: { params: Promise<{ appointmentId: string }> }) {
  try {
    const staff = await requireRole(["RECEPTIONIST", "ADMIN", "SUPERADMIN", "DOCTOR"]);
    const { appointmentId } = await context.params;
    const updated = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM appointments WHERE id = ${appointmentId}::uuid FOR UPDATE`;
      const appointment = await tx.appointment.findUnique({
        where: { id: appointmentId },
        include: { payments: { where: { status: "PAID" } } },
      });
      if (!appointment) throw new DomainError("Appointment not found", 404);
      const canManageAllAppointments = staff.roleCodes.some((code) => ["RECEPTIONIST", "ADMIN", "SUPERADMIN"].includes(code));
      if (!canManageAllAppointments && appointment.doctorId !== staff.user.doctor?.id) {
        throw new DomainError("Appointment not found", 404);
      }
      if (appointment.status === "CHECKED_IN") return appointment;
      if (appointment.status !== "CONFIRMED") throw new DomainError("Only confirmed appointments can check in");
      const paidMinor = appointment.payments.reduce((sum, payment) => sum + payment.amountMinor, 0);
      if (paidMinor < appointment.consultationFeeMinor) {
        throw new DomainError("Record the appointment payment before check-in.", 409, "PAYMENT_REQUIRED");
      }

      const checkedInAt = new Date();
      const checkedIn = await tx.appointment.update({
        where: { id: appointmentId },
        data: { status: AppointmentStatus.CHECKED_IN, checkedInAt, version: { increment: 1 } },
      });
      await tx.appointmentStatusHistory.create({
        data: {
          appointmentId,
          fromStatus: "CONFIRMED",
          toStatus: "CHECKED_IN",
          actorUserId: staff.user.id,
          actorType: "USER",
        },
      });
      await tx.queueEntry.updateMany({
        where: { appointmentId },
        data: { arrivedAt: checkedInAt },
      });
      return checkedIn;
    });
    return jsonOk({ id: updated.id, status: updated.status, checkedInAt: updated.checkedInAt });
  } catch (error) {
    return jsonError(error);
  }
}
