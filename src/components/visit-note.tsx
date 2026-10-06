import { Pill } from "@/src/components/ui";

export type VisitNoteData = {
  chiefComplaint: string | null;
  findings: string | null;
  diagnosis: string | null;
  treatmentPlan: string | null;
  medications: string | null;
  precautions: string | null;
  followUp: string | null;
  finalizedAt: Date | null;
};

const sections: [keyof VisitNoteData, string][] = [
  ["chiefComplaint", "Reason for visit"],
  ["findings", "Findings"],
  ["diagnosis", "Diagnosis"],
  ["treatmentPlan", "Treatment plan"],
  ["medications", "Prescription / medication"],
  ["precautions", "Precautions and advice"],
  ["followUp", "Follow-up"],
];

export function VisitNote({ note, headingLevel = "h2" }: { note: VisitNoteData; headingLevel?: "h2" | "h3" }) {
  const Heading = headingLevel;
  return (
    <div className="space-y-4">
      {note.finalizedAt ? (
        <Pill tone="green">Shared {note.finalizedAt.toLocaleDateString("en-GB", { dateStyle: "medium", timeZone: "Asia/Kathmandu" })}</Pill>
      ) : null}
      <dl className="space-y-4">
        {sections.map(([key, label]) =>
          note[key] ? (
            <div key={key}>
              <dt><Heading className="text-sm font-semibold text-slate-800">{label}</Heading></dt>
              <dd className="mt-1 whitespace-pre-wrap text-sm text-slate-900">{String(note[key])}</dd>
            </div>
          ) : null,
        )}
      </dl>
    </div>
  );
}
