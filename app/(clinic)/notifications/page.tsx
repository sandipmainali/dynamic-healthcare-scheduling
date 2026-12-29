import { requireUserContext } from "@/src/server/auth/require-user";
import { prisma } from "@/src/server/db";
import { NotificationList } from "@/src/components/notification-list";
import { PageHeader } from "@/src/components/ui";

const NOTIFICATION_PAGE_SIZE = 50;

export default async function NotificationsPage() {
  const ctx = await requireUserContext();
  const [inboxRows, archivedRows, unreadCount, readCount] = await Promise.all([
    prisma.notification.findMany({
      where: { userId: ctx.user.id, archivedAt: null },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: NOTIFICATION_PAGE_SIZE + 1,
    }),
    prisma.notification.findMany({
      where: { userId: ctx.user.id, archivedAt: { not: null } },
      orderBy: [{ archivedAt: "desc" }, { id: "desc" }],
      take: NOTIFICATION_PAGE_SIZE + 1,
    }),
    prisma.notification.count({ where: { userId: ctx.user.id, archivedAt: null, readAt: null } }),
    prisma.notification.count({ where: { userId: ctx.user.id, archivedAt: null, readAt: { not: null } } }),
  ]);
  const inboxHasMore = inboxRows.length > NOTIFICATION_PAGE_SIZE;
  const archivedHasMore = archivedRows.length > NOTIFICATION_PAGE_SIZE;
  const notifications = inboxRows.slice(0, NOTIFICATION_PAGE_SIZE);
  const archivedNotifications = archivedRows.slice(0, NOTIFICATION_PAGE_SIZE);

  return (
    <div className="space-y-4">
      <PageHeader title="Notifications" description="Appointment confirmations, visit notes, doctor transfer offers and account alerts." />
      <NotificationList
        notifications={notifications.map((row) => ({
          id: row.id,
          templateKey: row.templateKey,
          payload: (row.payload ?? {}) as Record<string, unknown>,
          readAt: row.readAt?.toISOString() ?? null,
          createdAt: row.createdAt.toISOString(),
        }))}
        archivedNotifications={archivedNotifications.map((row) => ({
          id: row.id,
          templateKey: row.templateKey,
          payload: (row.payload ?? {}) as Record<string, unknown>,
          readAt: row.readAt?.toISOString() ?? null,
          createdAt: row.createdAt.toISOString(),
        }))}
        unreadCount={unreadCount}
        readCount={readCount}
        inboxNextCursor={inboxHasMore ? notifications[notifications.length - 1]?.id ?? null : null}
        archivedNextCursor={archivedHasMore ? archivedNotifications[archivedNotifications.length - 1]?.id ?? null : null}
      />
    </div>
  );
}
