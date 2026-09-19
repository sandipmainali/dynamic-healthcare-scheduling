import { prisma } from "@/src/server/db";
import { jsonError, jsonOk } from "@/src/server/http";
import { requirePatientContext } from "@/src/server/auth/require-patient";
import { WaitlistService } from "@/src/server/services/waitlist-service";

export const runtime = "nodejs";

export async function DELETE(_request: Request, context: { params: Promise<{ waitlistId: string }> }) {
  try {
    const patient = await requirePatientContext();
    const { waitlistId } = await context.params;
    const entry = await new WaitlistService(prisma).cancel(waitlistId, patient.patientId);
    return jsonOk({ id: entry.id, status: entry.status });
  } catch (error) {
    return jsonError(error);
  }
}
