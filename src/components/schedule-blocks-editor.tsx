"use client";

import { useEffect, useState } from "react";
import { api, formatWhen } from "@/src/lib/api";

type ScheduleBlock = {
  id: string;
  startsAt: string;
  endsAt: string;
  kind: "BREAK" | "LEAVE" | "EMERGENCY" | "ADMINISTRATIVE";
  reason: string | null;
  affectedAppointments: number;
  isPast: boolean;
};

const KIND_LABELS: Record<ScheduleBlock["kind"], string> = {
  LEAVE: "Leave",
  BREAK: "One-off break",
  EMERGENCY: "Emergency",
  ADMINISTRATIVE: "Administrative",
};

const KIND_STYLES: Record<ScheduleBlock["kind"], string> = {
  LEAVE: "bg-sky-100 text-sky-900",
  BREAK: "bg-amber-100 text-amber-900",
  EMERGENCY: "bg-rose-100 text-rose-900",
  ADMINISTRATIVE: "bg-violet-100 text-violet-900",
};

const emptyForm = { startsAt: "", endsAt: "", kind: "LEAVE" as ScheduleBlock["kind"], reason: "" };

/**
 * One-time schedule exceptions that override the recurring weekly template for a specific
 * date/time range — annual leave, a conference, an admin meeting, etc. Unlike the weekly
 * template, these don't repeat. Any already-booked appointment inside the block is flagged so
 * the doctor knows exactly who needs to be rescheduled before confirming.
 */
export function ScheduleBlocksEditor() {
  const [blocks, setBlocks] = useState<ScheduleBlock[] | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [message, setMessage] = useState("Loading blocks & leaves...");
  const [saving, setSaving] = useState(false);

  async function load() {
    const body = await api<{ blocks: ScheduleBlock[] }>("/api/v1/me/doctor/schedule-blocks");
    setBlocks(body.blocks);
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

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!form.startsAt || !form.endsAt) {
      setMessage("Choose a start and end date/time.");
      return;
    }
    setSaving(true);
    setMessage("Saving...");
    try {
      const body = await api<{ block: ScheduleBlock }>("/api/v1/me/doctor/schedule-blocks", {
        method: "POST",
        body: JSON.stringify({
          startsAt: new Date(form.startsAt).toISOString(),
          endsAt: new Date(form.endsAt).toISOString(),
          kind: form.kind,
          reason: form.reason || undefined,
        }),
      });
      setForm(emptyForm);
      setMessage(
        body.block.affectedAppointments > 0
          ? `Block created. ${body.block.affectedAppointments} existing appointment${body.block.affectedAppointments > 1 ? "s" : ""} fall inside it — please reschedule or contact those patients.`
          : "Block created.",
      );
      await load();
    } catch (error) {
      setMessage((error as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function remove(blockId: string) {
    setMessage("Removing...");
    try {
      await api(`/api/v1/me/doctor/schedule-blocks/${blockId}`, { method: "DELETE" });
      setMessage("Block removed.");
      await load();
    } catch (error) {
      setMessage((error as Error).message);
    }
  }

  const upcoming = blocks?.filter((b) => !b.isPast) ?? [];
  const past = blocks?.filter((b) => b.isPast) ?? [];

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900">
        Schedule blocks override your weekly template for specific dates — use them for leave, conferences, or admin time.
        Existing appointments inside a block are flagged below so you can follow up with those patients.
      </div>

      <form onSubmit={submit} aria-label="Create schedule block" className="grid gap-4 rounded-2xl bg-white p-6 shadow-sm sm:grid-cols-2 lg:grid-cols-5">
        <label className="text-sm font-medium">
          From
          <input
            type="datetime-local"
            required
            value={form.startsAt}
            onChange={(e) => setForm({ ...form, startsAt: e.target.value })}
            className="mt-1 w-full rounded-lg border px-2 py-2"
          />
        </label>
        <label className="text-sm font-medium">
          To
          <input
            type="datetime-local"
            required
            value={form.endsAt}
            onChange={(e) => setForm({ ...form, endsAt: e.target.value })}
            className="mt-1 w-full rounded-lg border px-2 py-2"
          />
        </label>
        <label className="text-sm font-medium">
          Type
          <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as ScheduleBlock["kind"] })} className="mt-1 w-full rounded-lg border px-2 py-2">
            {(Object.keys(KIND_LABELS) as ScheduleBlock["kind"][]).map((kind) => (
              <option key={kind} value={kind}>
                {KIND_LABELS[kind]}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-medium sm:col-span-2 lg:col-span-1">
          Reason (optional)
          <input
            type="text"
            maxLength={500}
            value={form.reason}
            onChange={(e) => setForm({ ...form, reason: e.target.value })}
            placeholder="e.g. Family vacation"
            className="mt-1 w-full rounded-lg border px-2 py-2"
          />
        </label>
        <div className="flex items-end">
          <button disabled={saving} className="rounded-lg bg-teal-800 px-4 py-2 text-white disabled:opacity-60">
            + Create block
          </button>
        </div>
      </form>

      <p role="status" aria-live="polite" className="text-sm text-slate-600">
        {message}
      </p>

      <section aria-labelledby="upcoming-blocks-heading" className="rounded-2xl bg-white p-6 shadow-sm">
        <h3 id="upcoming-blocks-heading" className="mb-3 font-semibold">
          Upcoming &amp; active ({upcoming.length})
        </h3>
        <ul className="divide-y">
          {upcoming.map((block) => (
            <li key={block.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${KIND_STYLES[block.kind]}`}>{KIND_LABELS[block.kind]}</span>
                  <span className="text-sm text-slate-600">
                    {formatWhen(block.startsAt)} → {formatWhen(block.endsAt)}
                  </span>
                </div>
                {block.reason ? <p className="mt-1 text-sm italic text-slate-500">&ldquo;{block.reason}&rdquo;</p> : null}
                {block.affectedAppointments > 0 ? (
                  <p className="mt-1 text-sm text-amber-800">
                    ⚠ {block.affectedAppointments} appointment{block.affectedAppointments > 1 ? "s" : ""} fall inside this block
                  </p>
                ) : null}
              </div>
              <button type="button" onClick={() => void remove(block.id)} className="rounded-lg border border-rose-200 px-3 py-1 text-sm text-rose-800">
                Delete
              </button>
            </li>
          ))}
          {!upcoming.length ? <li className="py-3 text-sm text-slate-600">No upcoming blocks or leaves.</li> : null}
        </ul>
      </section>

      {past.length ? (
        <section aria-labelledby="past-blocks-heading" className="rounded-2xl bg-white p-6 shadow-sm">
          <h3 id="past-blocks-heading" className="mb-3 font-semibold text-slate-500">
            Past ({past.length})
          </h3>
          <ul className="divide-y">
            {past.map((block) => (
              <li key={block.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-slate-500">
                <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${KIND_STYLES[block.kind]} opacity-70`}>{KIND_LABELS[block.kind]}</span>
                <span className="text-sm">
                  {formatWhen(block.startsAt)} → {formatWhen(block.endsAt)}
                </span>
                <button type="button" onClick={() => void remove(block.id)} className="rounded-lg border px-3 py-1 text-sm text-slate-500">
                  Delete
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
