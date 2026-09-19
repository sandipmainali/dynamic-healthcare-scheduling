import { NextResponse } from "next/server";
import { prisma } from "@/src/server/db";
import { jsonError, jsonOk } from "@/src/server/http";
import { AvailabilityService } from "@/src/server/services/availability-service";
import type { VisitType } from "@/src/generated/prisma/client";

export const runtime = "nodejs";

export async function GET(request: Request, context: { params: Promise<{ doctorId: string }> }) {
  const url = new URL(request.url);
  const from = url.searchParams.get("from") ?? new Date().toISOString().slice(0, 10);
  const days = Math.min(60, Math.max(1, Number(url.searchParams.get("days") ?? "14")));
  const visitType = (url.searchParams.get("visitType") ?? "NEW") as VisitType;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from)) {
    return NextResponse.json({ error: "from must be YYYY-MM-DD", code: "INVALID_DATE" }, { status: 400 });
  }
  try {
    const { doctorId } = await context.params;
    const dates = await new AvailabilityService(prisma).listAvailableDates(doctorId, from, days, visitType);
    return jsonOk({ dates });
  } catch (error) {
    return jsonError(error);
  }
}
