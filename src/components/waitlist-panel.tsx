"use client";

import { useEffect, useState } from "react";

type WaitlistEntry = {
  id: string;
  status: "WAITING" | "NOTIFIED" | "CONFIRMED" | "EXPIRED" | "CANCELLED" | "DECLINED";
  visitType: string;
  priority: string;
  preferredDate: string;
  offeredStartsAt: string | null;
  notifyExpiresAt: string | null;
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

export function WaitlistPanel() {
  const [entries, setEntries] = useState<WaitlistEntry[]>([]);
  const [message, setMessage] = useState("Loading your waiting list...");
  const [busyId, setBusyId] = useState<string | null>(null);

  async function load() {
    const response = await fetch("/api/v1/waitlist");
    const body = await response.json();
    if (!response.ok) throw new Error(body.error ?? "Unable to load waiting list");
    setEntries(body.entries);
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

  async function act(id: string, action: "confirm" | "decline" | "cancel") {
    setBusyId(id);
    setMessage("");
    const response =
      action === "cancel"
        ? await fetch(`/api/v1/waitlist/${id}`, { method: "DELETE" })
        : await fetch(`/api/v1/waitlist/${id}/${action}`, { method: "POST" });
    const body = await response.json().catch(() => ({}));
    setBusyId(null);
    if (!response.ok) {
      setMessage(body.error ?? "That action could not be completed");
      await load();
      return;
    }
    setMessage(
      action === "confirm"
        ? "Your appointment was booked from the waiting list."
        : action === "decline"
          ? "Offer declined. The next patient on the list has been notified."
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
          return (
            <li key={entry.id} className="rounded-2xl border border-(--line) bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-medium">
                    {entry.departmentName} · {entry.doctorName ?? "Doctor"}
                  </div>
                  <div className="text-sm text-slate-600">
                    Preferred date {entry.preferredDate} · {entry.visitType.replace("_", " ").toLowerCase()}
                  </div>
                  {isNotified && entry.offeredStartsAt ? (
                    <div className="mt-1 text-sm font-medium text-amber-800">
                      Offered: {new Date(entry.offeredStartsAt).toLocaleString()}
                      {entry.notifyExpiresAt ? ` · confirm by ${new Date(entry.notifyExpiresAt).toLocaleTimeString()}` : ""}
                    </div>
                  ) : null}
                </div>
                <span className={`rounded-full px-3 py-1 text-xs font-medium ${STATUS_STYLES[entry.status]}`}>
                  {STATUS_LABELS[entry.status]}
                </span>
              </div>
              {isNotified ? (
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    disabled={busyId === entry.id}
                    onClick={() => void act(entry.id, "confirm")}
                    className="rounded-lg bg-teal-800 px-4 py-1.5 text-sm text-white disabled:opacity-60"
                  >
                    Confirm appointment
                  </button>
                  <button
                    type="button"
                    disabled={busyId === entry.id}
                    onClick={() => void act(entry.id, "decline")}
                    className="rounded-lg border px-4 py-1.5 text-sm disabled:opacity-60"
                  >
                    Decline
                  </button>
                </div>
              ) : entry.status === "WAITING" ? (
                <div className="mt-3">
                  <button
                    type="button"
                    disabled={busyId === entry.id}
                    onClick={() => void act(entry.id, "cancel")}
                    className="rounded-lg border border-rose-200 px-4 py-1.5 text-sm text-rose-800 disabled:opacity-60"
                  >
                    Leave waiting list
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
