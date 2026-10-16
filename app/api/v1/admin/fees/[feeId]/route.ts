import { prisma } from "@/src/server/db";
import { requireRole } from "@/src/server/auth/require-user";
import { DomainError } from "@/src/server/errors";
import { jsonError, jsonOk } from "@/src/server/http";

export const runtime = "nodejs";

export async function DELETE(_request: Request, context: { params: Promise<{ feeId: string }> }) {
  try {
    const actor = await requireRole(["ADMIN", "SUPERADMIN"]);
    const { feeId } = await context.params;

    await prisma.$transaction(async (tx) => {
      const fee = await tx.consultationFee.findUnique({ where: { id: feeId } });
      if (!fee) throw new DomainError("Consultation fee was not found", 404, "FEE_NOT_FOUND");
      if (fee.scope !== "DOCTOR") {
        throw new DomainError("Global defaults cannot be removed here; configure a replacement default instead", 400, "GLOBAL_FEE_CANNOT_BE_REMOVED");
      }

      await tx.consultationFee.delete({ where: { id: fee.id } });
      await tx.auditLog.create({
        data: {
          actorUserId: actor.user.id,
          action: "consultation_fee.override_removed",
          entityType: "consultation_fee",
          entityId: fee.id,
          before: {
            scope: fee.scope,
            doctorId: fee.doctorId,
            departmentId: fee.departmentId,
            visitType: fee.visitType,
            amountMinor: fee.amountMinor,
            currency: fee.currency,
            effectiveFrom: fee.effectiveFrom.toISOString(),
            effectiveTo: fee.effectiveTo?.toISOString() ?? null,
            reasonCode: fee.reasonCode,
            reasonNote: fee.reasonNote,
          },
          after: { fallback: "GLOBAL_DEFAULT" },
        },
      });
    });

    return jsonOk({ feeId, removed: true, fallback: "GLOBAL_DEFAULT" });
  } catch (error) {
    return jsonError(error);
  }
}
