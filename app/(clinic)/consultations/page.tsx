import Link from "next/link";
import { requirePatientContext } from "@/src/server/auth/require-user";
import { prisma } from "@/src/server/db";
import { ConsultationNoteService } from "@/src/server/services/consultation-note-service";
import { PageHeader, ui } from "@/src/components/ui";
import { VisitNote } from "@/src/components/visit-note";

export const dynamic = "force-dynamic";

export default async function PatientConsultationsPage() {
  const ctx = await requirePatientContext();
  const notes = await new ConsultationNoteService(prisma).listForPatient(ctx.patientId);

  return (
    <div className="space-y-6">
      <PageHeader title="Visit notes" description="Notes, prescriptions and advice your doctors have shared with you. Only you can see these." />
      {notes.length === 0 ? (
        <p className={`${ui.card} p-5 text-sm text-slate-600`}>No visit notes have been shared yet. They appear here after your doctor completes your consultation.</p>
      ) : null}
      <ul className="space-y-4">
        {notes.map((note) => (
          <li key={note.id}>
            <article className={`${ui.card} p-5 sm:p-6`} aria-labelledby={`note-${note.id}`}>
              <header className="mb-4 flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 id={`note-${note.id}`} className="text-lg font-semibold text-slate-900">
                    {note.appointment.department.name} with {note.appointment.doctor.user.displayName ?? "your doctor"}
                  </h2>
                  <p className="text-sm text-slate-600">
                    {note.appointment.startsAt.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kathmandu" })} · {note.appointment.publicReference}
                  </p>
                </div>
                <Link href={`/appointments/${note.appointmentId}`} className={ui.secondary}>View appointment</Link>
              </header>
              <VisitNote note={note} headingLevel="h3" />
            </article>
          </li>
        ))}
      </ul>
    </div>
  );
}
