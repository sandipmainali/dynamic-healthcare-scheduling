"use client";

import { useEffect, useState } from "react";

type Duration = { visitType: string; minMinutes: number; maxMinutes: number; defaultMinutes: number; isCustom: boolean };

const VISIT_TYPE_LABELS: Record<string, string> = {
  NEW: "New consultation",
  FOLLOW_UP: "Follow-up",
  TELEHEALTH: "Telehealth",
  PROCEDURE: "Procedure",
  ROUTINE_CHECKUP: "Routine checkup",
  WALK_IN: "Walk-in",
};

/**
 * Lets doctors configure the base duration for each visit type. Age and priority policy
 * adjustments are applied after these base bounds.
 */
export function VisitDurationEditor() {
  const [durations, setDurations] = useState<Duration[]>([]);
  const [drafts, setDrafts] = useState<Record<string, { minMinutes: string; maxMinutes: string; defaultMinutes: string }>>({});
  const [message, setMessage] = useState("Loading reserved-slot durations...");
  const [savingType, setSavingType] = useState<string | null>(null);

  async function load() {
    const response = await fetch("/api/v1/me/doctor/visit-durations");
    const body = await response.json();
    if (!response.ok) throw new Error(body.error ?? "Unable to load durations");
    setDurations(body.durations);
    setDrafts(
      Object.fromEntries(
        (body.durations as Duration[]).map((row) => [
          row.visitType,
          { minMinutes: String(row.minMinutes), maxMinutes: String(row.maxMinutes), defaultMinutes: String(row.defaultMinutes) },
        ]),
      ),
    );
    setMessage("");
  }

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() =>
      load().catch((error: Error) => {
        if (active) setMessage(error.message);
      }),
    );
    return () => {
      active = false;
    };
  }, []);

  async function save(visitType: string) {
    const draft = drafts[visitType];
    setSavingType(visitType);
    setMessage("Saving...");
    const response = await fetch("/api/v1/me/doctor/visit-durations", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        visitType,
        minMinutes: Number(draft.minMinutes),
        maxMinutes: Number(draft.maxMinutes),
        defaultMinutes: Number(draft.defaultMinutes),
      }),
    });
    const body = await response.json().catch(() => ({}));
    setSavingType(null);
    if (!response.ok) {
      setMessage(body.error ?? "Unable to save duration");
      return;
    }
    setMessage(`${VISIT_TYPE_LABELS[visitType] ?? visitType} duration saved.`);
    await load();
  }

  return (
    <div className="space-y-4">
      <p role="status" aria-live="polite" className="text-sm text-slate-600">
        {message}
      </p>
      <p className="text-sm text-slate-600">
        These are base durations. Patients aged 65 or older receive 15 additional minutes. Triage priority affects queue order and does not change reserved duration.
      </p>
      <div className="overflow-x-auto rounded-2xl bg-white shadow-sm">
        <table className="w-full min-w-130 text-left text-sm">
          <caption className="sr-only">Base appointment durations by visit type</caption>
          <thead>
            <tr className="border-b border-(--line) text-slate-500">
              <th scope="col" className="px-4 py-3 font-medium">
                Visit type
              </th>
              <th scope="col" className="px-4 py-3 font-medium">
                Min (min)
              </th>
              <th scope="col" className="px-4 py-3 font-medium">
                Default (min)
              </th>
              <th scope="col" className="px-4 py-3 font-medium">
                Max (min)
              </th>
              <th scope="col" className="px-4 py-3 font-medium">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {durations.map((row) => {
              const draft = drafts[row.visitType] ?? { minMinutes: "", maxMinutes: "", defaultMinutes: "" };
              const label = VISIT_TYPE_LABELS[row.visitType] ?? row.visitType;
              return (
                <tr key={row.visitType} className="border-b border-(--line) last:border-0">
                  <th scope="row" className="px-4 py-3 font-medium">
                    {label}
                    {!row.isCustom ? <span className="ml-2 text-xs font-normal text-slate-400">(clinic default)</span> : null}
                  </th>
                  <td className="px-4 py-2">
                    <label className="sr-only" htmlFor={`min-${row.visitType}`}>
                      Minimum minutes for {label}
                    </label>
                    <input
                      id={`min-${row.visitType}`}
                      type="number"
                      min={5}
                      max={240}
                      value={draft.minMinutes}
                      onChange={(event) => setDrafts({ ...drafts, [row.visitType]: { ...draft, minMinutes: event.target.value } })}
                      className="w-20 rounded-lg border px-2 py-1"
                    />
                  </td>
                  <td className="px-4 py-2">
                    <label className="sr-only" htmlFor={`default-${row.visitType}`}>
                      Default minutes for {label}
                    </label>
                    <input
                      id={`default-${row.visitType}`}
                      type="number"
                      min={5}
                      max={240}
                      value={draft.defaultMinutes}
                      onChange={(event) => setDrafts({ ...drafts, [row.visitType]: { ...draft, defaultMinutes: event.target.value } })}
                      className="w-20 rounded-lg border px-2 py-1"
                    />
                  </td>
                  <td className="px-4 py-2">
                    <label className="sr-only" htmlFor={`max-${row.visitType}`}>
                      Maximum minutes for {label}
                    </label>
                    <input
                      id={`max-${row.visitType}`}
                      type="number"
                      min={5}
                      max={240}
                      value={draft.maxMinutes}
                      onChange={(event) => setDrafts({ ...drafts, [row.visitType]: { ...draft, maxMinutes: event.target.value } })}
                      className="w-20 rounded-lg border px-2 py-1"
                    />
                  </td>
                  <td className="px-4 py-2 text-right">
                    <button
                      type="button"
                      disabled={savingType === row.visitType}
                      onClick={() => void save(row.visitType)}
                      className="rounded-lg bg-teal-800 px-3 py-1.5 text-sm text-white disabled:opacity-60"
                    >
                      Save
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
