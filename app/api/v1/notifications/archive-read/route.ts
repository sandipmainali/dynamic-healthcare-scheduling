import { prisma } from "@/src/server/db";
import { jsonError, jsonOk } from "@/src/server/http";
import { requireUserContext } from "@/src/server/auth/require-user";

export const runtime = "nodejs";

export async function POST() {
  try {
    const ctx = await requireUserContext();
    const result = await prisma.notification.updateMany({
      where: { userId: ctx.user.id, archivedAt: null, readAt: { not: null } },
      data: { archivedAt: new Date() },
    });
    return jsonOk({ archived: result.count });
  } catch (error) {
    return jsonError(error);
  }
}
