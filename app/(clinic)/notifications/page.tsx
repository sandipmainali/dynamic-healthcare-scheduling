import { requireUserContext } from "@/src/server/auth/require-user";
import { prisma } from "@/src/server/db";
import { NotificationList } from "@/src/components/notification-list";
import { PageHeader } from "@/src/components/ui";

export default async function NotificationsPage() {
  const ctx = await requireUserContext();
  const notifications = await prisma.notification.findMany({
    where: { userId: ctx.user.id },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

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
      />
    </div>
  );
}
