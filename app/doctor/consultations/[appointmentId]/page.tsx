import Link from "next/link";
import { notFound } from "next/navigation";
import { requireDoctorContext } from "@/src/server/auth/require-user";
import { prisma } from "@/src/server/db";
import { ConsultationNoteForm } from "@/src/components/consultation-note-form";
import { DocumentList } from "@/src/components/document-list";
import { MedicalDocumentService } from "@/src/server/services/medical-document-service";
import { Alert, PageHeader, ui } from "@/src/components/ui";

export const dynamic = "force-dynamic";

export default async function ConsultationNotePage({ params }: { params: Promise<{ appointmentId: string }> }) {
  const ctx = await requireDoctorContext();
  const { appointmentId } = await params;
  const appointment = await prisma.appointment.findFirst({
    where: { id: appointmentId, doctorId: ctx.doctorId },
    include: { patient: true, consultationNoteRecord: true, department: { select: { name: true } } },
  });
  if (!appointment) notFound();

  const documents = await new MedicalDocumentService(prisma).listForAppointment(appointment.id);
  const note = appointment.consultationNoteRecord;
  const patient = appointment.patient;
  const canWrite = appointment.status === "IN_CONSULTATION" || appointment.status === "COMPLETED";
  const context: [string, string | null][] = [
    ["Allergies", patient.allergies],
    ["Chronic conditions", patient.chronicConditions],
    ["Current medications", patient.currentMedications],
  ];

  return (
    <>
      <PageHeader
        eyebrow="Consultation note"
        title={`${patient.givenName} ${patient.familyName}`}
        description={`${patient.medicalRecordNo} · ${appointment.department.name} · ${appointment.startsAt.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kathmandu" })}`}
        actions={<Link href="/doctor/consultations" className={ui.secondary}>Back to consultations</Link>}
      />
      <div className="grid gap-6 lg:grid-cols-3">
        <section aria-labelledby="context-heading" className={`${ui.card} space-y-3 p-5 lg:self-start`}>
          <h2 id="context-heading" className="text-lg font-semibold text-slate-900">Patient context</h2>
          <dl className="space-y-3 text-sm">
            {context.map(([label, value]) => (
              <div key={label}>
                <dt className="font-medium text-slate-700">{label}</dt>
                <dd className="whitespace-pre-wrap text-slate-900">{value || "None recorded"}</dd>
              </div>
            ))}
            {appointment.reason ? (
              <div>
                <dt className="font-medium text-slate-700">Booking reason</dt>
                <dd className="whitespace-pre-wrap text-slate-900">{appointment.reason}</dd>
              </div>
            ) : null}
          </dl>
          <DocumentList documents={documents} />
        </section>
        <div className="lg:col-span-2">
          {canWrite ? (
            <ConsultationNoteForm
              appointmentId={appointment.id}
              initialStatus={note?.status ?? "NONE"}
              initial={{
                chiefComplaint: note?.chiefComplaint ?? appointment.reason ?? "",
                findings: note?.findings ?? "",
                diagnosis: note?.diagnosis ?? "",
                treatmentPlan: note?.treatmentPlan ?? "",
                medications: note?.medications ?? "",
                precautions: note?.precautions ?? "",
                followUp: note?.followUp ?? "",
                privateNotes: note?.privateNotes ?? "",
              }}
            />
          ) : (
            <Alert kind="info">Notes can be added once the consultation has started.</Alert>
          )}
        </div>
      </div>
    </>
  );
}
