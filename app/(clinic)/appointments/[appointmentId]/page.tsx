import { notFound } from "next/navigation";
import { requireUserContext } from "@/src/server/auth/require-user";
import { prisma } from "@/src/server/db";
import { StatusBadge } from "@/src/components/status-badge";
import { formatMoney, formatWhen } from "@/src/lib/api";
import { AppointmentActions } from "@/src/components/appointment-actions";
import { PatientProfileCard } from "@/src/components/patient-profile-card";
import { DocumentList } from "@/src/components/document-list";
import { MedicalDocumentService } from "@/src/server/services/medical-document-service";
import { VisitNote } from "@/src/components/visit-note";
import { patientVisibleNoteSelect } from "@/src/server/services/consultation-note-service";
import { StripePaymentReturn } from "@/src/components/stripe-payment-return";
import { EarlierAppointmentRequest } from "@/src/components/earlier-appointment-request";

export default async function AppointmentDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ appointmentId: string }>;
  searchParams: Promise<{ checkout?: "success" | "cancel"; payment?: "success" | "failed"; session_id?: string }>;
}) {
  const ctx = await requireUserContext();
  const { appointmentId } = await params;
  const { checkout, payment } = await searchParams;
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
  const isAssignedDoctor = ctx.roleCodes.includes("DOCTOR") && ctx.user.doctor?.id === appointment.doctorId;
  const isStaff = ctx.roleCodes.some((code) => ["ADMIN", "SUPERADMIN", "RECEPTIONIST"].includes(code));
  if (!isOwner && !isAssignedDoctor && !isStaff) notFound();
  const documents = isOwner || isAssignedDoctor ? await new MedicalDocumentService(prisma).listForAppointment(appointment.id) : [];
  const sharedNote = isOwner
    ? await prisma.consultationNote.findFirst({ where: { appointmentId: appointment.id, patientId: appointment.patientId, status: "FINALIZED" }, select: patientVisibleNoteSelect })
    : null;
  const symptoms =
    appointment.intakeAnswers && typeof appointment.intakeAnswers === "object" && "symptoms" in appointment.intakeAnswers
      ? String((appointment.intakeAnswers as { symptoms?: unknown }).symptoms ?? "")
      : null;
  const paidMinor = appointment.payments
    .filter((payment) => payment.status === "PAID")
    .reduce((sum, payment) => sum + payment.amountMinor, 0);
  const paymentStatus =
    paidMinor >= appointment.consultationFeeMinor
      ? "Paid"
      : appointment.payments.some((payment) => payment.status === "PENDING" || payment.status === "AUTHORIZED")
        ? "Awaiting payment"
        : "Payment due";

  return (
    <div className="space-y-6">
      {isOwner ? <StripePaymentReturn appointmentId={appointment.id} appointmentStatus={appointment.status} checkout={checkout} /> : null}
      {isOwner && payment === "success" ? (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5" role="status">
          <p className="font-semibold text-emerald-900">eSewa payment successful — your appointment is confirmed.</p>
          <p className="mt-1 text-sm text-emerald-800">Appointment number: <strong>{appointment.publicReference}</strong>. Keep this number for your records.</p>
        </div>
      ) : null}
      {isOwner && payment === "failed" ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5" role="alert">
          <p className="font-semibold text-rose-900">eSewa payment failed or was cancelled.</p>
          <p className="mt-1 text-sm text-rose-800">Your appointment was not confirmed. If the hold is still active, you can try again without creating a duplicate charge.</p>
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
            <dt className="text-slate-500">Payment</dt>
            <dd>{paymentStatus}{paidMinor > 0 ? ` · ${formatMoney(paidMinor, appointment.feeCurrency)} received` : ""}</dd>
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
      {isOwner && appointment.status === "CONFIRMED" && appointment.startsAt > new Date() ? (
        <EarlierAppointmentRequest
          appointmentId={appointment.id}
          doctorId={appointment.doctorId}
          departmentId={appointment.departmentId}
          visitType={appointment.visitType}
          startsAt={appointment.startsAt.toISOString()}
        />
      ) : null}
      {(isOwner || isAssignedDoctor) && (appointment.reason || symptoms) ? (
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
      {documents.length ? (
        <div className="rounded-2xl border border-(--line) bg-white p-6">
          <DocumentList documents={documents} title={isOwner ? "Documents you shared with your doctor" : "Documents shared by the patient"} />
        </div>
      ) : null}
      {isOwner && sharedNote ? (
        <section aria-labelledby="visit-note-heading" className="rounded-2xl border border-(--line) bg-white p-6">
          <h2 id="visit-note-heading" className="mb-4 font-semibold">Doctor&apos;s consultation note</h2>
          <VisitNote note={sharedNote} headingLevel="h3" />
        </section>
      ) : null}
      {isAssignedDoctor ? (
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
          doctorName={appointment.doctor.user.displayName ?? "your doctor"}
          departmentName={appointment.department.name}
          startsAt={appointment.startsAt.toISOString()}
          paidMinor={paidMinor}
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
