import { prisma } from "@/src/server/db";
import { requireRole } from "@/src/server/auth/require-user";
import { jsonError, jsonOk } from "@/src/server/http";
import { resendInvitation } from "@/src/server/services/invitation-service";
import { DomainError } from "@/src/server/errors";

export const runtime = "nodejs";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    await requireRole(["ADMIN", "SUPERADMIN"]);
    const { id } = await context.params;
    return jsonOk({ invitation: await resendInvitation(id, new URL(request.url).origin) });
  } catch (error) { return jsonError(error); }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    await requireRole(["ADMIN", "SUPERADMIN"]);
    const { id } = await context.params;
    const invitation = await prisma.invitation.updateMany({ where: { id, status: "PENDING" }, data: { status: "REVOKED", revokedAt: new Date() } });
    if (!invitation.count) throw new DomainError("Invitation is not pending", 409);
    return jsonOk({ revoked: true });
  } catch (error) { return jsonError(error); }
}
