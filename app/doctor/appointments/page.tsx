import { requireDoctorContext } from "@/src/server/auth/require-user";
import { prisma } from "@/src/server/db";
import { DoctorQueue } from "@/src/components/doctor-queue";
import { sortBySeverity } from "@/src/lib/queue";

export default async function DoctorAppointmentsPage() {
  const ctx = await requireDoctorContext();
  const lookbackCutoff = new Date(new Date().getTime() - 36 * 3600_000);
  const [appointments, departments] = await Promise.all([
    prisma.appointment.findMany({
      where: {
        doctorId: ctx.doctorId,
        status: { in: ["CONFIRMED", "CHECKED_IN", "IN_CONSULTATION", "PENDING_PAYMENT", "HELD"] },
        startsAt: { gte: lookbackCutoff },
      },
      include: { patient: true, department: { select: { id: true, name: true } }, queueEntry: true },
      orderBy: { startsAt: "asc" },
    }),
    prisma.department.findMany({ where: { active: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);

  const rows = sortBySeverity(
    appointments.map((row) => ({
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

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Appointments</h1>
        <p className="text-sm text-slate-600">Your upcoming and in-progress schedule, sorted by severity and wait time.</p>
      </div>
      <DoctorQueue appointments={rows} departments={departments} />
    </section>
  );
}
