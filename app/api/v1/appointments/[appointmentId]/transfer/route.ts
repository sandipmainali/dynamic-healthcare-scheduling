import { NextResponse } from "next/server";
import { prisma } from "@/src/server/db";
import { jsonError, jsonOk } from "@/src/server/http";
import { requirePatientContext } from "@/src/server/auth/require-patient";
import { transferDecisionSchema } from "@/src/server/validation/appointment";
import { DoctorStatusService } from "@/src/server/services/doctor-status-service";
import { DomainError } from "@/src/server/errors";

export const runtime = "nodejs";

export async function POST(request: Request, context: { params: Promise<{ appointmentId: string }> }) {
  try {
    const parsed = transferDecisionSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Invalid request", issues: parsed.error.flatten() }, { status: 400 });
    const patient = await requirePatientContext();
    const { appointmentId } = await context.params;
    const appointment = await prisma.appointment.findUnique({ where: { id: appointmentId } });
    if (!appointment || appointment.patientId !== patient.patientId) throw new DomainError("Appointment not found", 404);
    const result = await new DoctorStatusService(prisma).decideTransfer({
      appointmentId,
      offerId: parsed.data.offerId,
      patientId: patient.patientId,
      decision: parsed.data.decision,
      rescheduleStartsAt: parsed.data.rescheduleStartsAt,
      actorUserId: patient.user.id,
    });
    return jsonOk({ id: result.id, status: result.status, doctorId: result.doctorId, startsAt: result.startsAt });
  } catch (error) {
    return jsonError(error);
  }
}
