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
    const appointment = await prisma.appointment.findUnique({ where: { id: appointmentId } });
    if (!appointment) throw new DomainError("Appointment not found", 404);
    if (appointment.status !== "CONFIRMED") throw new DomainError("Only CONFIRMED appointments can check in");
    const updated = await prisma.appointment.update({
      where: { id: appointmentId },
      data: { status: AppointmentStatus.CHECKED_IN, checkedInAt: new Date(), version: { increment: 1 } },
    });
    await prisma.appointmentStatusHistory.create({
      data: {
        appointmentId,
        fromStatus: "CONFIRMED",
        toStatus: "CHECKED_IN",
        actorUserId: staff.user.id,
        actorType: "USER",
      },
    });
    await prisma.queueEntry.updateMany({
      where: { appointmentId },
      data: { arrivedAt: new Date() },
    });
    return jsonOk({ id: updated.id, status: updated.status, checkedInAt: updated.checkedInAt });
  } catch (error) {
    return jsonError(error);
  }
}
