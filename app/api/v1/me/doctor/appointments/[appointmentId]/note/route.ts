import { NextResponse } from "next/server";
import { requireDoctorContext } from "@/src/server/auth/require-user";
import { prisma } from "@/src/server/db";
import { jsonError, jsonOk } from "@/src/server/http";
import { ConsultationNoteService } from "@/src/server/services/consultation-note-service";
import { consultationNoteSchema } from "@/src/server/validation/admin-and-notes";

export const runtime = "nodejs";

export async function GET(_request: Request, context: { params: Promise<{ appointmentId: string }> }) {
  try {
    const doctor = await requireDoctorContext();
    const { appointmentId } = await context.params;
    const appointment = await new ConsultationNoteService(prisma).getForDoctor(appointmentId, doctor.doctorId);
    return jsonOk({ note: appointment.consultationNoteRecord });
  } catch (error) {
    return jsonError(error);
  }
}

export async function PUT(request: Request, context: { params: Promise<{ appointmentId: string }> }) {
  try {
    const doctor = await requireDoctorContext();
    const { appointmentId } = await context.params;
    const parsed = consultationNoteSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request", issues: parsed.error.flatten() }, { status: 400 });
    }
    const note = await new ConsultationNoteService(prisma).save({
      appointmentId,
      doctorId: doctor.doctorId,
      actorUserId: doctor.user.id,
      data: parsed.data,
    });
    return jsonOk({ note });
  } catch (error) {
    return jsonError(error);
  }
}
