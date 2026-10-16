import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/src/server/db";
import { requireRole } from "@/src/server/auth/require-user";
import { jsonError, jsonOk } from "@/src/server/http";
import { DomainError } from "@/src/server/errors";

export const runtime = "nodejs";

const feeSchema = z.object({
  scope: z.enum(["GLOBAL", "DOCTOR"]),
  doctorId: z.string().uuid().optional(),
  departmentId: z.string().uuid().optional(),
  visitType: z.enum(["NEW", "FOLLOW_UP", "TELEHEALTH", "PROCEDURE", "ROUTINE_CHECKUP", "WALK_IN"]),
  amountMinor: z.number().int().positive().max(100000000),
  effectiveFrom: z.string().date(),
  reasonCode: z.string().trim().min(1).max(60),
  reasonNote: z.string().trim().max(500).optional(),
}).superRefine((value, context) => {
  const isDoctor = value.scope === "DOCTOR";
  if (isDoctor && (!value.doctorId || !value.departmentId)) {
    context.addIssue({ code: "custom", message: "Doctor and department are required for an override", path: ["doctorId"] });
  }
  if (!isDoctor && (value.doctorId || value.departmentId)) {
    context.addIssue({ code: "custom", message: "Global fees cannot have a doctor or department", path: ["scope"] });
  }
  const today = new Date().toISOString().slice(0, 10);
  if (value.effectiveFrom < today) {
    context.addIssue({ code: "custom", message: "Fee changes cannot take effect in the past", path: ["effectiveFrom"] });
  }
});

export async function POST(request: Request) {
  try {
    const ctx = await requireRole(["ADMIN", "SUPERADMIN"]);
    const parsed = feeSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Invalid fee", issues: parsed.error.flatten() }, { status: 400 });

    const data = parsed.data;
    const effectiveFrom = new Date(`${data.effectiveFrom}T00:00:00.000Z`);
    const fee = await prisma.$transaction(async (tx) => {
      if (data.scope === "DOCTOR") {
        const doctorDepartment = await tx.doctorDepartment.findUnique({
          where: { doctorId_departmentId: { doctorId: data.doctorId!, departmentId: data.departmentId! } },
          select: { doctorId: true },
        });
        if (!doctorDepartment) throw new DomainError("Doctor is not assigned to the selected department", 400, "DOCTOR_DEPARTMENT_MISMATCH");
      }

      const where = data.scope === "GLOBAL"
        ? { scope: "GLOBAL" as const, visitType: data.visitType, effectiveFrom }
        : { scope: "DOCTOR" as const, doctorId: data.doctorId!, departmentId: data.departmentId!, visitType: data.visitType, effectiveFrom };
      const sameDay = await tx.consultationFee.findFirst({ where });
      const before = sameDay ? { ...sameDay } : null;
      const saved = sameDay
        ? await tx.consultationFee.update({
            where: { id: sameDay.id },
            data: { amountMinor: data.amountMinor, currency: "NPR", reasonCode: data.reasonCode, reasonNote: data.reasonNote },
          })
        : await tx.consultationFee.create({
            data: {
              scope: data.scope,
              doctorId: data.scope === "DOCTOR" ? data.doctorId : null,
              departmentId: data.scope === "DOCTOR" ? data.departmentId : null,
              visitType: data.visitType,
              amountMinor: data.amountMinor,
              currency: "NPR",
              effectiveFrom,
              reasonCode: data.reasonCode,
              reasonNote: data.reasonNote,
            },
          });

      const previous = await tx.consultationFee.findFirst({
        where: {
          scope: data.scope,
          doctorId: data.scope === "DOCTOR" ? data.doctorId : null,
          departmentId: data.scope === "DOCTOR" ? data.departmentId : null,
          visitType: data.visitType,
          effectiveFrom: { lt: effectiveFrom },
          OR: [{ effectiveTo: null }, { effectiveTo: { gte: effectiveFrom } }],
          id: { not: saved.id },
        },
        orderBy: { effectiveFrom: "desc" },
      });
      if (previous) {
        await tx.consultationFee.update({
          where: { id: previous.id },
          data: { effectiveTo: new Date(effectiveFrom.getTime() - 24 * 60 * 60 * 1000) },
        });
      }

      await tx.auditLog.create({
        data: {
          actorUserId: ctx.user.id,
          action: sameDay ? "consultation_fee.updated" : "consultation_fee.created",
          entityType: "consultation_fee",
          entityId: saved.id,
          before: before
            ? { scope: before.scope, doctorId: before.doctorId, departmentId: before.departmentId, visitType: before.visitType, amountMinor: before.amountMinor, reasonCode: before.reasonCode }
            : undefined,
          after: { scope: saved.scope, doctorId: saved.doctorId, departmentId: saved.departmentId, visitType: saved.visitType, amountMinor: saved.amountMinor, reasonCode: saved.reasonCode },
        },
      });
      return saved;
    });
    return jsonOk({ fee });
  } catch (error) {
    return jsonError(error);
  }
}
