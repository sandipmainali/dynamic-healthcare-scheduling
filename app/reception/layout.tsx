import { requireRole } from "@/src/server/auth/require-user";
import { prisma } from "@/src/server/db";
import { PortalShell, type PortalNavItem } from "@/src/components/portal-shell";

export default async function ReceptionLayout({ children }: { children: React.ReactNode }) {
  const ctx = await requireRole(["RECEPTIONIST", "ADMIN", "SUPERADMIN"]);
  const unreadNotifications = await prisma.notification.count({
    where: { userId: ctx.user.id, readAt: null },
  });
  const items: PortalNavItem[] = [
    { href: "/reception", label: "Front desk", icon: "desk", exact: true },
    { href: "/notifications", label: "Notifications", icon: "bell", badge: unreadNotifications || undefined },
    { href: "/profile", label: "My profile", icon: "user" },
  ];

  return (
    <PortalShell
      portalLabel="Reception portal"
      navLabel="Reception"
      items={items}
      userName={ctx.user.displayName ?? ctx.user.email}
      userSubtitle={ctx.roleCodes.includes("RECEPTIONIST") ? "Receptionist" : "Clinic administrator"}
      unreadNotifications={unreadNotifications}
    >
      {children}
    </PortalShell>
  );
}
