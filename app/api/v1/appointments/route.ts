import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { ApiAuthError } from "@/src/server/errors";
import { requirePatientContext } from "@/src/server/auth/require-patient";
import { prisma } from "@/src/server/db";
import { jsonError, jsonOk, UUID_RE } from "@/src/server/http";
import { BookingService } from "@/src/server/services/booking-service";
import { MedicalDocumentService } from "@/src/server/services/medical-document-service";
import { listPatientAppointments } from "@/src/server/services/patient-appointment-list";
import { createAppointmentSchema } from "@/src/server/validation/appointment";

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
    const parsed = createAppointmentSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request", issues: parsed.error.flatten() }, { status: 400 });
    }
    const patient = await requirePatientContext();
    const requestId = request.headers.get("idempotency-key") ?? randomUUID();
    if (!UUID_RE.test(requestId)) {
      return NextResponse.json({ error: "Idempotency-Key must be a UUID" }, { status: 400 });
    }
    const { documentIds = [], ...bookingInput } = parsed.data;
    const documents = new MedicalDocumentService(prisma);
    await documents.assertAttachable(patient.patientId, documentIds);
    const appointment = await new BookingService(prisma).create({
      ...bookingInput,
      patientId: patient.patientId,
      requestId,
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
    if (error instanceof ApiAuthError) return jsonError(error);
    return jsonError(error);
  }
}
