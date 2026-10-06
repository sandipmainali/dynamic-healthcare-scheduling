"use client";

import { useState } from "react";
import { Alert, Pill, ui } from "@/src/components/ui";

export type NoteValues = {
  chiefComplaint: string;
  findings: string;
  diagnosis: string;
  treatmentPlan: string;
  medications: string;
  precautions: string;
  followUp: string;
  privateNotes: string;
};

const fields: { key: keyof NoteValues; label: string; hint?: string; rows: number }[] = [
  { key: "chiefComplaint", label: "Reason for visit", rows: 2 },
  { key: "findings", label: "Clinical findings", rows: 4 },
  { key: "diagnosis", label: "Diagnosis", rows: 2 },
  { key: "treatmentPlan", label: "Treatment plan", rows: 4 },
  { key: "medications", label: "Prescription / medication", hint: "Drug, dose, frequency and duration.", rows: 4 },
  { key: "precautions", label: "Precautions and advice", hint: "Shown to the patient.", rows: 3 },
  { key: "followUp", label: "Follow-up", rows: 2 },
];

export function ConsultationNoteForm({
  appointmentId,
  initial,
  initialStatus,
}: {
  appointmentId: string;
  initial: NoteValues;
  initialStatus: "NONE" | "DRAFT" | "FINALIZED";
}) {
  const [values, setValues] = useState(initial);
  const [status, setStatus] = useState(initialStatus);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  async function submit(action: "SAVE_DRAFT" | "FINALIZE") {
    setBusy(true);
    setFeedback(null);
    try {
      const response = await fetch(`/api/v1/me/doctor/appointments/${appointmentId}/note`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action, ...values }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Unable to save note");
      setStatus(body.note.status);
      setFeedback({ kind: "success", text: action === "FINALIZE" ? "Note saved and shared with the patient." : "Draft saved. The patient cannot see it yet." });
    } catch (error) {
      setFeedback({ kind: "error", text: error instanceof Error ? error.message : "Unable to save note" });
    } finally {
      setBusy(false);
    }
  }

  const shared = status === "FINALIZED";
  return (
    <form onSubmit={(event) => event.preventDefault()} className={`${ui.card} space-y-5 p-5 sm:p-6`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-slate-900">Consultation note</h2>
        <Pill tone={shared ? "green" : status === "DRAFT" ? "amber" : "slate"}>{shared ? "Shared with patient" : status === "DRAFT" ? "Draft" : "Not started"}</Pill>
      </div>
      {fields.map((field) => (
        <div key={field.key}>
          <label htmlFor={`note-${field.key}`} className={ui.label}>{field.label}</label>
          <textarea
            id={`note-${field.key}`}
            rows={field.rows}
            value={values[field.key]}
            aria-describedby={field.hint ? `note-${field.key}-hint` : undefined}
            onChange={(event) => setValues({ ...values, [field.key]: event.target.value })}
            className={`${ui.input} mt-1`}
          />
          {field.hint ? <p id={`note-${field.key}-hint`} className={ui.hint}>{field.hint}</p> : null}
        </div>
      ))}
      <div className="rounded-lg border border-slate-300 bg-slate-50 p-4">
        <label htmlFor="note-privateNotes" className={ui.label}>Private clinical notes (never shown to the patient)</label>
        <textarea id="note-privateNotes" rows={3} value={values.privateNotes} onChange={(event) => setValues({ ...values, privateNotes: event.target.value })} className={`${ui.input} mt-1`} />
      </div>
      <div aria-live="polite">{feedback ? <Alert kind={feedback.kind}>{feedback.text}</Alert> : null}</div>
      <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
        {!shared ? (
          <button type="button" disabled={busy} onClick={() => void submit("SAVE_DRAFT")} className={ui.secondary}>Save draft</button>
        ) : null}
        <button type="button" disabled={busy} onClick={() => void submit("FINALIZE")} className={ui.primary}>
          {shared ? "Update & share" : "Finalize & share with patient"}
        </button>
      </div>
    </form>
  );
}
