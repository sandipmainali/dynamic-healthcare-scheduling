"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/src/lib/api";
import { Modal } from "@/src/components/modal";

type Status = "AVAILABLE" | "BUSY" | "EMERGENCY" | "UNAVAILABLE";

const OPTIONS: Record<Status, { label: string; hint: string; dot: string; pill: string; reasons: string[] }> = {
  AVAILABLE: { label: "Available", hint: "Taking appointments as scheduled.", dot: "bg-emerald-600", pill: "border-emerald-300 bg-emerald-50 text-emerald-900", reasons: [] },
  BUSY: {
    label: "Busy",
    hint: "Running behind, e.g. in a procedure. Appointments are kept; affected patients are told about the delay.",
    dot: "bg-amber-600",
    pill: "border-amber-300 bg-amber-50 text-amber-900",
    reasons: ["In a procedure", "Ward round", "Meeting", "Running late"],
  },
  EMERGENCY: {
    label: "Emergency",
    hint: "Handling an emergency. Affected patients are offered a colleague, a reschedule or a refund.",
    dot: "bg-rose-700",
    pill: "border-rose-300 bg-rose-50 text-rose-900",
    reasons: ["Emergency case", "Emergency surgery", "Called to ER"],
  },
  UNAVAILABLE: {
    label: "Unavailable",
    hint: "Away for a while. Affected patients are offered a colleague, a reschedule or a refund.",
    dot: "bg-slate-600",
    pill: "border-slate-300 bg-slate-100 text-slate-800",
    reasons: ["Break", "Personal", "Teaching / conference", "Sick"],
  },
};

const DURATIONS = [
  { label: "30 min", minutes: 30 },
  { label: "1 hour", minutes: 60 },
  { label: "2 hours", minutes: 120 },
  { label: "3 hours", minutes: 180 },
];

const time = new Intl.DateTimeFormat("en-NP", { timeStyle: "short", timeZone: "Asia/Kathmandu" });

function minutesUntilEndOfDay() {
  const end = new Date();
  end.setHours(23, 59, 0, 0);
  return Math.max(5, Math.round((end.getTime() - Date.now()) / 60_000));
}

function toLocalInput(date: Date) {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/**
 * Doctor availability control (doctor portal top bar). Anything other than Available is time-boxed:
 * the doctor says when they are back, the status expires on its own, new bookings skip that window,
 * and ONLY patients with appointments inside the window are notified (Busy → delay notice;
 * Emergency/Unavailable → transfer, reschedule or refund options).
 */
export function ClinicalStatusToggle({ doctorId, initialStatus, initialUntil = null }: { doctorId: string; initialStatus: string; initialUntil?: string | null }) {
  const router = useRouter();
  const [status, setStatus] = useState<Status>(initialStatus in OPTIONS ? (initialStatus as Status) : "AVAILABLE");
  const [until, setUntil] = useState<string | null>(initialUntil);
  const [open, setOpen] = useState(false);
  const [next, setNext] = useState<Status>("BUSY");
  const [minutes, setMinutes] = useState<number | "custom">(60);
  const [customUntil, setCustomUntil] = useState("");
  const [reason, setReason] = useState("");
  const [impact, setImpact] = useState<number | null>(null);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Captured when the dialog opens so render stays pure.
  const [now, setNow] = useState(0);
  const durationMinutes = useMemo(() => {
    if (minutes !== "custom") return minutes;
    if (!customUntil) return null;
    const diff = Math.round((new Date(customUntil).getTime() - now) / 60_000);
    return diff >= 5 && diff <= 1440 ? diff : null;
  }, [minutes, customUntil, now]);

  useEffect(() => {
    if (!open || next === "AVAILABLE" || !durationMinutes) return;
    let active = true;
    void api<{ affectedPatients: number }>(`/api/v1/doctors/${doctorId}/status?durationMinutes=${durationMinutes}`)
      .then((body) => active && setImpact(body.affectedPatients))
      .catch(() => active && setImpact(null));
    return () => {
      active = false;
    };
  }, [open, next, durationMinutes, doctorId]);

  // A timed status ends on its own; reflect that without waiting for a refresh.
  useEffect(() => {
    if (!until || status === "AVAILABLE") return;
    const remaining = new Date(until).getTime() - Date.now();
    const timer = setTimeout(() => {
      setStatus("AVAILABLE");
      setUntil(null);
      router.refresh();
    }, Math.max(0, Math.min(remaining, 2_147_000_000)));
    return () => clearTimeout(timer);
  }, [until, status, router]);

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(null), 6000);
    return () => clearTimeout(timer);
  }, [message]);

  function openDialog() {
    setNext(status === "AVAILABLE" ? "BUSY" : "AVAILABLE");
    setMinutes(60);
    setNow(Date.now());
    setCustomUntil(toLocalInput(new Date(Date.now() + 90 * 60_000)));
    setReason("");
    setImpact(null);
    setError(null);
    setOpen(true);
  }

  async function submit() {
    setPending(true);
    setError(null);
    try {
      const result = await api<{ statusUntil: string | null; patientsNotified?: number }>(`/api/v1/doctors/${doctorId}/status`, {
        method: "PATCH",
        body: JSON.stringify(
          next === "AVAILABLE"
            ? { clinicalStatus: next }
            : { clinicalStatus: next, durationMinutes: durationMinutes ?? undefined, reason: reason.trim() || undefined },
        ),
      });
      setStatus(next);
      setUntil(result.statusUntil);
      const notified = result.patientsNotified ?? 0;
      setMessage(
        next === "AVAILABLE"
          ? "You're available again."
          : notified > 0
            ? `${notified} affected patient${notified === 1 ? " was" : "s were"} notified.`
            : "No booked patients are affected.",
      );
      setOpen(false);
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update status");
    } finally {
      setPending(false);
    }
  }

  const current = OPTIONS[status];
  const canSubmit = !pending && (next === "AVAILABLE" ? status !== "AVAILABLE" : durationMinutes !== null);

  return (
    <div className="relative">
      <button type="button" onClick={openDialog} aria-haspopup="dialog" className={`flex min-h-11 items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-semibold ${current.pill}`}>
        <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${current.dot}`} />
        <span>{current.label}</span>
        {until && status !== "AVAILABLE" ? <span className="hidden font-normal sm:inline">until {time.format(new Date(until))}</span> : null}
        <span aria-hidden="true" className="text-xs">▾</span>
      </button>
      {message ? (
        <p role="status" className="absolute right-0 top-full z-10 mt-1 w-56 rounded-lg bg-slate-900 px-3 py-2 text-xs text-white shadow-lg">
          {message}
        </p>
      ) : null}

      <Modal open={open} onClose={() => !pending && setOpen(false)} title="Set your availability" description="Patients are only contacted when their appointment falls inside the time you choose.">
        <div className="space-y-5">
          <div role="radiogroup" aria-label="Status" className="grid grid-cols-2 gap-2">
            {(Object.keys(OPTIONS) as Status[]).map((option) => (
              <button
                key={option}
                type="button"
                role="radio"
                aria-checked={next === option}
                onClick={() => {
                  setNext(option);
                  setReason("");
                }}
                className={`flex min-h-11 items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm font-semibold ${next === option ? "border-teal-700 bg-teal-50 ring-2 ring-teal-700" : "border-(--line)"}`}
              >
                <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${OPTIONS[option].dot}`} />
                {OPTIONS[option].label}
              </button>
            ))}
          </div>
          <p className="text-sm text-slate-600">{OPTIONS[next].hint}</p>

          {next !== "AVAILABLE" ? (
            <>
              <fieldset>
                <legend className="text-sm font-medium text-slate-800">I&apos;ll be back in</legend>
                <div className="mt-2 flex flex-wrap gap-2">
                  {[...DURATIONS, { label: "Rest of today", minutes: minutesUntilEndOfDay() }].map((option) => (
                    <button
                      key={option.label}
                      type="button"
                      aria-pressed={minutes === option.minutes}
                      onClick={() => setMinutes(option.minutes)}
                      className={`min-h-11 rounded-lg border px-3 text-sm ${minutes === option.minutes ? "border-teal-700 bg-teal-800 text-white" : "border-(--line) bg-white"}`}
                    >
                      {option.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    aria-pressed={minutes === "custom"}
                    onClick={() => setMinutes("custom")}
                    className={`min-h-11 rounded-lg border px-3 text-sm ${minutes === "custom" ? "border-teal-700 bg-teal-800 text-white" : "border-(--line) bg-white"}`}
                  >
                    Pick a time
                  </button>
                </div>
                {minutes === "custom" ? (
                  <label className="mt-3 block text-sm text-slate-800">
                    Back at
                    <input
                      type="datetime-local"
                      value={customUntil}
                      min={toLocalInput(new Date(now + 5 * 60_000))}
                      max={toLocalInput(new Date(now + 24 * 3_600_000))}
                      onChange={(event) => setCustomUntil(event.target.value)}
                      className="mt-1 block min-h-11 w-full rounded-lg border border-slate-400 px-3 text-sm"
                    />
                  </label>
                ) : null}
                {durationMinutes ? (
                  <p className="mt-2 text-sm font-medium text-slate-800">Until {time.format(new Date(now + durationMinutes * 60_000))}</p>
                ) : (
                  <p className="mt-2 text-sm text-rose-700">Choose a return time within the next 24 hours.</p>
                )}
                <p className="mt-1 text-xs text-slate-500">Away for longer than 24 hours? Use Availability → Schedule blocks for leave.</p>
              </fieldset>

              <div>
                <p className="text-sm font-medium text-slate-800">Reason (internal)</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {OPTIONS[next].reasons.map((option) => (
                    <button
                      key={option}
                      type="button"
                      aria-pressed={reason === option}
                      onClick={() => setReason(option)}
                      className={`min-h-9 rounded-full border px-3 text-xs ${reason === option ? "border-teal-700 bg-teal-50 text-teal-900" : "border-(--line)"}`}
                    >
                      {option}
                    </button>
                  ))}
                </div>
                <input
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  maxLength={200}
                  aria-label="Reason"
                  placeholder="Optional note for the front desk"
                  className="mt-2 block min-h-11 w-full rounded-lg border border-slate-400 px-3 text-sm"
                />
                <p className="mt-1 text-xs text-slate-500">Never shown to patients.</p>
              </div>

              <p role="status" className="rounded-lg bg-slate-50 p-3 text-sm text-slate-800">
                {impact === null
                  ? "Checking affected appointments…"
                  : impact === 0
                    ? "No booked patients fall inside this window. Nobody will be notified."
                    : `${impact} booked patient${impact === 1 ? "" : "s"} fall inside this window and will be notified.`}
              </p>
            </>
          ) : null}

          {error ? <p role="alert" className="text-sm text-rose-700">{error}</p> : null}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" disabled={pending} onClick={() => setOpen(false)} className="min-h-11 rounded-lg border border-slate-400 px-4 py-2 text-sm font-semibold">
              Cancel
            </button>
            <button type="button" disabled={!canSubmit} onClick={() => void submit()} className="min-h-11 rounded-lg bg-teal-800 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-900 disabled:opacity-50">
              {pending ? "Saving…" : next === "AVAILABLE" ? "Set Available" : `Set ${OPTIONS[next].label}`}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
