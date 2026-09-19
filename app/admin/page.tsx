import Link from "next/link";
import { prisma } from "@/src/server/db";
import { requireRole } from "@/src/server/auth/require-user";

export default async function AdminDashboardPage() {
  const ctx = await requireRole(["ADMIN", "SUPERADMIN"]);
  const [pendingInvitations, pendingStaff, activeDoctors, departments] = await Promise.all([
    prisma.invitation.count({ where: { status: "PENDING", expiresAt: { gt: new Date() } } }),
    prisma.user.count({ where: { status: "INVITED", roles: { some: { role: { code: { in: ["DOCTOR", "RECEPTIONIST", "ADMIN"] } } } } } }),
    prisma.doctor.count({ where: { active: true, user: { status: "ACTIVE" } } }),
    prisma.department.count({ where: { active: true } }),
  ]);

  return (
    <main className="mx-auto max-w-6xl space-y-8 px-6 py-12">
      <header>
        <p className="text-sm font-medium text-teal-800">{ctx.roleCodes.includes("SUPERADMIN") ? "Super-admin console" : "Admin console"}</p>
        <h1 className="mt-2 text-3xl font-semibold">Welcome, {ctx.user.displayName ?? ctx.user.email}</h1>
        <p className="mt-2 text-slate-600">Manage staff access, professional review, and clinic operations.</p>
      </header>
      <section aria-labelledby="metrics-heading" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <h2 id="metrics-heading" className="sr-only">Administration metrics</h2>
        {[
          ["Pending invitations", pendingInvitations],
          ["Staff awaiting review", pendingStaff],
          ["Active doctors", activeDoctors],
          ["Active departments", departments],
        ].map(([label, value]) => (
          <div key={label} className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-600">{label}</p>
            <p className="mt-2 text-3xl font-semibold">{value}</p>
          </div>
        ))}
      </section>
      <nav aria-label="Administration tools" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Link href="/admin/staff-review" className="rounded-2xl border border-(--line) bg-white p-6 shadow-sm focus:outline-none focus:ring-2 focus:ring-teal-700"><h2 className="font-semibold">Review staff</h2><p className="mt-2 text-sm text-slate-600">Verify profiles, assign departments, and activate staff.</p></Link>
        <Link href="/admin/invitations" className="rounded-2xl border border-(--line) bg-white p-6 shadow-sm focus:outline-none focus:ring-2 focus:ring-teal-700"><h2 className="font-semibold">Manage invitations</h2><p className="mt-2 text-sm text-slate-600">Invite, resend, and revoke staff invitations.</p></Link>
        <Link href="/workspace" className="rounded-2xl border border-(--line) bg-white p-6 shadow-sm focus:outline-none focus:ring-2 focus:ring-teal-700"><h2 className="font-semibold">Open workspace</h2><p className="mt-2 text-sm text-slate-600">View the broader operational workspace.</p></Link>
      </nav>
    </main>
  );
}
