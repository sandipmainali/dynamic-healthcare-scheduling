import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { ApiAuthError } from "@/src/server/errors";
import { requirePatientContext } from "@/src/server/auth/require-patient";
import { prisma } from "@/src/server/db";
import { jsonError, jsonOk, UUID_RE } from "@/src/server/http";
import { BookingService } from "@/src/server/services/booking-service";
import { createAppointmentSchema } from "@/src/server/validation/appointment";

export const runtime = "nodejs";

export async function GET() {
  try {
    const patient = await requirePatientContext();
    const appointments = await prisma.appointment.findMany({
      where: { patientId: patient.patientId },
      include: { doctor: { include: { user: true } }, department: true, payments: true },
      orderBy: { startsAt: "desc" },
      take: 50,
    });
    return jsonOk({
      appointments: appointments.map((row) => ({
        id: row.id,
        reference: row.publicReference,
        status: row.status,
        visitType: row.visitType,
        startsAt: row.startsAt.toISOString(),
        endsAt: row.endsAt.toISOString(),
        estimatedMinutes: row.estimatedMinutes,
        etaStartsAt: row.etaStartsAt?.toISOString() ?? null,
        delayMinutes: row.delayMinutes,
        consultationFeeMinor: row.consultationFeeMinor,
        feeCurrency: row.feeCurrency,
        doctorName: row.doctor.user.displayName,
        departmentName: row.department.name,
      })),
    });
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
    const appointment = await new BookingService(prisma).create({
      ...parsed.data,
      patientId: patient.patientId,
      requestId,
      actorUserId: patient.user.id,
    });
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
