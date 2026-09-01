import { NextResponse } from "next/server";
import { requireDoctorContext } from "@/src/server/auth/require-user";
import { prisma } from "@/src/server/db";
import { DomainError } from "@/src/server/errors";
import { jsonError, jsonOk } from "@/src/server/http";
import { ReceptionService } from "@/src/server/services/reception-service";
import { consultSchema } from "@/src/server/validation/appointment";

export const runtime = "nodejs";

export async function PATCH(request: Request, context: { params: Promise<{ appointmentId: string }> }) {
  try {
    const doctor = await requireDoctorContext();
    const { appointmentId } = await context.params;
    const parsed = consultSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request", issues: parsed.error.flatten() }, { status: 400 });
    }
    const appointment = await prisma.appointment.findUnique({ where: { id: appointmentId } });
    if (!appointment || appointment.doctorId !== doctor.doctorId) {
      throw new DomainError("Appointment not found", 404);
    }
    const service = new ReceptionService(prisma);
    const updated =
      parsed.data.action === "COMPLETE"
        ? await service.completeConsultation(appointmentId, doctor.user.id, parsed.data.note)
        : await service.startConsultation(appointmentId, doctor.user.id, parsed.data.note);
    return jsonOk({
      id: updated.id,
      status: updated.status,
      consultationNote: updated.consultationNote,
    });
  } catch (error) {
    return jsonError(error);
  }
}
