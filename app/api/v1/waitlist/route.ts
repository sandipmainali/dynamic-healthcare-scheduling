import { NextResponse } from "next/server";
import { prisma } from "@/src/server/db";
import { jsonError, jsonOk } from "@/src/server/http";
import { requirePatientContext } from "@/src/server/auth/require-patient";
import { WaitlistService } from "@/src/server/services/waitlist-service";
import { joinWaitlistSchema } from "@/src/server/validation/appointment";
import { API_RATE_LIMITS, checkRequestRateLimit, rateLimitResponse } from "@/src/server/services/request-rate-limit";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const rateLimit = await checkRequestRateLimit(prisma, request, API_RATE_LIMITS.waitlist);
    if (!rateLimit.allowed) return rateLimitResponse(rateLimit);

    const patient = await requirePatientContext();
    const entries = await new WaitlistService(prisma).listMine(patient.patientId);
    return jsonOk({
      entries: entries.map((entry) => ({
        id: entry.id,
        status: entry.status,
        visitType: entry.visitType,
        priority: entry.priority,
        preferredDate: entry.preferredDate.toISOString().slice(0, 10),
        offeredStartsAt: entry.offeredStartsAt?.toISOString() ?? null,
        notifyExpiresAt: entry.notifyExpiresAt?.toISOString() ?? null,
        notifyAfter: entry.notifyAfter?.toISOString() ?? null,
        currentAppointmentId: entry.currentAppointmentId,
        currentStartsAt: entry.currentAppointment?.startsAt.toISOString() ?? null,
        doctorName: entry.doctor.user.displayName,
        departmentName: entry.department.name,
        createdAt: entry.createdAt.toISOString(),
      })),
    });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  try {
    const rateLimit = await checkRequestRateLimit(prisma, request, API_RATE_LIMITS.waitlist);
    if (!rateLimit.allowed) return rateLimitResponse(rateLimit);

    const patient = await requirePatientContext();
    const parsed = joinWaitlistSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request", issues: parsed.error.flatten() }, { status: 400 });
    }
    const entry = await new WaitlistService(prisma).join({
      patientId: patient.patientId,
      doctorId: parsed.data.doctorId,
      departmentId: parsed.data.departmentId,
      visitType: parsed.data.visitType,
      preferredDate: parsed.data.preferredDate,
      reason: parsed.data.reason,
      currentAppointmentId: parsed.data.currentAppointmentId,
    });
    return jsonOk({ id: entry.id, status: entry.status }, 201);
  } catch (error) {
    return jsonError(error);
  }
}
