import { NextResponse } from "next/server";
import { requireRole } from "@/src/server/auth/require-user";
import { prisma } from "@/src/server/db";
import { jsonError, jsonOk } from "@/src/server/http";
import { ReceptionService } from "@/src/server/services/reception-service";
import { walkInSchema } from "@/src/server/validation/appointment";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const staff = await requireRole(["RECEPTIONIST", "ADMIN", "SUPERADMIN"]);
    const parsed = walkInSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request", issues: parsed.error.flatten() }, { status: 400 });
    }
    const created = await new ReceptionService(prisma).createWalkIn({
      ...parsed.data,
      actorUserId: staff.user.id,
    });
    return jsonOk(
      {
        appointmentId: created.appointment.id,
        status: created.appointment.status,
        patientId: created.patient.id,
        reference: created.appointment.publicReference,
      },
      201,
    );
  } catch (error) {
    return jsonError(error);
  }
}
