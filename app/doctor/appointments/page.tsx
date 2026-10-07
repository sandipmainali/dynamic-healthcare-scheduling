import Link from "next/link";
import { requireDoctorContext } from "@/src/server/auth/require-user";
import { prisma } from "@/src/server/db";
import { DoctorQueue, type QueueAppointment } from "@/src/components/doctor-queue";
import { sortBySeverity } from "@/src/lib/queue";
import { PageHeader, StatCard, ui } from "@/src/components/ui";

export const dynamic = "force-dynamic";

const TZ = "Asia/Kathmandu";
const ACTIVE = ["CONFIRMED", "CHECKED_IN", "IN_CONSULTATION", "PENDING_PAYMENT", "HELD"] as const;
const UPCOMING_DAYS = 30;

const dayKey = (date: Date) => date.toLocaleDateString("en-CA", { timeZone: TZ });

function dayLabel(key: string, todayKey: string) {
  const diff = Math.round((Date.parse(`${key}T00:00:00Z`) - Date.parse(`${todayKey}T00:00:00Z`)) / 86_400_000);
  const name = new Date(`${key}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
  const relative = diff === 1 ? "Tomorrow" : diff === 2 ? "Day after" : `In ${diff} days`;
  return { name, relative };
}

function ageOf(dob: Date | null) {
  return dob ? Math.floor((Date.now() - dob.getTime()) / (365.25 * 24 * 3600_000)) : null;
}

export default async function DoctorAppointmentsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const ctx = await requireDoctorContext();
  const { tab } = await searchParams;
  const view = tab === "upcoming" ? "upcoming" : "today";

  const now = new Date();
  const todayKey = dayKey(now);
  // Window start: 36h back catches anything that began late yesterday and is still open.
  const from = new Date(now.getTime() - 36 * 3600_000);
  const until = new Date(now.getTime() + (UPCOMING_DAYS + 1) * 86_400_000);

  const [appointments, departments] = await Promise.all([
    prisma.appointment.findMany({
      where: { doctorId: ctx.doctorId, status: { in: [...ACTIVE] }, startsAt: { gte: from, lte: until } },
      include: {
        patient: true,
        department: { select: { id: true, name: true } },
        queueEntry: true,
        _count: { select: { documents: { where: { deletedAt: null } } } },
      },
      orderBy: { startsAt: "asc" },
      take: 500,
    }),
    prisma.department.findMany({ where: { active: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);

  const toRow = (row: (typeof appointments)[number]) => ({
    id: row.id,
    reference: row.publicReference,
    status: row.status,
    priority: row.priority,
    priorityScore: row.queueEntry?.priorityScore ?? null,
    startsAt: row.startsAt.toISOString(),
    patientName: `${row.patient.givenName} ${row.patient.familyName}`,
    visitType: row.visitType,
    estimatedMinutes: row.estimatedMinutes,
    departmentId: row.department.id,
    departmentName: row.department.name,
    mrn: row.patient.medicalRecordNo,
    age: ageOf(row.patient.dateOfBirth),
    documentCount: row._count.documents,
  });

  const todays = appointments.filter((row) => dayKey(row.startsAt) <= todayKey);
  const future = appointments.filter((row) => dayKey(row.startsAt) > todayKey && row.startsAt > now);
  const queueRows = sortBySeverity(todays.map(toRow));
  const groups = new Map<string, QueueAppointment[]>();
  for (const row of future) {
    const key = dayKey(row.startsAt);
    groups.set(key, [...(groups.get(key) ?? []), toRow(row)]);
  }

  const tabClass = (active: boolean) =>
    `inline-flex min-h-11 items-center rounded-lg px-4 text-sm font-semibold ${active ? "bg-white text-slate-900 shadow-sm" : "text-slate-700 hover:text-slate-900"}`;

  return (
    <section className="space-y-6">
      <PageHeader title="Appointments" description="Today's queue and your upcoming schedule. Open any patient's record to prepare for the visit." />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Today" value={todays.length} hint="booked" />
        <StatCard label="Waiting" value={todays.filter((row) => row.status === "CHECKED_IN").length} hint="checked in" />
        <StatCard label="In consultation" value={todays.filter((row) => row.status === "IN_CONSULTATION").length} />
        <StatCard label="Upcoming" value={future.length} hint={`next ${UPCOMING_DAYS} days`} />
      </div>

      <nav aria-label="Appointment views" className="inline-flex gap-1 rounded-xl bg-slate-100 p-1">
        <Link href="/doctor/appointments" aria-current={view === "today" ? "page" : undefined} className={tabClass(view === "today")}>
          Today&apos;s queue
        </Link>
        <Link href="/doctor/appointments?tab=upcoming" aria-current={view === "upcoming" ? "page" : undefined} className={tabClass(view === "upcoming")}>
          Upcoming ({future.length})
        </Link>
      </nav>

      {view === "today" ? (
        queueRows.length ? (
          <DoctorQueue appointments={queueRows} departments={departments} />
        ) : (
          <p className={`${ui.card} p-6 text-sm text-slate-700`}>No appointments in today&apos;s queue.</p>
        )
      ) : groups.size === 0 ? (
        <p className={`${ui.card} p-6 text-sm text-slate-700`}>No upcoming appointments in the next {UPCOMING_DAYS} days.</p>
      ) : (
        <div className="space-y-3">
          <p className="rounded-xl bg-sky-50 p-3 text-sm text-sky-900">Select Records on any patient to open their medical record and uploaded documents.</p>
          {[...groups.entries()].map(([key, rows], index) => {
            const label = dayLabel(key, todayKey);
            return (
              <details key={key} open={index === 0} className={`${ui.card} group`}>
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 p-4 sm:p-5">
                  <span>
                    <span className="block text-base font-semibold text-slate-900">{label.name}</span>
                    <span className="text-sm text-slate-700">
                      {label.relative} · {rows.length} appointment{rows.length === 1 ? "" : "s"}
                    </span>
                  </span>
                  <span aria-hidden="true" className="text-slate-700 transition group-open:rotate-180">⌄</span>
                </summary>
                <div className="border-t border-slate-200 p-3 sm:p-4">
                  <DoctorQueue appointments={rows} departments={departments} mode="upcoming" />
                </div>
              </details>
            );
          })}
        </div>
      )}
    </section>
  );
}
