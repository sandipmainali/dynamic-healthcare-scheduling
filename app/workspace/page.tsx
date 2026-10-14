import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUserContext } from "@/src/server/auth/require-user";
import { requireStaffMfa } from "@/src/server/auth/mfa";
import { AccountStatusCard } from "@/src/components/account-status-card";

export default async function WorkspacePage() {
  const ctx = await requireUserContext({ allowInvited: true });
  if (ctx.user.status === "INVITED") {
    return <AccountStatusCard secondaryHref="/doctor" secondaryLabel="Open doctor portal" />;
  }
  const roles = new Set(ctx.roleCodes);
  if (roles.has("SUPERADMIN")) redirect("/admin");
  if ([...roles].some((role) => ["DOCTOR", "RECEPTIONIST", "ADMIN", "SUPERADMIN"].includes(role))) {
    await requireStaffMfa();
  }
  const links = [
    roles.has("SUPERADMIN") || roles.has("ADMIN")
      ? { href: "/admin/invitations", label: "Staff invitations", description: "Invite and manage clinic staff." }
      : null,
    roles.has("SUPERADMIN") || roles.has("ADMIN")
      ? { href: "/admin/staff-review", label: "Staff review", description: "Review profiles, assign departments, and activate staff." }
      : null,
    roles.has("DOCTOR") ? { href: "/doctor", label: "Doctor workspace", description: "Manage your schedule and consultations." } : null,
    roles.has("RECEPTIONIST") ? { href: "/reception", label: "Reception workspace", description: "Manage arrivals, queue, and walk-ins." } : null,
  ].filter((link): link is { href: string; label: string; description: string } => link !== null);

  if (roles.has("PATIENT") && links.length === 0) redirect("/dashboard");

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-6 py-12">
      <div>
        <p className="text-sm font-medium text-teal-800">Authenticated workspace</p>
        <h1 className="mt-2 text-3xl font-semibold">Welcome, {ctx.user.displayName ?? ctx.user.email}</h1>
        <p className="mt-2 text-slate-600">Choose an operational workspace for your account.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Link href="/profile" className="rounded-2xl border border-(--line) bg-white p-6 shadow-sm transition hover:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700">
          <h2 className="font-semibold">My staff profile</h2>
          <p className="mt-2 text-sm text-slate-600">Update your name and professional details.</p>
        </Link>
        {links.map((link) => (
          <Link key={link.href} href={link.href} className="rounded-2xl border border-(--line) bg-white p-6 shadow-sm transition hover:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700">
            <h2 className="font-semibold">{link.label}</h2>
            <p className="mt-2 text-sm text-slate-600">{link.description}</p>
          </Link>
        ))}
      </div>
    </main>
  );
}
