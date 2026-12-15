import { DomainError } from "@/src/server/errors";
import { prisma } from "@/src/server/db";
import { jsonError, jsonOk } from "@/src/server/http";
import { RecommendationService } from "@/src/server/services/recommendation-service";
import { tryUserContext } from "@/src/server/auth/require-user";
import type { VisitType } from "@/src/generated/prisma/client";
import { dateOnlySchema, patientVisitTypeSchema, uuidSchema } from "@/src/server/validation/appointment";
import { API_RATE_LIMITS, checkRequestRateLimit, rateLimitResponse } from "@/src/server/services/request-rate-limit";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const rateLimit = await checkRequestRateLimit(prisma, request, API_RATE_LIMITS.recommendations);
    if (!rateLimit.allowed) return rateLimitResponse(rateLimit);

    const url = new URL(request.url);
    const parsedDate = dateOnlySchema.safeParse(url.searchParams.get("date"));
    if (!parsedDate.success) {
      throw new DomainError("date must be a valid YYYY-MM-DD date", 400, "INVALID_DATE");
    }
    const date = parsedDate.data;
    const departmentParam = url.searchParams.get("departmentId");
    const parsedDepartment = departmentParam === null ? undefined : uuidSchema.safeParse(departmentParam);
    if (parsedDepartment && !parsedDepartment.success) {
      throw new DomainError("departmentId is invalid", 400, "INVALID_DEPARTMENT_ID");
    }
    const departmentId = parsedDepartment?.data;
    const parsedVisitType = patientVisitTypeSchema.safeParse(url.searchParams.get("visitType") ?? "NEW");
    if (!parsedVisitType.success) throw new DomainError("visitType is invalid", 400, "INVALID_VISIT_TYPE");
    const visitType: VisitType = parsedVisitType.data;
    const user = await tryUserContext();
    const patient = user?.user.patient
      ? await prisma.patient.findUnique({ where: { id: user.user.patient.id }, select: { dateOfBirth: true } })
      : null;
    const rows = await new RecommendationService(prisma).recommend({
      departmentId,
      date,
      visitType,
      patientDateOfBirth: patient?.dateOfBirth,
    });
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
