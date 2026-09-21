import { NextResponse } from "next/server";
import { prisma } from "@/src/server/db";
import { jsonError, jsonOk } from "@/src/server/http";
import { requireDoctorContext } from "@/src/server/auth/require-user";
import { DomainError } from "@/src/server/errors";
import { copyDaySchema } from "@/src/server/validation/availability";
import { WeeklyTemplateService } from "@/src/server/services/weekly-template-service";

export const runtime = "nodejs";

/** Copies one day's full template (hours, breaks, slot interval) onto other selected days. */
export async function POST(request: Request, context: { params: Promise<{ dayOfWeek: string }> }) {
  try {
    const doctor = await requireDoctorContext();
    const dayOfWeek = Number((await context.params).dayOfWeek);
    if (!Number.isInteger(dayOfWeek) || dayOfWeek < 0 || dayOfWeek > 6) {
      throw new DomainError("dayOfWeek must be between 0 and 6", 400, "INVALID_DAY");
    }
    const parsed = copyDaySchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Invalid request", issues: parsed.error.flatten() }, { status: 400 });
    const service = new WeeklyTemplateService(prisma);
    const days = await service.copyDay(doctor.doctorId, dayOfWeek, parsed.data.targetDays);
    return jsonOk({ days });
  } catch (error) {
    return jsonError(error);
  }
}
