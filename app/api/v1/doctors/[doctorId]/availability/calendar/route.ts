import { NextResponse } from "next/server";
import { prisma } from "@/src/server/db";
import { jsonError, jsonOk } from "@/src/server/http";
import { AvailabilityService } from "@/src/server/services/availability-service";
import { tryUserContext } from "@/src/server/auth/require-user";
import type { VisitType } from "@/src/generated/prisma/client";
import { patientVisitTypeSchema } from "@/src/server/validation/appointment";
import { API_RATE_LIMITS, checkRequestRateLimit, rateLimitResponse } from "@/src/server/services/request-rate-limit";

export const runtime = "nodejs";

export async function GET(request: Request, context: { params: Promise<{ doctorId: string }> }) {
  try {
    const rateLimit = await checkRequestRateLimit(prisma, request, API_RATE_LIMITS.doctorAvailabilityCalendar);
    if (!rateLimit.allowed) return rateLimitResponse(rateLimit);

    const url = new URL(request.url);
    const from = url.searchParams.get("from") ?? new Date().toISOString().slice(0, 10);
    const days = Math.min(60, Math.max(1, Number(url.searchParams.get("days") ?? "14")));
    const parsedVisitType = patientVisitTypeSchema.safeParse(url.searchParams.get("visitType") ?? "NEW");
    if (!parsedVisitType.success) {
      return NextResponse.json({ error: "visitType is invalid", code: "INVALID_VISIT_TYPE" }, { status: 400 });
    }
    const visitType: VisitType = parsedVisitType.data;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(from)) {
      return NextResponse.json({ error: "from must be YYYY-MM-DD", code: "INVALID_DATE" }, { status: 400 });
    }
    const { doctorId } = await context.params;
    const user = await tryUserContext();
    const patient = user?.user.patient
      ? await prisma.patient.findUnique({ where: { id: user.user.patient.id }, select: { dateOfBirth: true } })
      : null;
    const dates = await new AvailabilityService(prisma).listAvailableDates(doctorId, from, days, visitType, {
      patientDateOfBirth: patient?.dateOfBirth,
    });
    return jsonOk({ dates });
  } catch (error) {
    return jsonError(error);
  }
}
