import { NextResponse } from "next/server";
import { requireDoctorContext } from "@/src/server/auth/require-user";
import { prisma } from "@/src/server/db";
import { DomainError } from "@/src/server/errors";
import { jsonError, UUID_RE } from "@/src/server/http";
import { WaitlistService } from "@/src/server/services/waitlist-service";

export const runtime = "nodejs";

export async function DELETE(_request: Request, context: { params: Promise<{ blockId: string }> }) {
  try {
    const doctor = await requireDoctorContext();
    const { blockId } = await context.params;
    if (!UUID_RE.test(blockId)) throw new DomainError("Invalid schedule block id", 400, "INVALID_ID");
    const block = await prisma.$transaction(async (tx) => {
      const existing = await tx.scheduleBlock.findFirst({
        where: { id: blockId, doctorId: doctor.doctorId },
        select: { startsAt: true, endsAt: true },
      });
      if (!existing) throw new DomainError("Schedule block not found", 404, "NOT_FOUND");
      const deleted = await tx.scheduleBlock.deleteMany({ where: { id: blockId, doctorId: doctor.doctorId } });
      if (deleted.count !== 1) throw new DomainError("Schedule block not found", 404, "NOT_FOUND");
      return existing;
    });
    await new WaitlistService(prisma).notifyForOpenPeriod(doctor.doctorId, block.startsAt, block.endsAt);
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return jsonError(error);
  }
}
