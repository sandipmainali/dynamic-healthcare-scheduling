import { requireDoctorContext } from "@/src/server/auth/require-user";
import { prisma } from "@/src/server/db";
import { ClinicalStatusToggle } from "@/src/components/clinical-status-toggle";
import { PortalShell, type PortalNavItem } from "@/src/components/portal-shell";
import { AccountStatusCard } from "@/src/components/account-status-card";
import { activeStatusWindow, effectiveStatus } from "@/src/server/lib/doctor-status";

export default async function DoctorLayout({ children }: { children: React.ReactNode }) {
  const ctx = await requireDoctorContext({ allowInvited: true });
  const isActive = ctx.user.status === "ACTIVE";
  if (!isActive) {
    return (
      <PortalShell
        portalLabel="Doctor portal"
        navLabel="Doctor"
        items={[
          { href: "/doctor", label: "Dashboard", icon: "dashboard", exact: true },
          { href: "/profile", label: "Professional profile", icon: "user" },
        ]}
        userName={`Dr. ${ctx.user.displayName ?? ctx.user.email}`}
        userSubtitle="Activation pending"
      >
        <AccountStatusCard secondaryHref="/workspace" secondaryLabel="View account workspace" />
      </PortalShell>
    );
  }

  const [doctor, unreadNotifications] = await Promise.all([
    prisma.doctor.findUniqueOrThrow({
      where: { id: ctx.doctorId },
      include: { departments: { where: { isPrimary: true }, include: { department: { select: { name: true } } } } },
    }),
    prisma.notification.count({ where: { userId: ctx.user.id, readAt: null } }),
  ]);
  const primaryDepartment = doctor.departments[0]?.department.name ?? "General";
  const items: PortalNavItem[] = [
    { href: "/doctor", label: "Dashboard", icon: "dashboard", exact: true },
    { href: "/doctor/appointments", label: "Appointments", icon: "calendar" },
    { href: "/doctor/consultations", label: "Consultations", icon: "note" },
    { href: "/doctor/availability", label: "Availability", icon: "clock" },
    { href: "/notifications", label: "Notifications", icon: "bell", badge: unreadNotifications || undefined },
    { href: "/profile", label: "Professional profile", icon: "user" },
  ];

  return (
    <PortalShell
      portalLabel="Doctor portal"
      navLabel="Doctor"
      items={items}
      userName={`Dr. ${ctx.user.displayName ?? ctx.user.email}`}
      userSubtitle={primaryDepartment}
      avatarUrl={doctor.photoUrl}
      unreadNotifications={unreadNotifications}
      headerExtra={
        <ClinicalStatusToggle
          doctorId={ctx.doctorId}
          initialStatus={effectiveStatus(doctor, new Date())}
          initialUntil={activeStatusWindow(doctor, new Date())?.endsAt.toISOString() ?? null}
        />
      }
    >
      {children}
    </PortalShell>
  );
}
