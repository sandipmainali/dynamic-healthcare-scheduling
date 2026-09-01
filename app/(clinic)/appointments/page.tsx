import Link from "next/link";
import { requirePatientContext } from "@/src/server/auth/require-user";
import { prisma } from "@/src/server/db";
import { StatusBadge } from "@/src/components/status-badge";
import { formatWhen } from "@/src/lib/api";

export default async function AppointmentsPage() {
  const patient = await requirePatientContext();
  const appointments = await prisma.appointment.findMany({
    where: { patientId: patient.patientId },
    include: { doctor: { include: { user: true } }, department: true },
    orderBy: { startsAt: "desc" },
    take: 50,
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Your appointments</h1>
        <Link href="/book" className="rounded-lg bg-teal-800 px-4 py-2 text-sm text-white">
          New booking
        </Link>
      </div>
      <ul className="space-y-3">
        {appointments.map((row) => (
          <li key={row.id} className="rounded-2xl border border-[var(--line)] bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="font-medium">{row.department.name}</div>
                <div className="text-sm text-slate-600">
                  {row.doctor.user.displayName} · {formatWhen(row.startsAt.toISOString())}
                </div>
              </div>
              <StatusBadge status={row.status} />
            </div>
            <Link href={`/appointments/${row.id}`} className="mt-3 inline-block text-sm text-teal-800">
              View {row.publicReference}
            </Link>
          </li>
        ))}
        {appointments.length === 0 ? <p className="text-slate-600">No appointments yet.</p> : null}
      </ul>
    </div>
  );
}
