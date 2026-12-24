"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { formatWhen } from "@/src/lib/api";

type Props = {
  appointmentId: string;
  doctorId: string;
  departmentId: string;
  visitType: string;
  startsAt: string;
};

type WaitlistEntry = {
  id: string;
  status: "WAITING" | "NOTIFIED" | "CONFIRMED" | "EXPIRED" | "CANCELLED" | "DECLINED";
  currentAppointmentId: string | null;
};

function isWaitlistEntry(value: unknown): value is WaitlistEntry {
  if (!value || typeof value !== "object") return false;
  const row = value as Partial<WaitlistEntry>;
  return (
    typeof row.id === "string" &&
    typeof row.currentAppointmentId === "string" &&
    ["WAITING", "NOTIFIED", "CONFIRMED", "EXPIRED", "CANCELLED", "DECLINED"].includes(row.status ?? "")
  );
}

export function EarlierAppointmentRequest({ appointmentId, doctorId, departmentId, visitType, startsAt }: Props) {
  const [entry, setEntry] = useState<WaitlistEntry | null>(null);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    const refresh = async (initial = false) => {
      try {
        const response = await fetch("/api/v1/waitlist", { credentials: "include", cache: "no-store" });
        const body = await response.json().catch(() => null);
        if (!response.ok) throw new Error(body?.error ?? "Unable to check your earlier-time request.");
        if (!Array.isArray(body?.entries)) throw new Error("The earlier-time request response was invalid.");
        const matching: WaitlistEntry | undefined = body.entries.find(
          (row: unknown): row is WaitlistEntry =>
            isWaitlistEntry(row) &&
            row.currentAppointmentId === appointmentId &&
            (row.status === "WAITING" || row.status === "NOTIFIED"),
        );
        if (active) setEntry(matching ?? null);
      } catch (error: unknown) {
        if (active) setMessage(error instanceof Error ? error.message : "Unable to check your earlier-time request.");
      } finally {
        if (active && initial) setLoading(false);
      }
    };
    void refresh(true);
    const timer = window.setInterval(() => void refresh(), 15_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [appointmentId]);

  async function join() {
    setPending(true);
    setMessage("");
    try {
      const localToday = new Date();
      const preferredDate = [
        localToday.getFullYear(),
        String(localToday.getMonth() + 1).padStart(2, "0"),
        String(localToday.getDate()).padStart(2, "0"),
      ].join("-");
      const response = await fetch("/api/v1/waitlist", {
        method: "POST",
        headers: { "content-type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ doctorId, departmentId, visitType, preferredDate, currentAppointmentId: appointmentId }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error ?? "Unable to join the earlier-time list.");
      setEntry({ id: body.id, status: body.status, currentAppointmentId: appointmentId });
      setMessage("You are on the earlier-time list. Your confirmed appointment will not change unless you accept an offer.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to join the earlier-time list.");
    } finally {
      setPending(false);
    }
  }

  async function leave() {
    if (!entry) return;
    setPending(true);
    setMessage("");
    try {
      const response = await fetch(`/api/v1/waitlist/${entry.id}`, { method: "DELETE", credentials: "include" });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error ?? "Unable to leave the earlier-time list.");
      setEntry(null);
      setMessage("You left the earlier-time list. Your confirmed appointment is unchanged.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to leave the earlier-time list.");
    } finally {
      setPending(false);
    }
  }

  if (loading) return <p role="status" className="text-sm text-slate-600">Checking earlier-time options…</p>;

  return (
    <section aria-labelledby="earlier-request-heading" className="rounded-2xl border border-teal-200 bg-teal-50 p-5">
      <h2 id="earlier-request-heading" className="font-semibold text-teal-950">Would you like an earlier time?</h2>
      <p className="mt-1 text-sm text-slate-700">
        Your confirmed appointment for {formatWhen(startsAt)} remains yours. If a sooner slot opens, we&apos;ll reserve it for 10 minutes and notify you. It only changes if you accept.
      </p>
      <p className="mt-2 text-sm text-slate-700">This service is not for urgent or emergency symptoms. Seek emergency care now if symptoms are severe or getting worse.</p>
      {entry ? (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <span className="rounded-full bg-white px-3 py-1 text-sm font-medium text-teal-900">
            {entry.status === "NOTIFIED" ? "Earlier time offered — action needed" : "On the earlier-time list"}
          </span>
          {entry.status === "NOTIFIED" ? (
            <Link href="/waitlist" className="min-h-11 inline-flex items-center rounded-lg bg-teal-800 px-4 text-sm font-semibold text-white">
              Review offer
            </Link>
          ) : (
            <button type="button" disabled={pending} onClick={() => void leave()} className="min-h-11 rounded-lg border border-teal-800 bg-white px-4 text-sm font-semibold text-teal-900 disabled:opacity-60">
              {pending ? "Updating…" : "Stop looking for an earlier time"}
            </button>
          )}
        </div>
      ) : (
        <button type="button" disabled={pending} onClick={() => void join()} className="mt-3 min-h-11 rounded-lg bg-teal-800 px-4 text-sm font-semibold text-white disabled:opacity-60">
          {pending ? "Joining…" : "Notify me if an earlier time opens"}
        </button>
      )}
      {message ? <p role={message.startsWith("Unable") ? "alert" : "status"} className="mt-3 text-sm text-slate-700">{message}</p> : null}
    </section>
  );
}
