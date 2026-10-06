import Link from "next/link";
import { requireDoctorContext } from "@/src/server/auth/require-user";
import { prisma } from "@/src/server/db";
import { PageHeader, Pill, ui } from "@/src/components/ui";

export const dynamic = "force-dynamic";

export default async function DoctorConsultationsPage() {
  const ctx = await requireDoctorContext();
  const visits = await prisma.appointment.findMany({
    where: { doctorId: ctx.doctorId, status: { in: ["IN_CONSULTATION", "COMPLETED"] } },
    orderBy: { startsAt: "desc" },
    take: 50,
    select: {
      id: true,
      startsAt: true,
      status: true,
      visitType: true,
      patient: { select: { givenName: true, familyName: true, medicalRecordNo: true } },
      consultationNoteRecord: { select: { status: true } },
    },
  });

  return (
    <>
      <PageHeader eyebrow="Doctor portal" title="Consultations" description="Write, edit and share visit notes, prescriptions and precautions with your patients." />
      {visits.length === 0 ? <p className={`${ui.card} p-5 text-sm text-slate-600`}>No consultations yet.</p> : null}
      <ul className="space-y-3">
        {visits.map((visit) => {
          const noteStatus = visit.consultationNoteRecord?.status;
          const name = `${visit.patient.givenName} ${visit.patient.familyName}`;
          return (
            <li key={visit.id} className={`${ui.card} flex flex-wrap items-center justify-between gap-3 p-4`}>
              <div className="min-w-0">
                <p className="font-semibold text-slate-900">{name}</p>
                <p className="text-sm text-slate-600">
                  {visit.patient.medicalRecordNo} · {visit.startsAt.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kathmandu" })}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Pill tone={visit.status === "COMPLETED" ? "green" : "teal"}>{visit.status === "COMPLETED" ? "Completed" : "In consultation"}</Pill>
                  <Pill tone={noteStatus === "FINALIZED" ? "green" : noteStatus === "DRAFT" ? "amber" : "red"}>
                    {noteStatus === "FINALIZED" ? "Note shared" : noteStatus === "DRAFT" ? "Note draft" : "Note pending"}
                  </Pill>
                </div>
              </div>
              <Link href={`/doctor/consultations/${visit.id}`} className={ui.primary} aria-label={`${noteStatus ? "Edit" : "Add"} note for ${name}`}>
                {noteStatus ? "Edit note" : "Add note"}
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}
