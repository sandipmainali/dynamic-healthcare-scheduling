import { NextResponse } from "next/server";
import { prisma } from "@/src/server/db";
import { jsonError, jsonOk } from "@/src/server/http";
import { requireDoctorContext } from "@/src/server/auth/require-user";
import { DomainError } from "@/src/server/errors";
import { dayTemplateSchema, dayToggleSchema } from "@/src/server/validation/availability";
import { WeeklyTemplateService } from "@/src/server/services/weekly-template-service";

export const runtime = "nodejs";

function parseDayOfWeek(raw: string): number {
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 0 || value > 6) {
    throw new DomainError("dayOfWeek must be between 0 and 6", 400, "INVALID_DAY");
  }
  return value;
}

/** Saves a day's gross hours, slot interval, and break windows, replacing whatever was
 * previously stored for that day. Editing hours always leaves the day switched on. */
export async function PUT(request: Request, context: { params: Promise<{ dayOfWeek: string }> }) {
  try {
    const doctor = await requireDoctorContext();
    const dayOfWeek = parseDayOfWeek((await context.params).dayOfWeek);
    const parsed = dayTemplateSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Invalid request", issues: parsed.error.flatten() }, { status: 400 });
    const service = new WeeklyTemplateService(prisma);
    const day = await service.saveDay(doctor.doctorId, dayOfWeek, parsed.data);
    return jsonOk({ day });
  } catch (error) {
    return jsonError(error);
  }
}

/** Non-destructive on/off switch for a single day, independent of the hours editor. */
export async function PATCH(request: Request, context: { params: Promise<{ dayOfWeek: string }> }) {
  try {
    const doctor = await requireDoctorContext();
    const dayOfWeek = parseDayOfWeek((await context.params).dayOfWeek);
    const parsed = dayToggleSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Invalid request", issues: parsed.error.flatten() }, { status: 400 });
    const service = new WeeklyTemplateService(prisma);
    const day = await service.toggleDay(doctor.doctorId, dayOfWeek, parsed.data.active);
    return jsonOk({ day });
  } catch (error) {
    return jsonError(error);
  }
}
