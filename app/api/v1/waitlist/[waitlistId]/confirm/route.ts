import { prisma } from "@/src/server/db";
import { jsonError, jsonOk } from "@/src/server/http";
import { requirePatientContext } from "@/src/server/auth/require-patient";
import { WaitlistService } from "@/src/server/services/waitlist-service";

export const runtime = "nodejs";

export async function POST(_request: Request, context: { params: Promise<{ waitlistId: string }> }) {
  try {
    const patient = await requirePatientContext();
    const { waitlistId } = await context.params;
    const appointment = await new WaitlistService(prisma).confirm(waitlistId, patient.patientId, patient.user.id);
    return jsonOk({ appointmentId: appointment.id, status: appointment.status, startsAt: appointment.startsAt.toISOString() });
  } catch (error) {
    return jsonError(error);
  }
}
