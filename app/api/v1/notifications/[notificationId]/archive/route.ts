import { prisma } from "@/src/server/db";
import { DomainError } from "@/src/server/errors";
import { jsonError, jsonOk, UUID_RE } from "@/src/server/http";
import { requireUserContext } from "@/src/server/auth/require-user";

export const runtime = "nodejs";

export async function POST(_request: Request, context: { params: Promise<{ notificationId: string }> }) {
  try {
    const ctx = await requireUserContext();
    const { notificationId } = await context.params;
    if (!UUID_RE.test(notificationId)) throw new DomainError("Invalid notification id", 400, "INVALID_ID");
    const now = new Date();
    const updated = await prisma.notification.updateMany({
      where: { id: notificationId, userId: ctx.user.id, archivedAt: null },
      data: { archivedAt: now },
    });
    if (updated.count) return jsonOk({ id: notificationId, archivedAt: now.toISOString() });

    const existing = await prisma.notification.findFirst({
      where: { id: notificationId, userId: ctx.user.id },
      select: { id: true, archivedAt: true },
    });
    if (!existing) throw new DomainError("Notification not found", 404, "NOT_FOUND");
    return jsonOk({ id: existing.id, archivedAt: existing.archivedAt?.toISOString() ?? null, alreadyArchived: true });
  } catch (error) {
    return jsonError(error);
  }
}
