import { prisma } from "@/src/server/db";
import { jsonError, jsonOk } from "@/src/server/http";
import { requireUserContext } from "@/src/server/auth/require-user";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const ctx = await requireUserContext();
    if (new URL(request.url).searchParams.get("summary")) {
      const [unreadCount, items] = await Promise.all([
        prisma.notification.count({ where: { userId: ctx.user.id, readAt: null } }),
        prisma.notification.findMany({
          where: { userId: ctx.user.id },
          orderBy: { createdAt: "desc" },
          take: 5,
          select: { id: true, templateKey: true, payload: true, readAt: true, createdAt: true },
        }),
      ]);
      return jsonOk({ unreadCount, items }, 200);
    }
    const notifications = await prisma.notification.findMany({
      where: { userId: ctx.user.id },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
    return jsonOk({ notifications });
  } catch (error) {
    return jsonError(error);
  }
}
