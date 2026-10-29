import Link from "next/link";
import { requirePatientContext } from "@/src/server/auth/require-user";
import { prisma } from "@/src/server/db";
import { StatusBadge } from "@/src/components/status-badge";
import { formatWhen } from "@/src/lib/api";
import { activeStatusWindow, effectiveStatus } from "@/src/server/lib/doctor-status";
import { localDayRangeInTimeZone } from "@/src/server/lib/wall-time";
import { countPatientAppointmentsAwaitingPayment } from "@/src/server/services/patient-appointment-list";
import { DashboardRefresh } from "@/src/components/dashboard-refresh";

export const dynamic = "force-dynamic";

function StatCard({ label, value, href }: { label: string; value: number; href: string }) {
  return (
    <Link href={href} className="rounded-2xl border border-(--line) bg-white p-5 transition hover:border-teal-700">
      <div className="text-2xl font-semibold text-slate-900">{value}</div>
      <div className="text-sm text-slate-600">{label}</div>
    </Link>
  );
}

/**
 * Patient home dashboard: a quick "how am I doing" summary — greeting, key counters, today's
 * appointment (with live queue delay if the doctor is running behind), and an unread-alerts
 * teaser — so a patient never has to dig through the Appointments list just to see what's next.
 */
export default async function PatientDashboardPage() {
  const ctx = await requirePatientContext();
  const now = new Date();
  const { start: startOfToday, end: endOfToday } = localDayRangeInTimeZone(now, "Asia/Kathmandu");

  const [upcomingCount, completedCount, pendingPaymentCount, unreadCount, todaysAppointment, recentNotifications, sharedNotesCount] = await Promise.all([
    prisma.appointment.count({
      where: { patientId: ctx.patientId, status: { in: ["CONFIRMED", "CHECKED_IN", "IN_CONSULTATION"] }, startsAt: { gte: now } },
    }),
    prisma.appointment.count({ where: { patientId: ctx.patientId, status: "COMPLETED" } }),
    countPatientAppointmentsAwaitingPayment(prisma, ctx.patientId, now),
    prisma.notification.count({ where: { userId: ctx.user.id, readAt: null } }),
    prisma.appointment.findFirst({
      where: {
        patientId: ctx.patientId,
        status: { in: ["CONFIRMED", "CHECKED_IN", "IN_CONSULTATION"] },
        startsAt: { gte: startOfToday, lt: endOfToday },
      },
      include: { doctor: { include: { user: true } }, department: true, queueEntry: true },
      orderBy: { startsAt: "asc" },
    }),
    prisma.notification.findMany({ where: { userId: ctx.user.id }, orderBy: { createdAt: "desc" }, take: 3 }),
    prisma.consultationNote.count({ where: { patientId: ctx.patientId, status: "FINALIZED" } }),
  ]);

  return (
    <div className="space-y-6">
      <DashboardRefresh />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Welcome back, {ctx.user.displayName?.split(" ")[0] ?? "there"} 👋</h1>
          <p className="text-slate-600">Here&apos;s what&apos;s happening with your care.</p>
        </div>
        <Link href="/book" className="rounded-lg bg-teal-800 px-4 py-2 text-sm font-medium text-white">
          Book an appointment
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard label="Upcoming visits" value={upcomingCount} href="/appointments" />
        <StatCard label="Completed visits" value={completedCount} href="/appointments" />
        <StatCard label="Awaiting payment" value={pendingPaymentCount} href="/appointments" />
        <StatCard label="Visit notes" value={sharedNotesCount} href="/consultations" />
        <StatCard label="Unread alerts" value={unreadCount} href="/notifications" />
      </div>

      <div className="rounded-2xl border border-(--line) bg-white p-6">
        <h2 className="font-semibold">Today&apos;s appointment</h2>
        {todaysAppointment ? (
          <div className="mt-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-medium">
                  {todaysAppointment.department.name} with {todaysAppointment.doctor.user.displayName}
                </div>
                <div className="text-sm text-slate-600">{formatWhen(todaysAppointment.startsAt.toISOString())}</div>
              </div>
              <StatusBadge status={todaysAppointment.status} />
            </div>
            {todaysAppointment.delayMinutes > 0 ? (
              <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
                Running about {todaysAppointment.delayMinutes} minutes behind schedule.
              </p>
            ) : null}
            {(() => {
              const doctorStatus = effectiveStatus(todaysAppointment.doctor, now);
              const window = activeStatusWindow(todaysAppointment.doctor, now);
              if (doctorStatus === "AVAILABLE" || !window || todaysAppointment.startsAt >= window.endsAt) return null;
              const text =
                doctorStatus === "EMERGENCY" ? "handling an emergency" : doctorStatus === "BUSY" ? "running behind" : "temporarily unavailable";
              return (
                <p className="rounded-lg bg-rose-50 p-3 text-sm text-rose-900">
                  Your doctor is {text} until about {formatWhen(window.endsAt.toISOString()).split(", ").pop()}. We will notify you if your visit needs to be
                  rescheduled.
                </p>
              );
            })()}
            <Link href={`/appointments/${todaysAppointment.id}`} className="inline-block text-sm text-teal-800">
              View details →
            </Link>
          </div>
        ) : (
          <p className="mt-2 text-sm text-slate-600">Nothing scheduled for today.</p>
        )}
      </div>

      <div className="rounded-2xl border border-(--line) bg-white p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Recent notifications</h2>
          <Link href="/notifications" className="text-sm text-teal-800">
            View all
          </Link>
        </div>
        {recentNotifications.length === 0 ? (
          <p className="mt-2 text-sm text-slate-600">No notifications yet.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {recentNotifications.map((row) => (
              <li key={row.id} className={`rounded-lg p-3 text-sm ${row.readAt ? "bg-slate-50 text-slate-600" : "bg-teal-50 text-teal-900"}`}>
                {row.templateKey.replaceAll("_", " ").toLowerCase()} · {formatWhen(row.createdAt.toISOString())}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
