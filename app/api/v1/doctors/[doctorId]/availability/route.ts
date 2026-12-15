import { NextResponse } from "next/server";
import { prisma } from "@/src/server/db";
import { jsonError } from "@/src/server/http";
import { AvailabilityService } from "@/src/server/services/availability-service";
import { tryUserContext } from "@/src/server/auth/require-user";
import type { VisitType } from "@/src/generated/prisma/client";
import { dateOnlySchema, patientVisitTypeSchema, uuidSchema } from "@/src/server/validation/appointment";
import { API_RATE_LIMITS, checkRequestRateLimit, rateLimitResponse } from "@/src/server/services/request-rate-limit";

export const runtime = "nodejs";

export async function GET(request: Request, context: { params: Promise<{ doctorId: string }> }) {
  try {
    const rateLimit = await checkRequestRateLimit(prisma, request, API_RATE_LIMITS.doctorAvailability);
    if (!rateLimit.allowed) return rateLimitResponse(rateLimit);

    const url = new URL(request.url);
    const { doctorId } = await context.params;
    const parsedDoctorId = uuidSchema.safeParse(doctorId);
    if (!parsedDoctorId.success) {
      return NextResponse.json({ error: "doctorId is invalid", code: "INVALID_DOCTOR_ID" }, { status: 400 });
    }
    const parsedDate = dateOnlySchema.safeParse(url.searchParams.get("date"));
    if (!parsedDate.success) {
      return NextResponse.json({ error: "date must be a valid YYYY-MM-DD date", code: "INVALID_DATE" }, { status: 400 });
    }
    const date = parsedDate.data;
    const parsedVisitType = patientVisitTypeSchema.safeParse(url.searchParams.get("visitType") ?? "NEW");
    if (!parsedVisitType.success) {
      return NextResponse.json({ error: "visitType is invalid", code: "INVALID_VISIT_TYPE" }, { status: 400 });
    }
    const visitType: VisitType = parsedVisitType.data;
    const user = await tryUserContext();
    const patient = user?.user.patient
      ? await prisma.patient.findUnique({ where: { id: user.user.patient.id }, select: { dateOfBirth: true } })
      : null;
    const slots = await new AvailabilityService(prisma).listSlots(parsedDoctorId.data, date, visitType, {
      patientDateOfBirth: patient?.dateOfBirth,
    });
    return NextResponse.json({
      date,
      slots: slots.map((slot) => ({
        ...slot,
        startsAt: slot.startsAt.toISOString(),
        endsAt: slot.endsAt.toISOString(),
      })),
    });
  } catch (error) {
    return jsonError(error);
  }
}
