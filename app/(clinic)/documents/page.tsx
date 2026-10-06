import Link from "next/link";
import { requirePatientContext } from "@/src/server/auth/require-user";
import { prisma } from "@/src/server/db";
import { DocumentList } from "@/src/components/document-list";
import { PageHeader, ui } from "@/src/components/ui";
import { MedicalDocumentService } from "@/src/server/services/medical-document-service";

export const dynamic = "force-dynamic";

export default async function PatientDocumentsPage() {
  const ctx = await requirePatientContext();
  const documents = await new MedicalDocumentService(prisma).listForPatient(ctx.patientId);
  const unshared = documents.filter((doc) => !doc.appointmentId);
  const grouped = new Map<string, typeof documents>();
  for (const doc of documents.filter((item) => item.appointmentId)) {
    const key = doc.appointment?.publicReference ?? "Appointment";
    grouped.set(key, [...(grouped.get(key) ?? []), doc]);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Documents"
        description="Medical documents you attached while booking. Only the doctor on that appointment can open them."
        actions={<Link href="/book" className={ui.primary}>Book with documents</Link>}
      />
      {documents.length === 0 ? <p className={`${ui.card} p-6 text-sm text-slate-700`}>No documents yet. You can attach a PDF or images during the Patient info step of a booking.</p> : null}
      {[...grouped.entries()].map(([reference, rows]) => (
        <div key={reference} className={`${ui.card} p-5`}>
          <DocumentList documents={rows} title={`Shared for appointment ${reference}`} />
        </div>
      ))}
      {unshared.length ? (
        <div className={`${ui.card} p-5`}>
          <DocumentList documents={unshared} title="Uploaded but not yet attached to a booking" />
        </div>
      ) : null}
    </div>
  );
}
