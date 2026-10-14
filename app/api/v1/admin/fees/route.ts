import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/src/server/db";
import { requireRole } from "@/src/server/auth/require-user";
import { jsonError, jsonOk } from "@/src/server/http";

export const runtime = "nodejs";

const feeSchema = z.object({
  doctorId: z.string().uuid(),
  departmentId: z.string().uuid(),
  visitType: z.enum(["NEW", "FOLLOW_UP", "TELEHEALTH", "PROCEDURE", "ROUTINE_CHECKUP", "WALK_IN"]),
  amountMinor: z.number().int().positive().max(100000000),
  effectiveFrom: z.string().date(),
});

export async function POST(request: Request) {
  try {
    const ctx = await requireRole(["ADMIN", "SUPERADMIN"]);
    const parsed = feeSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Invalid fee", issues: parsed.error.flatten() }, { status: 400 });
    const effectiveFrom = new Date(`${parsed.data.effectiveFrom}T00:00:00.000Z`);
    const fee = await prisma.$transaction(async (tx) => {
      const sameDay = await tx.consultationFee.findUnique({
        where: {
          doctorId_departmentId_visitType_effectiveFrom: {
            doctorId: parsed.data.doctorId,
            departmentId: parsed.data.departmentId,
            visitType: parsed.data.visitType,
            effectiveFrom,
          },
        },
      });
      if (sameDay) {
        return tx.consultationFee.update({
          where: { id: sameDay.id },
          data: { amountMinor: parsed.data.amountMinor, currency: "NPR" },
        });
      }
      const previous = await tx.consultationFee.findFirst({
        where: {
          doctorId: parsed.data.doctorId,
          departmentId: parsed.data.departmentId,
          visitType: parsed.data.visitType,
          effectiveFrom: { lt: effectiveFrom },
          OR: [{ effectiveTo: null }, { effectiveTo: { gte: effectiveFrom } }],
        },
        orderBy: { effectiveFrom: "desc" },
      });
      if (previous) {
        await tx.consultationFee.update({
          where: { id: previous.id },
          data: { effectiveTo: new Date(effectiveFrom.getTime() - 24 * 60 * 60 * 1000) },
        });
      }
      const created = await tx.consultationFee.create({
        data: { ...parsed.data, amountMinor: parsed.data.amountMinor, currency: "NPR", effectiveFrom },
      });
      await tx.auditLog.create({
        data: {
          actorUserId: ctx.user.id,
          action: "consultation_fee.created",
          entityType: "consultation_fee",
          entityId: created.id,
          after: { doctorId: created.doctorId, departmentId: created.departmentId, visitType: created.visitType, amountMinor: created.amountMinor },
        },
      });
      return created;
    });
    return jsonOk({ fee });
  } catch (error) {
    return jsonError(error);
  }
}
