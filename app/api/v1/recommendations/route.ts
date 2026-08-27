import { DomainError } from "@/src/server/errors";
import { prisma } from "@/src/server/db";
import { jsonError, jsonOk } from "@/src/server/http";
import { RecommendationService } from "@/src/server/services/recommendation-service";
import type { VisitType } from "@/src/generated/prisma/client";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const date = url.searchParams.get("date");
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      throw new DomainError("date is required as YYYY-MM-DD");
    }
    const departmentId = url.searchParams.get("departmentId") ?? undefined;
    const visitType = (url.searchParams.get("visitType") ?? "NEW") as VisitType;
    const rows = await new RecommendationService(prisma).recommend({ departmentId, date, visitType });
    return jsonOk({
      date,
      recommendations: rows.map((row) => ({
        ...row,
        startsAt: row.startsAt.toISOString(),
        endsAt: row.endsAt.toISOString(),
      })),
    });
  } catch (error) {
    return jsonError(error);
  }
}
