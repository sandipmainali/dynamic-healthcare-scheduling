import { NextResponse } from "next/server";
import { prisma } from "@/src/server/db";
import { requireRole } from "@/src/server/auth/require-user";
import { jsonError, jsonOk, requireUuidHeader } from "@/src/server/http";
import { createInvitation } from "@/src/server/services/invitation-service";
import { InvitationRole } from "@/src/generated/prisma/client";

export const runtime = "nodejs";

export async function GET() {
  try {
    await requireRole(["ADMIN", "SUPERADMIN"]);
    const invitations = await prisma.invitation.findMany({ orderBy: { createdAt: "desc" }, take: 100 });
    return jsonOk({ invitations });
  } catch (error) { return jsonError(error); }
}

export async function POST(request: Request) {
  try {
    const actor = await requireRole(["ADMIN", "SUPERADMIN"]);
    const body = await request.json() as { email?: string; role?: InvitationRole };
    if (!body.email || !body.role || !Object.values(InvitationRole).includes(body.role)) {
      return NextResponse.json({ error: "email and valid role are required" }, { status: 400 });
    }
    if (body.role === InvitationRole.SUPERADMIN && !actor.roleCodes.includes("SUPERADMIN")) {
      return NextResponse.json({ error: "Admins cannot create super-admins" }, { status: 403 });
    }
    const invitation = await createInvitation({
      email: body.email, role: body.role, invitedById: actor.user.id,
      idempotencyKey: requireUuidHeader(request, "Idempotency-Key"), origin: new URL(request.url).origin,
    });
    return jsonOk({ invitation }, 201);
  } catch (error) { return jsonError(error); }
}
