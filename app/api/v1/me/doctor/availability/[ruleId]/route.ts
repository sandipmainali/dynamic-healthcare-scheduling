import { NextResponse } from "next/server";
import { requireDoctorContext } from "@/src/server/auth/require-user";
import { prisma } from "@/src/server/db";
import { DomainError } from "@/src/server/errors";
import { jsonError, jsonOk, UUID_RE } from "@/src/server/http";
import { wallTimeToDate } from "@/src/server/lib/wall-time";
import { availabilityRuleSchema } from "@/src/server/validation/appointment";
import { WaitlistService } from "@/src/server/services/waitlist-service";

export const runtime = "nodejs";

export async function PUT(request: Request, context: { params: Promise<{ ruleId: string }> }) {
  try {
    const doctor = await requireDoctorContext();
    const { ruleId } = await context.params;
    if (!UUID_RE.test(ruleId)) throw new DomainError("Invalid availability rule id", 400, "INVALID_ID");

    const parsed = availabilityRuleSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request", issues: parsed.error.flatten() }, { status: 400 });
    }

    const existing = await prisma.availabilityRule.findFirst({
      where: { id: ruleId, doctorId: doctor.doctorId },
      select: { id: true },
    });
    if (!existing) throw new DomainError("Availability rule not found", 404, "NOT_FOUND");

    const rule = await prisma.availabilityRule.update({
      where: { id: ruleId },
      data: {
        dayOfWeek: parsed.data.dayOfWeek,
        startLocalTime: wallTimeToDate(parsed.data.startLocalTime),
        endLocalTime: wallTimeToDate(parsed.data.endLocalTime),
        effectiveFrom: new Date(parsed.data.effectiveFrom),
        effectiveTo: parsed.data.effectiveTo ? new Date(parsed.data.effectiveTo) : null,
        slotIntervalMinutes: parsed.data.slotIntervalMinutes,
      },
    });
    await new WaitlistService(prisma).notifyForAvailabilityRules(doctor.doctorId, [
      { dayOfWeek: rule.dayOfWeek, effectiveFrom: rule.effectiveFrom, effectiveTo: rule.effectiveTo },
    ]);
    return jsonOk({ rule });
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ ruleId: string }> }) {
  try {
    const doctor = await requireDoctorContext();
    const { ruleId } = await context.params;
    if (!UUID_RE.test(ruleId)) throw new DomainError("Invalid availability rule id", 400, "INVALID_ID");

    const deleted = await prisma.availabilityRule.deleteMany({
      where: { id: ruleId, doctorId: doctor.doctorId },
    });
    if (deleted.count === 0) throw new DomainError("Availability rule not found", 404, "NOT_FOUND");
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return jsonError(error);
  }
}
