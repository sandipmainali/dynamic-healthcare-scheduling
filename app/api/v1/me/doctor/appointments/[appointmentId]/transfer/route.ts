import { NextResponse } from "next/server";
import { prisma } from "@/src/server/db";
import { jsonError, jsonOk, UUID_RE } from "@/src/server/http";
import { requireDoctorContext } from "@/src/server/auth/require-user";
import { DomainError } from "@/src/server/errors";
import { doctorTransferRequestSchema } from "@/src/server/validation/appointment";
import { DoctorStatusService } from "@/src/server/services/doctor-status-service";

export const runtime = "nodejs";

export async function POST(request: Request, context: { params: Promise<{ appointmentId: string }> }) {
  try {
    const doctor = await requireDoctorContext();
    const { appointmentId } = await context.params;
    if (!UUID_RE.test(appointmentId)) throw new DomainError("Invalid appointment id", 400, "INVALID_ID");

    const parsed = doctorTransferRequestSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request", issues: parsed.error.flatten() }, { status: 400 });
    }

    const offer = await new DoctorStatusService(prisma).requestManualTransfer({
      appointmentId,
      fromDoctorId: doctor.doctorId,
      targetDepartmentId: parsed.data.targetDepartmentId,
      targetDoctorId: parsed.data.targetDoctorId,
      reason: parsed.data.reason,
      actorUserId: doctor.user.id,
    });

    return jsonOk({
      offer: {
        id: offer.id,
        toDoctorId: offer.toDoctorId,
        departmentId: offer.departmentId,
        proposedStartsAt: offer.proposedStartsAt.toISOString(),
        proposedEndsAt: offer.proposedEndsAt.toISOString(),
        expiresAt: offer.expiresAt.toISOString(),
      },
    });
  } catch (error) {
    return jsonError(error);
  }
}
