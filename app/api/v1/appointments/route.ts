import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { DomainError } from "@/src/server/errors";
import { requirePatientContext } from "@/src/server/auth/require-patient";
import { prisma } from "@/src/server/db";
import { jsonError, jsonOk, UUID_RE } from "@/src/server/http";
import { BookingService, bookingRequestHash } from "@/src/server/services/booking-service";
import { MedicalDocumentService } from "@/src/server/services/medical-document-service";
import { PaymentService } from "@/src/server/services/payment-service";
import { listPatientAppointments } from "@/src/server/services/patient-appointment-list";
import { createAppointmentSchema } from "@/src/server/validation/appointment";
import { isPatientProfileComplete } from "@/src/server/lib/patient-profile";
import { API_RATE_LIMITS, checkRequestRateLimit, rateLimitResponse } from "@/src/server/services/request-rate-limit";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const patient = await requirePatientContext();
    const params = new URL(request.url).searchParams;
    const scope = params.get("scope") === "history" ? "history" : "upcoming";
    const cursor = params.get("cursor");
    if (cursor && !UUID_RE.test(cursor)) return NextResponse.json({ error: "Invalid cursor" }, { status: 400 });
    const limit = Number(params.get("limit")) || undefined;
    return jsonOk(await listPatientAppointments(prisma, { patientId: patient.patientId, scope, cursor, limit }));
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  try {
    const rateLimit = await checkRequestRateLimit(prisma, request, API_RATE_LIMITS.appointmentBooking);
    if (!rateLimit.allowed) return rateLimitResponse(rateLimit);

    const parsed = createAppointmentSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request", issues: parsed.error.flatten() }, { status: 400 });
    }
    const patient = await requirePatientContext();
    if (!isPatientProfileComplete(patient.user.patient)) {
      throw new DomainError("Complete your name, date of birth, and phone number before booking.", 409, "PATIENT_PROFILE_INCOMPLETE");
    }
    const requestId = request.headers.get("idempotency-key") ?? randomUUID();
    if (!UUID_RE.test(requestId)) {
      return NextResponse.json({ error: "Idempotency-Key must be a UUID" }, { status: 400 });
    }
    const { documentIds = [], ...bookingInput } = parsed.data;
    const requestHash = bookingRequestHash(
      { ...bookingInput, patientId: patient.patientId, requestId },
      documentIds,
    );
    const documents = new MedicalDocumentService(prisma);
    const replay = await prisma.appointment.findFirst({
      where: { requestId, patientId: patient.patientId },
      select: { id: true },
    });
    await documents.assertAttachable(patient.patientId, documentIds, replay?.id);
    const booking = new BookingService(prisma);
    await new PaymentService(prisma, booking).expireStaleStripeCheckouts();
    const appointment = await booking.create({
      ...bookingInput,
      patientId: patient.patientId,
      requestId,
      requestHash,
      actorUserId: patient.user.id,
    });
    await documents.attach(appointment.id, patient.patientId, documentIds);
    return NextResponse.json(
      {
        id: appointment.id,
        reference: appointment.publicReference,
        status: appointment.status,
        startsAt: appointment.startsAt.toISOString(),
        endsAt: appointment.endsAt.toISOString(),
        estimatedMinutes: appointment.estimatedMinutes,
        holdExpiresAt: appointment.holdExpiresAt?.toISOString() ?? null,
        consultationFeeMinor: appointment.consultationFeeMinor,
        feeCurrency: appointment.feeCurrency,
      },
      { status: 201 },
    );
  } catch (error) {
    return jsonError(error);
  }
}
