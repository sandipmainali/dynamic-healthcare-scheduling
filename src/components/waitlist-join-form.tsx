"use client";

import { useState } from "react";

type Props = {
  doctorId: string;
  departmentId: string;
  visitType: string;
  defaultDate: string;
};

/**
 * Shown when a doctor has no open slots in the visible calendar window. Lets the patient join a
 * waiting list for a preferred date; they are notified automatically if a slot opens up.
 */
export function WaitlistJoinForm({ doctorId, departmentId, visitType, defaultDate }: Props) {
  const [preferredDate, setPreferredDate] = useState(defaultDate);
  const [status, setStatus] = useState<{ kind: "idle" | "pending" | "joined" | "error"; message: string }>({
    kind: "idle",
    message: "",
  });

  async function join(event: React.FormEvent) {
    event.preventDefault();
    setStatus({ kind: "pending", message: "Joining waiting list…" });
    try {
      const response = await fetch("/api/v1/waitlist", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ doctorId, departmentId, visitType, preferredDate }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error ?? "Unable to join the waiting list");
      setStatus({ kind: "joined", message: "You're on the waiting list. We'll notify you if a slot opens." });
    } catch (error) {
      setStatus({ kind: "error", message: error instanceof Error ? error.message : "Unable to join the waiting list" });
    }
  }

  if (status.kind === "joined") {
    return (
      <p role="status" aria-live="polite" className="rounded-xl border border-teal-200 bg-teal-50 p-4 text-sm text-teal-900">
        {status.message}
      </p>
    );
  }

  return (
    <form onSubmit={join} className="rounded-xl border border-amber-200 bg-amber-50 p-4" aria-labelledby="waitlist-heading">
      <h3 id="waitlist-heading" className="font-medium text-amber-900">
        No available slots
      </h3>
      <p className="mt-1 text-sm text-amber-800">
        No appointments are currently available on this doctor&apos;s calendar for the dates shown. Join for a preferred date and we&apos;ll notify you if a time opens.
      </p>
      <p className="mt-2 text-sm text-amber-800">
        You can have up to three active requests, with only one request per doctor and date.
      </p>
      <p className="mt-2 text-sm text-amber-900">
        A waiting list is not for urgent or emergency symptoms. If symptoms are severe or getting worse, seek emergency care now.
      </p>
      <div className="mt-3 flex flex-wrap items-end gap-3">
        <label className="text-sm font-medium text-amber-900">
          Preferred date
          <input
            type="date"
            required
            min={new Date().toISOString().slice(0, 10)}
            value={preferredDate}
            onChange={(event) => setPreferredDate(event.target.value)}
            className="mt-1 block rounded-lg border border-amber-300 bg-white px-3 py-2 text-sm"
          />
        </label>
        <button type="submit" disabled={status.kind === "pending"} className="rounded-lg bg-amber-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-60">
          {status.kind === "pending" ? "Joining…" : "Join waiting list"}
        </button>
      </div>
      {status.kind === "error" ? (
        <p role="alert" className="mt-2 text-sm text-rose-700">
          {status.message}
        </p>
      ) : null}
    </form>
  );
}
