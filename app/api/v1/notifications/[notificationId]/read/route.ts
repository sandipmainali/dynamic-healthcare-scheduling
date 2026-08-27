import { prisma } from "@/src/server/db";
import { jsonError, jsonOk } from "@/src/server/http";
import { requireUserContext } from "@/src/server/auth/require-user";
import { DomainError } from "@/src/server/errors";

export const runtime = "nodejs";

export async function POST(_request: Request, context: { params: Promise<{ notificationId: string }> }) {
  try {
    const ctx = await requireUserContext();
    const { notificationId } = await context.params;
    const notification = await prisma.notification.findUnique({ where: { id: notificationId } });
    if (!notification || notification.userId !== ctx.user.id) throw new DomainError("Notification not found", 404);
    const updated = await prisma.notification.update({
      where: { id: notificationId },
      data: { readAt: new Date() },
    });
    return jsonOk({ id: updated.id, readAt: updated.readAt });
  } catch (error) {
    return jsonError(error);
  }
}
