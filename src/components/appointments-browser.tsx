"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { StatusBadge } from "@/src/components/status-badge";
import { Alert, ui } from "@/src/components/ui";
import { formatWhen } from "@/src/lib/api";
import type { PatientAppointmentRow } from "@/src/server/services/patient-appointment-list";

type Scope = "upcoming" | "history";
type Feed = { items: PatientAppointmentRow[]; cursor: string | null; loading: boolean; error: string | null; started: boolean };

function Row({ row }: { row: PatientAppointmentRow }) {
  return (
    <li className={`${ui.card} p-4 sm:p-5`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-slate-900">{row.departmentName}</h3>
          <p className="text-sm text-slate-700">
            {row.doctorName ?? "Doctor"} · <time dateTime={row.startsAt}>{formatWhen(row.startsAt)}</time>
          </p>
          <p className="mt-0.5 text-xs text-slate-700">Ref. {row.reference}</p>
        </div>
        <StatusBadge status={row.status} />
      </div>
      <Link href={`/appointments/${row.id}`} className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-teal-800 underline" aria-label={`View details for ${row.departmentName} on ${formatWhen(row.startsAt)}`}>
        View details
      </Link>
    </li>
  );
}

/**
 * Upcoming appointments arrive with the page; past appointments are only requested when the patient asks
 * for them, then paged in with a button or by scrolling (cursor-based, so pages never overlap).
 */
export function AppointmentsBrowser({ initialUpcoming, initialCursor }: { initialUpcoming: PatientAppointmentRow[]; initialCursor: string | null }) {
  const [feeds, setFeeds] = useState<Record<Scope, Feed>>({
    upcoming: { items: initialUpcoming, cursor: initialCursor, loading: false, error: null, started: true },
    history: { items: [], cursor: null, loading: false, error: null, started: false },
  });
  const [announcement, setAnnouncement] = useState("");
  const sentinel = useRef<HTMLLIElement>(null);
  const busy = useRef<Record<Scope, boolean>>({ upcoming: false, history: false });

  const load = useCallback(async (scope: Scope, cursor: string | null) => {
    if (busy.current[scope]) return;
    busy.current[scope] = true;
    setFeeds((current) => ({ ...current, [scope]: { ...current[scope], loading: true, error: null, started: true } }));
    try {
      const params = new URLSearchParams({ scope });
      if (cursor) params.set("cursor", cursor);
      const response = await fetch(`/api/v1/appointments?${params}`, { credentials: "include" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Unable to load appointments");
      setFeeds((current) => ({
        ...current,
        [scope]: { items: [...current[scope].items, ...body.appointments], cursor: body.nextCursor, loading: false, error: null, started: true },
      }));
      setAnnouncement(`${body.appointments.length} more ${scope === "history" ? "past" : "upcoming"} appointment${body.appointments.length === 1 ? "" : "s"} loaded.`);
    } catch (error) {
      setFeeds((current) => ({ ...current, [scope]: { ...current[scope], loading: false, error: error instanceof Error ? error.message : "Unable to load appointments" } }));
    } finally {
      busy.current[scope] = false;
    }
  }, []);

  const history = feeds.history;
  useEffect(() => {
    const node = sentinel.current;
    if (!node || !history.started || !history.cursor || history.error) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) void load("history", history.cursor);
      },
      { rootMargin: "200px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [history.cursor, history.started, history.error, history.items.length, load]);

  const upcoming = feeds.upcoming;
  return (
    <div className="space-y-8">
      <p className="sr-only" role="status" aria-live="polite">{announcement}</p>

      <section aria-labelledby="upcoming-heading" className="space-y-3">
        <h2 id="upcoming-heading" className="text-lg font-semibold text-slate-900">Upcoming</h2>
        {upcoming.items.length === 0 ? (
          <div className={`${ui.card} p-6 text-center`}>
            <p className="text-sm text-slate-700">You have no upcoming appointments.</p>
            <Link href="/book" className={`${ui.primary} mt-3`}>Book an appointment</Link>
          </div>
        ) : (
          <ul className="space-y-3">{upcoming.items.map((row) => <Row key={row.id} row={row} />)}</ul>
        )}
        {upcoming.error ? <Alert kind="error">{upcoming.error}</Alert> : null}
        {upcoming.cursor ? (
          <button type="button" disabled={upcoming.loading} onClick={() => void load("upcoming", upcoming.cursor)} className={ui.secondary}>
            {upcoming.loading ? "Loading…" : "Load more upcoming"}
          </button>
        ) : null}
      </section>

      <section aria-labelledby="history-heading" className="space-y-3">
        <h2 id="history-heading" className="text-lg font-semibold text-slate-900">History</h2>
        {!history.started ? (
          <div className={`${ui.card} flex flex-wrap items-center justify-between gap-3 p-4`}>
            <p className="text-sm text-slate-700">Completed, cancelled and past appointments.</p>
            <button type="button" onClick={() => void load("history", null)} className={ui.secondary}>Show appointment history</button>
          </div>
        ) : (
          <>
            <ul className="space-y-3">
              {history.items.map((row) => <Row key={row.id} row={row} />)}
              {history.cursor && !history.error ? <li ref={sentinel} aria-hidden="true" className="h-1" /> : null}
            </ul>
            {!history.loading && !history.error && history.items.length === 0 ? <p className="text-sm text-slate-700">No past appointments yet.</p> : null}
            {history.error ? <Alert kind="error">{history.error}</Alert> : null}
            {history.cursor ? (
              <button type="button" disabled={history.loading} onClick={() => void load("history", history.cursor)} className={ui.secondary}>
                {history.loading ? "Loading…" : history.error ? "Try again" : "Load more"}
              </button>
            ) : history.items.length > 0 ? (
              <p className="text-sm text-slate-700">You&apos;ve reached the end of your history.</p>
            ) : null}
          </>
        )}
      </section>
    </div>
  );
}
