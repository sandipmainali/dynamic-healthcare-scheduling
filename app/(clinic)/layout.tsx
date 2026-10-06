import { redirect } from "next/navigation";
import { tryUserContext } from "@/src/server/auth/require-user";
import { prisma } from "@/src/server/db";
import { AppNav } from "@/src/components/app-nav";
import { PortalShell, type PortalNavItem } from "@/src/components/portal-shell";

export default async function ClinicLayout({ children }: { children: React.ReactNode }) {
  const ctx = await tryUserContext();
  if (!ctx) redirect("/login");

  const isPatientOnly = ctx.roleCodes.includes("PATIENT") && !ctx.roleCodes.some((code) => ["DOCTOR", "RECEPTIONIST", "ADMIN", "SUPERADMIN"].includes(code));
  if (!isPatientOnly) {
    return (
      <div className="min-h-full">
        <AppNav email={ctx.user.email} displayName={ctx.user.displayName} roles={ctx.roleCodes} />
        <main id="main-content" className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">{children}</main>
      </div>
    );
  }

  const unread = await prisma.notification.count({ where: { userId: ctx.user.id, readAt: null } });
  const items: PortalNavItem[] = [
    { href: "/dashboard", label: "Dashboard", icon: "dashboard", exact: true },
    { href: "/book", label: "Book appointment", icon: "plus" },
    { href: "/appointments", label: "My appointments", icon: "calendar" },
    { href: "/consultations", label: "Visit notes", icon: "note" },
    { href: "/documents", label: "Documents", icon: "file" },
    { href: "/waitlist", label: "Waiting list", icon: "clock" },
    { href: "/notifications", label: "Notifications", icon: "bell", badge: unread || undefined },
    { href: "/profile", label: "Profile", icon: "user" },
  ];

  return (
    <PortalShell
      portalLabel="Patient portal"
      navLabel="Patient"
      items={items}
      userName={ctx.user.displayName ?? ctx.user.email ?? "Patient"}
      userSubtitle="Patient"
      unreadNotifications={unread}
    >
      {children}
    </PortalShell>
  );
}
