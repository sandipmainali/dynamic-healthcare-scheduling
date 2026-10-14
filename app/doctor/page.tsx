import Link from "next/link";
import { fromZonedTime } from "date-fns-tz";
import { requireDoctorContext } from "@/src/server/auth/require-user";
import { prisma } from "@/src/server/db";
import { DoctorQueue } from "@/src/components/doctor-queue";
import { sortBySeverity } from "@/src/lib/queue";

const ACTIVE_STATUSES = ["CONFIRMED", "CHECKED_IN", "IN_CONSULTATION", "PENDING_PAYMENT", "HELD"] as const;

function greeting(hour: number) {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export default async function DoctorDashboardPage() {
  const ctx = await requireDoctorContext();
  const doctor = await prisma.doctor.findUniqueOrThrow({
    where: { id: ctx.doctorId },
    include: { departments: { include: { department: { select: { id: true, name: true } } } } },
  });

  const today = new Date();
  const localDate = today.toISOString().slice(0, 10);
  const dayStart = fromZonedTime(`${localDate}T00:00:00`, doctor.consultationTimezone);
  const dayEnd = fromZonedTime(`${localDate}T23:59:59.999`, doctor.consultationTimezone);

  const [todaysAppointments, departments, allDepartments, recentNotifications] = await Promise.all([
    prisma.appointment.findMany({
      where: {
        doctorId: ctx.doctorId,
        startsAt: { gte: dayStart, lte: dayEnd },
        status: { in: [...ACTIVE_STATUSES, "COMPLETED"] },
      },
      include: { patient: true, department: { select: { id: true, name: true } }, queueEntry: true },
      orderBy: { startsAt: "asc" },
    }),
    Promise.resolve(doctor.departments.map(({ department }) => department)),
    prisma.department.findMany({ where: { active: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.notification.findMany({ where: { userId: ctx.user.id }, orderBy: { createdAt: "desc" }, take: 3 }),
  ]);

  const waitingPatients = todaysAppointments.filter((row) => row.status === "CHECKED_IN");
  const inConsultation = todaysAppointments.filter((row) => row.status === "IN_CONSULTATION");
  const completedToday = todaysAppointments.filter((row) => row.status === "COMPLETED");
  const activeQueue = todaysAppointments.filter((row) => ACTIVE_STATUSES.includes(row.status as (typeof ACTIVE_STATUSES)[number]));

  const queueRows = sortBySeverity(
    activeQueue.map((row) => ({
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
    })),
  );

  const currentConsultation = inConsultation[0];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">
            {greeting(today.getHours())}, Dr. {ctx.user.displayName ?? ctx.user.email}
          </h1>
          <p className="text-sm text-slate-600">
            {today.toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
            {" · "}
            {departments.map((department) => department.name).join(", ") || "No department assigned"}
          </p>
        </div>
        <Link href="/profile" className="rounded-lg border border-teal-800 px-4 py-2 text-sm font-medium text-teal-800 focus:outline-none focus:ring-2 focus:ring-teal-700">
          Edit professional profile
        </Link>
      </div>

      <section aria-labelledby="overview-heading" className="grid gap-4 sm:grid-cols-4">
        <h2 id="overview-heading" className="sr-only">
          Today&apos;s overview
        </h2>
        <div className="rounded-2xl bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-600">Today&apos;s appointments</p>
          <p className="mt-2 text-3xl font-semibold">{todaysAppointments.length}</p>
        </div>
        <div className="rounded-2xl bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-600">Waiting patients</p>
          <p className="mt-2 text-3xl font-semibold text-amber-700">{waitingPatients.length}</p>
        </div>
        <div className="rounded-2xl bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-600">In consultation</p>
          <p className="mt-2 text-3xl font-semibold text-teal-800">{inConsultation.length}</p>
        </div>
        <div className="rounded-2xl bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-600">Completed today</p>
          <p className="mt-2 text-3xl font-semibold text-emerald-700">{completedToday.length}</p>
        </div>
      </section>

      <section className="rounded-2xl border border-(--line) bg-white p-6" aria-labelledby="doctor-notifications-heading">
        <div className="flex items-center justify-between gap-3">
          <h2 id="doctor-notifications-heading" className="font-semibold">Recent notifications</h2>
          <Link href="/notifications" className="min-h-11 inline-flex items-center text-sm font-semibold text-teal-800">View all</Link>
        </div>
        {recentNotifications.length === 0 ? (
          <p className="mt-2 text-sm text-slate-600">No notifications yet.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {recentNotifications.map((row) => (
              <li key={row.id} className={`rounded-lg p-3 text-sm ${row.readAt ? "bg-slate-50 text-slate-600" : "bg-teal-50 text-teal-900"}`}>
                {row.templateKey.replaceAll("_", " ").toLowerCase()} · {row.createdAt.toLocaleString()}
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        <section aria-labelledby="queue-heading" className="space-y-4 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 id="queue-heading" className="text-lg font-semibold">
              Today&apos;s queue
            </h2>
            <span className="text-sm text-slate-600">{activeQueue.length} patients</span>
          </div>
          <p className="text-sm text-slate-600">Ordered by severity and wait time — emergencies and the longest-waiting patients rise to the top.</p>
          <DoctorQueue appointments={queueRows} departments={allDepartments} activeConsultationId={currentConsultation?.id ?? null} />
        </section>

        <div className="space-y-6">
          <section aria-labelledby="current-consultation-heading" className="rounded-2xl bg-white p-5 shadow-sm">
            <h2 id="current-consultation-heading" className="font-semibold">
              Current consultation
            </h2>
            {currentConsultation ? (
              <div className="mt-3 text-sm">
                <p className="font-medium">
                  {currentConsultation.patient.givenName} {currentConsultation.patient.familyName}
                </p>
                <p className="text-slate-600">
                  {currentConsultation.visitType.replaceAll("_", " ").toLowerCase()} · started{" "}
                  {new Date(currentConsultation.startsAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                </p>
              </div>
            ) : (
              <p className="mt-3 text-sm text-slate-600">No active consultation.</p>
            )}
          </section>

          <section aria-labelledby="completed-today-heading" className="rounded-2xl bg-white p-5 shadow-sm">
            <h2 id="completed-today-heading" className="font-semibold">
              Completed today
            </h2>
            <ul className="mt-3 space-y-2 text-sm">
              {completedToday.map((row) => (
                <li key={row.id} className="flex items-center justify-between">
                  <span>
                    {row.patient.givenName} {row.patient.familyName}
                  </span>
                  <span className="text-slate-500">{new Date(row.startsAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                </li>
              ))}
              {!completedToday.length ? <li className="text-slate-600">Nothing completed yet today.</li> : null}
            </ul>
          </section>

          <nav aria-label="Doctor tools" className="grid gap-3">
            <Link href="/doctor/availability" className="rounded-2xl border border-(--line) bg-white p-5 shadow-sm focus:outline-none focus:ring-2 focus:ring-teal-700">
              <h2 className="font-semibold">Manage availability</h2>
              <p className="mt-1 text-sm text-slate-600">Define recurring hours patients can book.</p>
            </Link>
            <Link href="/doctor/appointments" className="rounded-2xl border border-(--line) bg-white p-5 shadow-sm focus:outline-none focus:ring-2 focus:ring-teal-700">
              <h2 className="font-semibold">Full appointment list</h2>
              <p className="mt-1 text-sm text-slate-600">Review upcoming and past consultations.</p>
            </Link>
          </nav>
        </div>
      </div>
    </div>
  );
}
