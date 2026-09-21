import { notFound } from "next/navigation";
import { requireUserContext } from "@/src/server/auth/require-user";
import { prisma } from "@/src/server/db";
import { StatusBadge } from "@/src/components/status-badge";
import { formatMoney, formatWhen } from "@/src/lib/api";
import { AppointmentActions } from "@/src/components/appointment-actions";
import { PatientProfileCard } from "@/src/components/patient-profile-card";

export default async function AppointmentDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ appointmentId: string }>;
  searchParams: Promise<{ paid?: string }>;
}) {
  const ctx = await requireUserContext();
  const { appointmentId } = await params;
  const { paid } = await searchParams;
  const appointment = await prisma.appointment.findUnique({
    where: { id: appointmentId },
    include: {
      doctor: { include: { user: true } },
      department: true,
      payments: true,
      patient: true,
      transferOffers: { where: { status: "OFFERED" } },
    },
  });
  if (!appointment) notFound();
  const isOwner = ctx.user.patient?.id === appointment.patientId;
  const isAssignedDoctor = ctx.user.doctor?.id === appointment.doctorId;
  const isStaff = ctx.roleCodes.some((code) => ["ADMIN", "SUPERADMIN", "RECEPTIONIST"].includes(code));
  if (!isOwner && !isAssignedDoctor && !isStaff) notFound();
  const symptoms =
    appointment.intakeAnswers && typeof appointment.intakeAnswers === "object" && "symptoms" in appointment.intakeAnswers
      ? String((appointment.intakeAnswers as { symptoms?: unknown }).symptoms ?? "")
      : null;

  return (
    <div className="space-y-6">
      {isOwner && paid === "1" && appointment.status === "CONFIRMED" ? (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5" role="status">
          <p className="font-semibold text-emerald-900">✅ Payment received — your appointment is confirmed.</p>
          <p className="mt-1 text-sm text-emerald-800">
            A confirmation has been recorded under reference <strong>{appointment.publicReference}</strong>. Please arrive a few
            minutes early and bring a valid photo ID.
          </p>
        </div>
      ) : null}
      {isOwner && paid === "0" ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5" role="status">
          <p className="font-semibold text-amber-900">Payment was not completed.</p>
          <p className="mt-1 text-sm text-amber-800">
            Your slot is still held until it expires. You can retry payment from this page.
          </p>
        </div>
      ) : null}
      <div className="rounded-2xl border border-(--line) bg-white p-6">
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
      {appointment.reason || symptoms ? (
        <div className="rounded-2xl border border-(--line) bg-white p-6">
          <h2 className="font-semibold">Reason for visit</h2>
          {appointment.reason ? <p className="mt-2 text-sm text-slate-700">{appointment.reason}</p> : null}
          {symptoms ? (
            <div className="mt-3">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Symptoms described by patient</h3>
              <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{symptoms}</p>
            </div>
          ) : null}
        </div>
      ) : null}
      {appointment.consultationNote ? (
        <div className="rounded-2xl border border-(--line) bg-white p-6">
          <h2 className="font-semibold">Consultation note</h2>
          <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">{appointment.consultationNote}</p>
        </div>
      ) : null}
      {isAssignedDoctor || isStaff ? (
        <PatientProfileCard
          patient={{
            medicalRecordNo: appointment.patient.medicalRecordNo,
            givenName: appointment.patient.givenName,
            familyName: appointment.patient.familyName,
            dateOfBirth: appointment.patient.dateOfBirth?.toISOString() ?? null,
            gender: appointment.patient.gender,
            bloodGroup: appointment.patient.bloodGroup,
            phoneE164: appointment.patient.phoneE164,
            addressLine1: appointment.patient.addressLine1,
            addressLine2: appointment.patient.addressLine2,
            city: appointment.patient.city,
            stateProvince: appointment.patient.stateProvince,
            postalCode: appointment.patient.postalCode,
            country: appointment.patient.country,
            emergencyContactName: appointment.patient.emergencyContactName,
            emergencyContactPhone: appointment.patient.emergencyContactPhone,
            emergencyContactRelation: appointment.patient.emergencyContactRelation,
            allergies: appointment.patient.allergies,
            chronicConditions: appointment.patient.chronicConditions,
            currentMedications: appointment.patient.currentMedications,
            insuranceProvider: appointment.patient.insuranceProvider,
            insurancePolicyNo: appointment.patient.insurancePolicyNo,
          }}
        />
      ) : null}
      {isOwner ? (
        <AppointmentActions
          appointmentId={appointment.id}
          status={appointment.status}
          consultationFeeMinor={appointment.consultationFeeMinor}
          feeCurrency={appointment.feeCurrency}
          offers={appointment.transferOffers.map((offer) => ({
            id: offer.id,
            proposedStartsAt: offer.proposedStartsAt.toISOString(),
          }))}
        />
      ) : null}
    </div>
  );
}
