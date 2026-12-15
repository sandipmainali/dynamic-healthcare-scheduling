import { NextResponse } from "next/server";
import { prisma } from "@/src/server/db";
import { jsonError, jsonOk, requireUuidHeader } from "@/src/server/http";
import { requirePatientContext } from "@/src/server/auth/require-patient";
import { checkoutSchema } from "@/src/server/validation/appointment";
import { PaymentService } from "@/src/server/services/payment-service";
import { DomainError } from "@/src/server/errors";
import { API_RATE_LIMITS, checkRequestRateLimit, rateLimitResponse } from "@/src/server/services/request-rate-limit";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const rateLimit = await checkRequestRateLimit(prisma, request, API_RATE_LIMITS.paymentCheckout);
    if (!rateLimit.allowed) return rateLimitResponse(rateLimit);

    const parsed = checkoutSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Invalid request", issues: parsed.error.flatten() }, { status: 400 });
    const patient = await requirePatientContext();
    const appointment = await prisma.appointment.findUnique({ where: { id: parsed.data.appointmentId } });
    if (!appointment || appointment.patientId !== patient.patientId) throw new DomainError("Appointment not found", 404);
    const idempotencyKey = requireUuidHeader(request, "idempotency-key");
    const result = await new PaymentService(prisma).createCheckout(
      appointment.id,
      patient.user.id,
      parsed.data.provider,
      idempotencyKey,
    );
    return jsonOk(result);
  } catch (error) {
    return jsonError(error);
  }
}
