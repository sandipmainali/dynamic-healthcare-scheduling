"use client";

import { useEffect, useState } from "react";
import { formatWhen } from "@/src/lib/api";

type WaitlistEntry = {
  id: string;
  status: "WAITING" | "NOTIFIED" | "CONFIRMED" | "EXPIRED" | "CANCELLED" | "DECLINED";
  visitType: string;
  priority: string;
  preferredDate: string;
  offeredStartsAt: string | null;
  notifyExpiresAt: string | null;
  notifyAfter: string | null;
  currentAppointmentId: string | null;
  currentStartsAt: string | null;
  doctorName: string | null;
  departmentName: string;
  createdAt: string;
};

const STATUS_LABELS: Record<WaitlistEntry["status"], string> = {
  WAITING: "Waiting",
  NOTIFIED: "Slot offered — action needed",
  CONFIRMED: "Booked",
  EXPIRED: "Offer expired",
  CANCELLED: "Cancelled",
  DECLINED: "Declined",
};

const STATUS_STYLES: Record<WaitlistEntry["status"], string> = {
  WAITING: "bg-slate-100 text-slate-700",
  NOTIFIED: "bg-amber-100 text-amber-900",
  CONFIRMED: "bg-emerald-100 text-emerald-900",
  EXPIRED: "bg-slate-100 text-slate-500",
  CANCELLED: "bg-slate-100 text-slate-500",
  DECLINED: "bg-slate-100 text-slate-500",
};

function countdown(expiresAt: string | null, now: number) {
  if (!expiresAt) return null;
  const seconds = Math.max(0, Math.round((new Date(expiresAt).getTime() - now) / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export function WaitlistPanel() {
  const [entries, setEntries] = useState<WaitlistEntry[]>([]);
  const [message, setMessage] = useState("Loading your waiting list...");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  async function load() {
    const response = await fetch("/api/v1/waitlist");
    const body = await response.json();
    if (!response.ok) throw new Error(body.error ?? "Unable to load waiting list");
    setEntries(body.entries);
    setNow(Date.now());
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

  const hasWaitingEntries = entries.some((entry) => entry.status === "WAITING");
  useEffect(() => {
    if (!hasWaitingEntries) return;
    let active = true;
    const refresh = async () => {
      try {
        const response = await fetch("/api/v1/waitlist", { cache: "no-store" });
        const body = await response.json();
        if (!response.ok) throw new Error(body.error ?? "Unable to refresh waiting list");
        if (!Array.isArray(body.entries)) throw new Error("The waiting-list response was invalid.");
        if (active) {
          setEntries(body.entries);
          setNow(Date.now());
        }
      } catch (error) {
        if (active) setMessage(error instanceof Error ? error.message : "Unable to refresh waiting list");
      }
    };
    const timer = window.setInterval(() => void refresh(), 15_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [hasWaitingEntries]);

  const hasLiveOffer = entries.some((entry) => entry.status === "NOTIFIED");
  useEffect(() => {
    if (!hasLiveOffer) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [hasLiveOffer]);

  async function act(entry: WaitlistEntry, action: "confirm" | "decline" | "cancel") {
    const earlier = Boolean(entry.currentAppointmentId);
    setBusyId(entry.id);
    setMessage("");
    const response =
      action === "cancel"
        ? await fetch(`/api/v1/waitlist/${entry.id}`, { method: "DELETE" })
        : await fetch(`/api/v1/waitlist/${entry.id}/${action}`, { method: "POST" });
    const body = await response.json().catch(() => ({}));
    setBusyId(null);
    if (!response.ok) {
      setMessage(body.error ?? "That action could not be completed");
      await load();
      return;
    }
    setMessage(
      action === "confirm"
        ? earlier
          ? "Done. Your appointment was moved to the earlier time."
          : "Your appointment was booked from the waiting list."
        : action === "decline"
          ? earlier
            ? "Your current appointment is unchanged. We'll tell you if another earlier time opens."
            : "Offer declined. The next patient on the list has been notified."
          : earlier
            ? "We'll stop looking for an earlier time. Your appointment is unchanged."
            : "You left the waiting list.",
    );
    await load();
  }

  return (
    <div className="space-y-4">
      <p role="status" aria-live="polite" className="text-sm text-slate-600">
        {message}
      </p>
      <ul className="space-y-3">
        {entries.map((entry) => {
          const isNotified = entry.status === "NOTIFIED";
          const earlier = Boolean(entry.currentAppointmentId);
          const remaining = isNotified ? countdown(entry.notifyExpiresAt, now) : null;
          return (
            <li key={entry.id} className={`rounded-2xl border bg-white p-5 ${isNotified ? "border-amber-300" : "border-(--line)"}`}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wide text-teal-800">
                    {earlier ? "Earlier appointment request" : "Waiting list"}
                  </div>
                  <div className="font-medium">
                    {entry.departmentName} · {entry.doctorName ?? "Doctor"}
                  </div>
                  {earlier && entry.currentStartsAt ? (
                    <div className="text-sm text-slate-600">Your confirmed appointment: {formatWhen(entry.currentStartsAt)}</div>
                  ) : (
                    <div className="text-sm text-slate-600">
                      Preferred date {entry.preferredDate} · {entry.visitType.replace("_", " ").toLowerCase()}
                    </div>
                  )}
                  {earlier && entry.status === "WAITING" ? (
                    <div className="text-sm text-slate-600">
                      {entry.notifyAfter && new Date(entry.notifyAfter).getTime() > now
                        ? "Notifications are paused for 24 hours after your choice. Your current appointment is unchanged."
                        : "We'll notify you if a meaningfully earlier time opens. Nothing changes unless you accept."}
                    </div>
                  ) : null}
                </div>
                <span className={`rounded-full px-3 py-1 text-xs font-medium ${STATUS_STYLES[entry.status]}`}>
                  {STATUS_LABELS[entry.status]}
                </span>
              </div>
              {isNotified && entry.offeredStartsAt ? (
                <div className="mt-3 rounded-xl bg-amber-50 p-4" role="group" aria-label="Offer">
                  <p className="font-semibold text-amber-950">{earlier ? "Earlier appointment available" : "A slot opened up"}</p>
                  <p className="mt-1 text-sm text-amber-900">
                    {formatWhen(entry.offeredStartsAt)} · {entry.doctorName ?? "Doctor"} · {entry.departmentName}
                  </p>
                  <p className="mt-1 text-sm text-amber-900">
                    Reserved for you{remaining ? ` for ${remaining} more` : ""}.{" "}
                    {earlier ? "If you accept, your current appointment moves to this time and its slot is released." : ""}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busyId === entry.id}
                      onClick={() => void act(entry, "confirm")}
                      className="min-h-11 rounded-lg bg-teal-800 px-4 py-1.5 text-sm font-medium text-white disabled:opacity-60"
                    >
                      {earlier ? `Accept ${new Intl.DateTimeFormat("en-NP", { timeStyle: "short", timeZone: "Asia/Kathmandu" }).format(new Date(entry.offeredStartsAt))}` : "Confirm appointment"}
                    </button>
                    <button
                      type="button"
                      disabled={busyId === entry.id}
                      onClick={() => void act(entry, "decline")}
                      className="min-h-11 rounded-lg border border-(--line) bg-white px-4 py-1.5 text-sm disabled:opacity-60"
                    >
                      {earlier ? "Keep my current appointment" : "Decline"}
                    </button>
                  </div>
                </div>
              ) : entry.status === "WAITING" ? (
                <div className="mt-3">
                  <button
                    type="button"
                    disabled={busyId === entry.id}
                    onClick={() => void act(entry, "cancel")}
                    className="min-h-11 rounded-lg border border-rose-200 px-4 py-1.5 text-sm text-rose-800 disabled:opacity-60"
                  >
                    {earlier ? "Stop looking for an earlier time" : "Leave waiting list"}
                  </button>
                </div>
              ) : null}
            </li>
          );
        })}
        {!entries.length ? <p className="text-slate-600">You&apos;re not on any waiting lists.</p> : null}
      </ul>
    </div>
  );
}
