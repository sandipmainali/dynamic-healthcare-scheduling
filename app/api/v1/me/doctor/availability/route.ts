import { NextResponse } from "next/server";
import { prisma } from "@/src/server/db";
import { jsonError, jsonOk } from "@/src/server/http";
import { requireDoctorContext } from "@/src/server/auth/require-user";
import { availabilityRuleSchema } from "@/src/server/validation/appointment";

export const runtime = "nodejs";

export async function GET() {
  try {
    const doctor = await requireDoctorContext();
    const rules = await prisma.availabilityRule.findMany({
      where: { doctorId: doctor.doctorId },
      orderBy: [{ dayOfWeek: "asc" }, { startLocalTime: "asc" }],
    });
    return jsonOk({ rules });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  try {
    const doctor = await requireDoctorContext();
    const parsed = availabilityRuleSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Invalid request", issues: parsed.error.flatten() }, { status: 400 });
    const [startH, startM] = parsed.data.startLocalTime.split(":").map(Number);
    const [endH, endM] = parsed.data.endLocalTime.split(":").map(Number);
    const startLocalTime = new Date(Date.UTC(1970, 0, 1, startH, startM, 0));
    const endLocalTime = new Date(Date.UTC(1970, 0, 1, endH, endM, 0));
    const rule = await prisma.availabilityRule.create({
      data: {
        doctorId: doctor.doctorId,
        dayOfWeek: parsed.data.dayOfWeek,
        startLocalTime,
        endLocalTime,
        effectiveFrom: new Date(parsed.data.effectiveFrom),
        effectiveTo: parsed.data.effectiveTo ? new Date(parsed.data.effectiveTo) : null,
        slotIntervalMinutes: parsed.data.slotIntervalMinutes,
      },
    });
    return jsonOk({ id: rule.id }, 201);
  } catch (error) {
    return jsonError(error);
  }
}
