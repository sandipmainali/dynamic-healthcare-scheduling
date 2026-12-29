import { prisma } from "@/src/server/db";
import { DomainError } from "@/src/server/errors";
import { jsonError, jsonOk, UUID_RE } from "@/src/server/http";
import { requireUserContext } from "@/src/server/auth/require-user";

export const runtime = "nodejs";
const NOTIFICATION_PAGE_SIZE = 50;

export async function GET(request: Request) {
  try {
    const ctx = await requireUserContext();
    if (new URL(request.url).searchParams.get("summary")) {
      const [unreadCount, items] = await Promise.all([
        prisma.notification.count({ where: { userId: ctx.user.id, archivedAt: null, readAt: null } }),
        prisma.notification.findMany({
          where: { userId: ctx.user.id, archivedAt: null },
          orderBy: { createdAt: "desc" },
          take: 5,
          select: { id: true, templateKey: true, payload: true, readAt: true, createdAt: true },
        }),
      ]);
      return jsonOk({ unreadCount, items }, 200);
    }

    const url = new URL(request.url);
    const folder = url.searchParams.get("folder") ?? "inbox";
    if (folder !== "inbox" && folder !== "archived") {
      throw new DomainError("folder must be inbox or archived", 400, "INVALID_FOLDER");
    }
    const cursor = url.searchParams.get("cursor");
    if (cursor && !UUID_RE.test(cursor)) {
      throw new DomainError("Invalid notification cursor", 400, "INVALID_CURSOR");
    }
    const archived = folder === "archived";
    if (cursor) {
      const cursorRow = await prisma.notification.findFirst({
        where: {
          id: cursor,
          userId: ctx.user.id,
          archivedAt: archived ? { not: null } : null,
        },
        select: { id: true },
      });
      if (!cursorRow) throw new DomainError("Invalid notification cursor", 400, "INVALID_CURSOR");
    }
    const rows = await prisma.notification.findMany({
      where: { userId: ctx.user.id, archivedAt: archived ? { not: null } : null },
      orderBy: archived ? [{ archivedAt: "desc" }, { id: "desc" }] : [{ createdAt: "desc" }, { id: "desc" }],
      take: NOTIFICATION_PAGE_SIZE + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });
    const notifications = rows.slice(0, NOTIFICATION_PAGE_SIZE);
    return jsonOk({
      notifications,
      nextCursor: rows.length > NOTIFICATION_PAGE_SIZE ? notifications[notifications.length - 1]?.id ?? null : null,
    });
  } catch (error) {
    return jsonError(error);
  }
}
