import { prisma } from "@/src/server/db";
import { jsonError, jsonOk } from "@/src/server/http";
import { requirePatientContext } from "@/src/server/auth/require-patient";
import { WaitlistService } from "@/src/server/services/waitlist-service";
import { API_RATE_LIMITS, checkRequestRateLimit, rateLimitResponse } from "@/src/server/services/request-rate-limit";

export const runtime = "nodejs";

export async function DELETE(request: Request, context: { params: Promise<{ waitlistId: string }> }) {
  try {
    const rateLimit = await checkRequestRateLimit(prisma, request, API_RATE_LIMITS.waitlist);
    if (!rateLimit.allowed) return rateLimitResponse(rateLimit);

    const patient = await requirePatientContext();
    const { waitlistId } = await context.params;
    const entry = await new WaitlistService(prisma).cancel(waitlistId, patient.patientId);
    return jsonOk({ id: entry.id, status: entry.status });
  } catch (error) {
    return jsonError(error);
  }
}
