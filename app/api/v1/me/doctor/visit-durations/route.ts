import { NextResponse } from "next/server";
import { prisma } from "@/src/server/db";
import { jsonError, jsonOk } from "@/src/server/http";
import { requireDoctorContext } from "@/src/server/auth/require-user";
import { visitTypeDurationSchema } from "@/src/server/validation/appointment";
import { DEFAULT_VISIT_DURATIONS } from "@/src/server/services/duration-estimator";

export const runtime = "nodejs";

const ALL_VISIT_TYPES = ["NEW", "FOLLOW_UP", "TELEHEALTH", "PROCEDURE", "ROUTINE_CHECKUP", "WALK_IN"] as const;

/**
 * Reserved-slot durations per visit type for the signed-in doctor. Any visit type without an
 * explicit override reports the clinic-wide default so the UI always shows a complete, editable
 * table rather than a partially-configured one.
 */
export async function GET() {
  try {
    const doctor = await requireDoctorContext();
    const configured = await prisma.visitTypeDuration.findMany({ where: { doctorId: doctor.doctorId } });
    const byType = new Map(configured.map((row) => [row.visitType, row]));
    const durations = ALL_VISIT_TYPES.map((visitType) => {
      const existing = byType.get(visitType);
      const fallback = DEFAULT_VISIT_DURATIONS[visitType];
      return {
        visitType,
        minMinutes: existing?.minMinutes ?? fallback.minMinutes,
        maxMinutes: existing?.maxMinutes ?? fallback.maxMinutes,
        defaultMinutes: existing?.defaultMinutes ?? fallback.defaultMinutes,
        isCustom: Boolean(existing),
      };
    });
    return jsonOk({ durations });
  } catch (error) {
    return jsonError(error);
  }
}

export async function PUT(request: Request) {
  try {
    const doctor = await requireDoctorContext();
    const parsed = visitTypeDurationSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request", issues: parsed.error.flatten() }, { status: 400 });
    }
    const row = await prisma.visitTypeDuration.upsert({
      where: { doctorId_visitType: { doctorId: doctor.doctorId, visitType: parsed.data.visitType } },
      create: {
        doctorId: doctor.doctorId,
        visitType: parsed.data.visitType,
        minMinutes: parsed.data.minMinutes,
        maxMinutes: parsed.data.maxMinutes,
        defaultMinutes: parsed.data.defaultMinutes,
      },
      update: {
        minMinutes: parsed.data.minMinutes,
        maxMinutes: parsed.data.maxMinutes,
        defaultMinutes: parsed.data.defaultMinutes,
      },
    });
    return jsonOk({ duration: row });
  } catch (error) {
    return jsonError(error);
  }
}
