import { NextResponse } from "next/server";
import { requireRole } from "@/src/server/auth/require-user";
import { prisma } from "@/src/server/db";
import { DomainError } from "@/src/server/errors";
import { jsonError, jsonOk, UUID_RE } from "@/src/server/http";
import { BookingService } from "@/src/server/services/booking-service";
import { appointmentPrioritySchema } from "@/src/server/validation/appointment";

export const runtime = "nodejs";

export async function PATCH(request: Request, context: { params: Promise<{ appointmentId: string }> }) {
  try {
    const staff = await requireRole(["DOCTOR", "RECEPTIONIST"]);
    const { appointmentId } = await context.params;
    if (!UUID_RE.test(appointmentId)) throw new DomainError("Invalid appointment ID");

    const parsed = appointmentPrioritySchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request", issues: parsed.error.flatten() }, { status: 400 });
    }

    const canManageAllDoctors = staff.roleCodes.includes("RECEPTIONIST");
    const doctorId = canManageAllDoctors ? null : staff.user.doctor?.id;
    if (!canManageAllDoctors && !doctorId) throw new DomainError("Doctor profile is required", 403, "FORBIDDEN");
    const appointment = await prisma.appointment.findFirst({
      where: {
        id: appointmentId,
        status: { in: ["CONFIRMED", "CHECKED_IN", "IN_CONSULTATION"] },
        ...(doctorId ? { doctorId } : {}),
      },
      select: { id: true },
    });
    if (!appointment) throw new DomainError("Appointment not found", 404, "APPOINTMENT_NOT_FOUND");

    const updated = await new BookingService(prisma).setPriority(appointment.id, parsed.data.priority, staff.user.id);
    return jsonOk({ id: updated.id, priority: updated.priority });
  } catch (error) {
    return jsonError(error);
  }
}
