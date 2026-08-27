import { NextResponse } from "next/server";
import { prisma } from "@/src/server/db";
import { jsonError } from "@/src/server/http";
import { AvailabilityNotFoundError } from "@/src/server/errors";
import { AvailabilityService } from "@/src/server/services/availability-service";
import type { VisitType } from "@/src/generated/prisma/client";

export const runtime = "nodejs";

export async function GET(request: Request, context: { params: Promise<{ doctorId: string }> }) {
  const url = new URL(request.url);
  const date = url.searchParams.get("date");
  const visitType = (url.searchParams.get("visitType") ?? "NEW") as VisitType;
  if (!date) return NextResponse.json({ error: "date is required as YYYY-MM-DD", code: "INVALID_DATE" }, { status: 400 });
  try {
    const { doctorId } = await context.params;
    const slots = await new AvailabilityService(prisma).listSlots(doctorId, date, visitType);
    return NextResponse.json({
      date,
      slots: slots.map((slot) => ({
        ...slot,
        startsAt: slot.startsAt.toISOString(),
        endsAt: slot.endsAt.toISOString(),
      })),
    });
  } catch (error) {
    if (error instanceof AvailabilityNotFoundError) return jsonError(error);
    return jsonError(error);
  }
}
