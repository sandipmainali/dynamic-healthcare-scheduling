import { NextResponse } from "next/server";
import { prisma } from "@/src/server/db";
import { jsonError, jsonOk } from "@/src/server/http";
import { requirePatientContext } from "@/src/server/auth/require-patient";
import { attendanceSchema } from "@/src/server/validation/appointment";
import { BookingService } from "@/src/server/services/booking-service";
import { DomainError } from "@/src/server/errors";

export const runtime = "nodejs";

export async function POST(request: Request, context: { params: Promise<{ appointmentId: string }> }) {
  try {
    const parsed = attendanceSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Invalid request", issues: parsed.error.flatten() }, { status: 400 });
    const patient = await requirePatientContext();
    const { appointmentId } = await context.params;
    const appointment = await prisma.appointment.findUnique({ where: { id: appointmentId } });
    if (!appointment || appointment.patientId !== patient.patientId) throw new DomainError("Appointment not found", 404);
    const updated = await new BookingService(prisma).confirmAttendance(appointmentId, parsed.data.attending, patient.user.id);
    return jsonOk({ id: updated.id, status: updated.status, attendanceConfirmedAt: updated.attendanceConfirmedAt });
  } catch (error) {
    return jsonError(error);
  }
}
