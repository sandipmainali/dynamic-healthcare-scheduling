import { requireRole } from "@/src/server/auth/require-user";
import { PortalShell, type PortalNavItem } from "@/src/components/portal-shell";

const items: PortalNavItem[] = [
  { href: "/admin", label: "Overview", icon: "dashboard", exact: true },
  { href: "/admin/departments", label: "Departments", icon: "department" },
  { href: "/admin/doctors", label: "Doctors", icon: "doctor" },
  { href: "/admin/fees", label: "Consultation fees", icon: "desk" },
  { href: "/admin/staff-review", label: "Staff review", icon: "staff" },
  { href: "/admin/invitations", label: "Invitations", icon: "mail" },
  { href: "/admin/branding", label: "Sign-in page", icon: "image" },
  { href: "/reception", label: "Reception desk", icon: "desk" },
  { href: "/profile", label: "My profile", icon: "user" },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const ctx = await requireRole(["ADMIN", "SUPERADMIN"]);
  const isSuper = ctx.roleCodes.includes("SUPERADMIN");
  return (
    <PortalShell
      portalLabel={isSuper ? "Super-admin console" : "Admin console"}
      navLabel="Administration"
      items={items}
      userName={ctx.user.displayName ?? ctx.user.email}
      userSubtitle={isSuper ? "Super administrator" : "Administrator"}
    >
      {children}
    </PortalShell>
  );
}
