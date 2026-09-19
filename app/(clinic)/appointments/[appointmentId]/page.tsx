import { notFound } from "next/navigation";
import { requireUserContext } from "@/src/server/auth/require-user";
import { prisma } from "@/src/server/db";
import { StatusBadge } from "@/src/components/status-badge";
import { formatMoney, formatWhen } from "@/src/lib/api";
import { AppointmentActions } from "@/src/components/appointment-actions";

export default async function AppointmentDetailPage({
  params,
}: {
  params: Promise<{ appointmentId: string }>;
}) {
  const ctx = await requireUserContext();
  const { appointmentId } = await params;
  const appointment = await prisma.appointment.findUnique({
    where: { id: appointmentId },
    include: {
      doctor: { include: { user: true } },
      department: true,
      payments: true,
      transferOffers: { where: { status: "OFFERED" } },
    },
  });
  if (!appointment) notFound();
  const isOwner = ctx.user.patient?.id === appointment.patientId;
  const isAssignedDoctor = ctx.user.doctor?.id === appointment.doctorId;
  const isStaff = ctx.roleCodes.some((code) => ["ADMIN", "SUPERADMIN", "RECEPTIONIST"].includes(code));
  if (!isOwner && !isAssignedDoctor && !isStaff) notFound();

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[var(--line)] bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold">{appointment.publicReference}</h1>
            <p className="text-slate-600">
              {appointment.department.name} with {appointment.doctor.user.displayName}
            </p>
          </div>
          <StatusBadge status={appointment.status} />
        </div>
        <dl className="mt-6 grid gap-3 text-sm md:grid-cols-2">
          <div>
            <dt className="text-slate-500">Starts</dt>
            <dd>{formatWhen(appointment.startsAt.toISOString())}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Duration</dt>
            <dd>{appointment.estimatedMinutes} minutes</dd>
          </div>
          <div>
            <dt className="text-slate-500">Fee</dt>
            <dd>{formatMoney(appointment.consultationFeeMinor, appointment.feeCurrency)}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Visit</dt>
            <dd>
              {appointment.visitType} · {appointment.priority}
            </dd>
          </div>
          {appointment.checkedInAt ? (
            <div>
              <dt className="text-slate-500">Checked in</dt>
              <dd>{formatWhen(appointment.checkedInAt.toISOString())}</dd>
            </div>
          ) : null}
          {appointment.checkedOutAt ? (
            <div>
              <dt className="text-slate-500">Checked out</dt>
              <dd>{formatWhen(appointment.checkedOutAt.toISOString())}</dd>
            </div>
          ) : null}
        </dl>
      </div>
      {appointment.consultationNote ? (
        <div className="rounded-2xl border border-[var(--line)] bg-white p-6">
          <h2 className="font-semibold">Consultation note</h2>
          <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">{appointment.consultationNote}</p>
        </div>
      ) : null}
      {isOwner ? (
        <AppointmentActions
          appointmentId={appointment.id}
          status={appointment.status}
          offers={appointment.transferOffers.map((offer) => ({
            id: offer.id,
            proposedStartsAt: offer.proposedStartsAt.toISOString(),
          }))}
        />
      ) : null}
    </div>
  );
}
