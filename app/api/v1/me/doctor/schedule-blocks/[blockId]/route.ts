import { NextResponse } from "next/server";
import { requireDoctorContext } from "@/src/server/auth/require-user";
import { prisma } from "@/src/server/db";
import { DomainError } from "@/src/server/errors";
import { jsonError, UUID_RE } from "@/src/server/http";

export const runtime = "nodejs";

export async function DELETE(_request: Request, context: { params: Promise<{ blockId: string }> }) {
  try {
    const doctor = await requireDoctorContext();
    const { blockId } = await context.params;
    if (!UUID_RE.test(blockId)) throw new DomainError("Invalid schedule block id", 400, "INVALID_ID");
    const deleted = await prisma.scheduleBlock.deleteMany({ where: { id: blockId, doctorId: doctor.doctorId } });
    if (deleted.count === 0) throw new DomainError("Schedule block not found", 404, "NOT_FOUND");
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return jsonError(error);
  }
}
