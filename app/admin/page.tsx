import Link from "next/link";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import { prisma } from "@/src/server/db";
import { requireRole } from "@/src/server/auth/require-user";
import { Alert, PageHeader, Pill, StatCard, ui } from "@/src/components/ui";
import type { AppointmentStatus } from "@/src/generated/prisma/enums";
import { StatusBadge } from "@/src/components/status-badge";

const CLINIC_TIMEZONE = "Asia/Kathmandu";

function actionLabel(action: string) {
  return action.replaceAll(".", " · ").replaceAll("_", " ");
}

export default async function AdminDashboardPage() {
  const ctx = await requireRole(["ADMIN", "SUPERADMIN"]);
  const now = new Date();
  const localDate = formatInTimeZone(now, CLINIC_TIMEZONE, "yyyy-MM-dd");
  const dayStart = fromZonedTime(`${localDate}T00:00:00`, CLINIC_TIMEZONE);
  const dayEnd = new Date(dayStart.getTime() + 24 * 3600_000);
  const todayWhere = { startsAt: { gte: dayStart, lt: dayEnd }, status: { notIn: ["HELD", "CANCELLED", "EXPIRED", "RESCHEDULED"] as AppointmentStatus[] } };

  const [todayCount, confirmedCount, pendingPaymentCount, pendingInvitations, pendingStaff, activeDoctors, inactiveDoctors, departments, todaysAppointments, recentActivity] =
    await Promise.all([
      prisma.appointment.count({ where: todayWhere }),
      prisma.appointment.count({ where: { status: "CONFIRMED" } }),
      prisma.appointment.count({ where: { status: "PENDING_PAYMENT" } }),
      prisma.invitation.count({ where: { status: "PENDING", expiresAt: { gt: now } } }),
      prisma.user.count({ where: { status: "INVITED", roles: { some: { role: { code: { in: ["DOCTOR", "RECEPTIONIST", "ADMIN"] } } } } } }),
      prisma.doctor.count({ where: { active: true, user: { status: "ACTIVE" } } }),
      prisma.doctor.count({ where: { OR: [{ active: false }, { user: { status: { in: ["DISABLED", "SUSPENDED"] } } }] } }),
      prisma.department.count({ where: { active: true } }),
      prisma.appointment.findMany({
        where: todayWhere,
        include: { patient: { select: { givenName: true, familyName: true } }, doctor: { select: { user: { select: { displayName: true } } } }, department: { select: { name: true } } },
        orderBy: { startsAt: "asc" },
        take: 8,
      }),
      prisma.auditLog.findMany({
        where: { OR: [{ action: { startsWith: "doctor." } }, { action: { startsWith: "department." } }, { action: { startsWith: "staff." } }] },
        include: { actorUser: { select: { displayName: true, email: true } } },
        orderBy: { occurredAt: "desc" },
        take: 6,
      }),
    ]);

  const time = (date: Date) => formatInTimeZone(date, CLINIC_TIMEZONE, "h:mm a");
  const attention = pendingStaff + pendingInvitations + pendingPaymentCount;

  return (
    <>
      <PageHeader
        eyebrow={ctx.roleCodes.includes("SUPERADMIN") ? "Super-admin console" : "Admin console"}
        title={`Welcome, ${ctx.user.displayName ?? ctx.user.email}`}
        description={`${formatInTimeZone(now, CLINIC_TIMEZONE, "EEEE, d MMMM yyyy")} · clinic operations at a glance.`}
        actions={
          <>
            <Link href="/admin/departments" className={ui.secondary}>Add department</Link>
            <Link href="/admin/invitations" className={ui.primary}>Invite staff</Link>
          </>
        }
      />

      {attention > 0 ? (
        <Alert kind="info">
          {attention} item{attention === 1 ? "" : "s"} need attention: {pendingPaymentCount} pending payment, {pendingStaff} staff awaiting review, {pendingInvitations} open invitation(s).
        </Alert>
      ) : null}

      <section aria-labelledby="appointments-heading">
        <h2 id="appointments-heading" className="mb-3 text-lg font-semibold text-slate-900">Appointments</h2>
        <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <StatCard label="Appointments today" value={todayCount} hint="Excludes cancelled and expired" tone="text-teal-800" />
          <StatCard label="Confirmed appointments" value={confirmedCount} hint="All upcoming confirmed visits" tone="text-emerald-800" />
          <StatCard label="Pending payment" value={pendingPaymentCount} hint="Awaiting patient payment" tone="text-amber-800" />
        </dl>
      </section>

      <section aria-labelledby="operations-heading">
        <h2 id="operations-heading" className="mb-3 text-lg font-semibold text-slate-900">Organisation</h2>
        <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <StatCard label="Active doctors" value={activeDoctors} href="/admin/doctors" />
          <StatCard label="Inactive doctors" value={inactiveDoctors} href="/admin/doctors" />
          <StatCard label="Active departments" value={departments} href="/admin/departments" />
          <StatCard label="Staff awaiting review" value={pendingStaff} href="/admin/staff-review" />
          <StatCard label="Pending invitations" value={pendingInvitations} href="/admin/invitations" />
        </dl>
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        <section aria-labelledby="today-heading" className={`${ui.card} p-5 lg:col-span-2`}>
          <h2 id="today-heading" className="text-lg font-semibold text-slate-900">Today&apos;s schedule</h2>
          {todaysAppointments.length === 0 ? (
            <p className="mt-3 text-sm text-slate-600">No appointments scheduled for today.</p>
          ) : (
            <ul className="mt-3 divide-y divide-(--line)">
              {todaysAppointments.map((row) => (
                <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900">
                      <time dateTime={row.startsAt.toISOString()}>{time(row.startsAt)}</time> · {row.patient.givenName} {row.patient.familyName}
                    </p>
                    <p className="text-sm text-slate-600">
                      {row.department.name} · Dr. {row.doctor.user.displayName}
                    </p>
                  </div>
                  <StatusBadge status={row.status} />
                </li>
              ))}
            </ul>
          )}
          {todayCount > todaysAppointments.length ? <p className="mt-3 text-sm text-slate-600">Showing the first {todaysAppointments.length} of {todayCount}.</p> : null}
        </section>

        <section aria-labelledby="activity-heading" className={`${ui.card} p-5`}>
          <h2 id="activity-heading" className="text-lg font-semibold text-slate-900">Recent admin activity</h2>
          {recentActivity.length === 0 ? (
            <p className="mt-3 text-sm text-slate-600">No recent activity.</p>
          ) : (
            <ul className="mt-3 space-y-3">
              {recentActivity.map((row) => (
                <li key={row.id} className="text-sm">
                  <Pill tone="teal">{actionLabel(row.action)}</Pill>
                  <p className="mt-1 text-slate-600">
                    {row.actorUser?.displayName ?? row.actorUser?.email ?? "System"} · {formatInTimeZone(row.occurredAt, CLINIC_TIMEZONE, "d MMM, h:mm a")}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
