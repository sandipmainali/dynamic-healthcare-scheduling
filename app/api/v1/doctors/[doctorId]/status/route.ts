import { NextResponse } from "next/server";
import { prisma } from "@/src/server/db";
import { jsonError, jsonOk } from "@/src/server/http";
import { requireDoctorContext, requireRole } from "@/src/server/auth/require-user";
import { doctorStatusSchema } from "@/src/server/validation/appointment";
import { DoctorStatusService } from "@/src/server/services/doctor-status-service";

export const runtime = "nodejs";

async function authorize(doctorId: string) {
  try {
    const doctor = await requireDoctorContext();
    if (doctor.doctorId === doctorId) return doctor.user.id;
  } catch {
    // Not the doctor in question: fall through to the staff check.
  }
  return (await requireRole(["ADMIN", "SUPERADMIN", "RECEPTIONIST"])).user.id;
}

/** Impact preview: how many patients a status window running until now + `durationMinutes` affects. */
export async function GET(request: Request, context: { params: Promise<{ doctorId: string }> }) {
  try {
    const { doctorId } = await context.params;
    await authorize(doctorId);
    const minutes = Math.min(1440, Math.max(5, Number(new URL(request.url).searchParams.get("durationMinutes")) || 60));
    return jsonOk(await new DoctorStatusService(prisma).previewImpact(doctorId, new Date(Date.now() + minutes * 60_000)));
  } catch (error) {
    return jsonError(error);
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ doctorId: string }> }) {
  try {
    const { doctorId } = await context.params;
    const actorUserId = await authorize(doctorId);
    const parsed = doctorStatusSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid request", issues: parsed.error.flatten() },
        { status: 400 },
      );
    }
    const until = parsed.data.until
      ? new Date(parsed.data.until)
      : parsed.data.durationMinutes
        ? new Date(Date.now() + parsed.data.durationMinutes * 60_000)
        : undefined;
    const result = await new DoctorStatusService(prisma).setStatus(
      doctorId,
      parsed.data.clinicalStatus,
      actorUserId,
      parsed.data.reason,
      until,
    );
    return jsonOk(result);
  } catch (error) {
    return jsonError(error);
  }
}
