"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/src/lib/api";

const STATUSES = ["AVAILABLE", "BUSY", "EMERGENCY", "UNAVAILABLE"] as const;

const toneByStatus: Record<(typeof STATUSES)[number], string> = {
  AVAILABLE: "bg-emerald-700 text-white",
  BUSY: "bg-amber-700 text-white",
  EMERGENCY: "bg-rose-700 text-white",
  UNAVAILABLE: "bg-slate-600 text-white",
};

/**
 * Single source of truth for a doctor's clinical status. Mounted once in the doctor section
 * layout (topbar) so every page shares the same control. Switching to EMERGENCY or UNAVAILABLE
 * triggers the server-side transfer sweep (DoctorStatusService.offerTransfers): every upcoming
 * or waiting patient for this doctor is offered to an available colleague in the same
 * department, or refund/reschedule if nobody is free, and is notified in-app immediately.
 */
export function ClinicalStatusToggle({ doctorId, initialStatus }: { doctorId: string; initialStatus: string }) {
  const router = useRouter();
  const [status, setStatus] = useState(initialStatus);
  const [pending, setPending] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function setClinicalStatus(next: (typeof STATUSES)[number]) {
    if (next === status) return;
    setPending(next);
    setError(null);
    setMessage(null);
    try {
      const result = await api<{ offersCreated?: number }>(`/api/v1/doctors/${doctorId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ clinicalStatus: next }),
      });
      setStatus(next);
      if ((next === "EMERGENCY" || next === "UNAVAILABLE") && typeof result.offersCreated === "number") {
        setMessage(
          result.offersCreated > 0
            ? `${result.offersCreated} patient(s) offered a transfer to an available colleague.`
            : "No colleague was free right now; affected patients were offered a refund or reschedule.",
        );
      }
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update status");
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <div role="group" aria-label="Clinical status" className="flex overflow-hidden rounded-full border border-(--line) bg-white p-1 text-sm">
        {STATUSES.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={status === option}
            disabled={pending !== null}
            onClick={() => void setClinicalStatus(option)}
            className={`rounded-full px-3 py-1.5 font-medium capitalize transition disabled:opacity-60 ${
              status === option ? toneByStatus[option] : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            {pending === option ? "Updating…" : option.charAt(0) + option.slice(1).toLowerCase()}
          </button>
        ))}
      </div>
      {message ? <p role="status" className="max-w-xs text-right text-xs text-teal-800">{message}</p> : null}
      {error ? <p role="alert" className="max-w-xs text-right text-xs text-rose-700">{error}</p> : null}
    </div>
  );
}
