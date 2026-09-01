import { NextResponse } from "next/server";
import { requireRole } from "@/src/server/auth/require-user";
import { prisma } from "@/src/server/db";
import { jsonError, jsonOk } from "@/src/server/http";
import { ReceptionService } from "@/src/server/services/reception-service";
import { cashConfirmSchema } from "@/src/server/validation/appointment";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const staff = await requireRole(["RECEPTIONIST", "ADMIN", "SUPERADMIN"]);
    const parsed = cashConfirmSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request", issues: parsed.error.flatten() }, { status: 400 });
    }
    const result = await new ReceptionService(prisma).confirmCash(parsed.data.appointmentId, staff.user.id);
    return jsonOk(result);
  } catch (error) {
    return jsonError(error);
  }
}
