"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/src/lib/api";

export function DoctorBoard({
  doctorId,
  clinicalStatus,
  appointments,
}: {
  doctorId: string;
  clinicalStatus: string;
  appointments: Array<{
    id: string;
    reference: string;
    status: string;
    startsAt: string;
    patientName: string;
    visitType: string;
  }>;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState("");

  async function setStatus(clinicalStatusValue: string) {
    setError(null);
    try {
      await api(`/api/v1/doctors/${doctorId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ clinicalStatus: clinicalStatusValue }),
      });
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Status update failed");
    }
  }

  async function consult(appointmentId: string, action: "START" | "COMPLETE") {
    setError(null);
    try {
      await api(`/api/v1/me/doctor/appointments/${appointmentId}/consult`, {
        method: "PATCH",
        body: JSON.stringify({ action, note: note || undefined }),
      });
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Consultation update failed");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {["AVAILABLE", "BUSY", "UNAVAILABLE", "EMERGENCY"].map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => void setStatus(status)}
            className={`rounded-lg px-3 py-2 text-sm ${clinicalStatus === status ? "bg-teal-800 text-white" : "border border-[var(--line)] bg-white"}`}
          >
            {status}
          </button>
        ))}
      </div>
      {error ? <p className="text-sm text-rose-700">{error}</p> : null}
      <label className="block text-sm">
        Consultation note
        <textarea value={note} onChange={(event) => setNote(event.target.value)} className="mt-1 w-full rounded-lg border border-[var(--line)] px-3 py-2" rows={3} />
      </label>
      <ul className="space-y-3">
        {appointments.map((row) => (
          <li key={row.id} className="rounded-2xl border border-[var(--line)] bg-white p-5">
            <div className="font-medium">{row.patientName}</div>
            <div className="text-sm text-slate-600">
              {row.reference} · {row.visitType} · {row.status}
            </div>
            <div className="mt-3 flex gap-2">
              <button type="button" onClick={() => void consult(row.id, "START")} className="rounded-lg border px-3 py-1.5 text-sm">
                Start
              </button>
              <button type="button" onClick={() => void consult(row.id, "COMPLETE")} className="rounded-lg bg-teal-800 px-3 py-1.5 text-sm text-white">
                Complete
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
