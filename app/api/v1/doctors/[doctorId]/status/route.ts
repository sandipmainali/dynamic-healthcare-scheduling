import { NextResponse } from "next/server";
import { prisma } from "@/src/server/db";
import { jsonError, jsonOk } from "@/src/server/http";
import { requireDoctorContext, requireRole } from "@/src/server/auth/require-user";
import { doctorStatusSchema } from "@/src/server/validation/appointment";
import { DoctorStatusService } from "@/src/server/services/doctor-status-service";

export const runtime = "nodejs";

export async function PATCH(request: Request, context: { params: Promise<{ doctorId: string }> }) {
  try {
    const { doctorId } = await context.params;
    let actorUserId: string;
    try {
      const doctor = await requireDoctorContext();
      if (doctor.doctorId !== doctorId) {
        const staff = await requireRole(["ADMIN", "SUPERADMIN", "RECEPTIONIST"]);
        actorUserId = staff.user.id;
      } else {
        actorUserId = doctor.user.id;
      }
    } catch {
      const staff = await requireRole(["ADMIN", "SUPERADMIN", "RECEPTIONIST"]);
      actorUserId = staff.user.id;
    }
    const parsed = doctorStatusSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request", issues: parsed.error.flatten() }, { status: 400 });
    }
    const result = await new DoctorStatusService(prisma).setStatus(
      doctorId,
      parsed.data.clinicalStatus,
      actorUserId,
      parsed.data.reason,
    );
    return jsonOk(result);
  } catch (error) {
    return jsonError(error);
  }
}
