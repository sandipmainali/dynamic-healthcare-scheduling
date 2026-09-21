"use client";

import { useEffect, useMemo, useState } from "react";
import { api } from "@/src/lib/api";

type TimeRange = { start: string; end: string };
type DayTemplate = {
  dayOfWeek: number;
  active: boolean;
  grossStart: string | null;
  grossEnd: string | null;
  slotIntervalMinutes: number;
  breaks: TimeRange[];
  effectiveFrom: string | null;
  slotCount: number;
  slots: string[];
};
type Draft = {
  grossStart: string;
  grossEnd: string;
  slotIntervalMinutes: number;
  breaks: TimeRange[];
  effectiveFrom: string;
};

const DAY_NAMES_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const DAY_NAMES_FULL = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const SLOT_LENGTH_OPTIONS = [5, 10, 15, 20, 30, 45, 60];
const DEFAULT_DRAFT: Draft = { grossStart: "09:00", grossEnd: "17:00", slotIntervalMinutes: 15, breaks: [], effectiveFrom: new Date().toISOString().slice(0, 10) };

function to12h(time: string): string {
  const [hours, minutes] = time.split(":").map(Number);
  const period = hours >= 12 ? "PM" : "AM";
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${hour12}:${String(minutes).padStart(2, "0")} ${period}`;
}

function toMinutes(value: string): number {
  const [hours, minutes] = value.split(":").map(Number);
  return hours * 60 + minutes;
}

/**
 * Mirrors `computeSegments`/`generateTemplateSlots` in `weekly-template-service.ts` so the editor
 * can show an instant, no-network-round-trip preview as the doctor types. The server re-validates
 * and is the source of truth on save; this is purely for responsive UI feedback.
 */
function previewDraft(draft: Draft): { segments: TimeRange[]; slots: string[]; error: string | null } {
  const start = toMinutes(draft.grossStart);
  const end = toMinutes(draft.grossEnd);
  if (!(start < end)) return { segments: [], slots: [], error: "End time must be after start time." };

  const sortedBreaks = [...draft.breaks].map((b) => ({ start: toMinutes(b.start), end: toMinutes(b.end) })).sort((a, b) => a.start - b.start);
  let cursor = start;
  const segments: { start: number; end: number }[] = [];
  for (const brk of sortedBreaks) {
    if (!(brk.start < brk.end)) return { segments: [], slots: [], error: "Each break's end time must be after its start time." };
    if (brk.start < cursor || brk.end > end) {
      return { segments: [], slots: [], error: "Break windows must fall within the day's start and end time." };
    }
    if (brk.start > cursor) segments.push({ start: cursor, end: brk.start });
    cursor = Math.max(cursor, brk.end);
  }
  if (cursor < end) segments.push({ start: cursor, end });

  const toTime = (total: number) => `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
  const ranges = segments.map((s) => ({ start: toTime(s.start), end: toTime(s.end) }));
  if (!ranges.length) return { segments: [], slots: [], error: "Break windows cover the entire day; there would be no bookable time left." };

  const slots: string[] = [];
  for (const range of ranges) {
    const rangeEnd = toMinutes(range.end);
    for (let c = toMinutes(range.start); c + draft.slotIntervalMinutes <= rangeEnd; c += draft.slotIntervalMinutes) {
      slots.push(toTime(c));
    }
  }
  return { segments: ranges, slots, error: null };
}

function draftFromDay(day: DayTemplate): Draft {
  return {
    grossStart: day.grossStart ?? DEFAULT_DRAFT.grossStart,
    grossEnd: day.grossEnd ?? DEFAULT_DRAFT.grossEnd,
    slotIntervalMinutes: day.slotIntervalMinutes || DEFAULT_DRAFT.slotIntervalMinutes,
    breaks: day.breaks.length ? day.breaks : [],
    effectiveFrom: day.effectiveFrom ?? DEFAULT_DRAFT.effectiveFrom,
  };
}

/**
 * Weekly recurring schedule editor: a day-per-day accordion where a doctor sets one working
 * window (e.g. 9 AM–5 PM), any number of break windows carved out of it (e.g. a 1–2 PM lunch),
 * a slot length, and can switch the whole day on/off or copy its hours to other days. Mirrors the
 * industry-standard "office hours + breaks" pattern used by mainstream scheduling tools.
 */
export function WeeklyAvailabilityEditor() {
  const [days, setDays] = useState<DayTemplate[] | null>(null);
  const [expandedDay, setExpandedDay] = useState<number | null>(null);
  const [drafts, setDrafts] = useState<Record<number, Draft>>({});
  const [message, setMessage] = useState("Loading weekly template...");
  const [savingDay, setSavingDay] = useState<number | null>(null);
  const [togglingDay, setTogglingDay] = useState<number | null>(null);
  const [copySource, setCopySource] = useState<number | null>(null);
  const [copyTargets, setCopyTargets] = useState<number[]>([]);
  const [copying, setCopying] = useState(false);

  async function load() {
    const body = await api<{ days: DayTemplate[] }>("/api/v1/me/doctor/availability/week");
    setDays(body.days);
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

  function expand(dayOfWeek: number) {
    if (expandedDay === dayOfWeek) {
      setExpandedDay(null);
      return;
    }
    const day = days?.find((d) => d.dayOfWeek === dayOfWeek);
    if (day) setDrafts((current) => ({ ...current, [dayOfWeek]: current[dayOfWeek] ?? draftFromDay(day) }));
    setExpandedDay(dayOfWeek);
  }

  async function toggleDay(dayOfWeek: number, active: boolean) {
    if (!days) return;
    setTogglingDay(dayOfWeek);
    setMessage("");
    try {
      const body = await api<{ day: DayTemplate }>(`/api/v1/me/doctor/availability/week/${dayOfWeek}`, {
        method: "PATCH",
        body: JSON.stringify({ active }),
      });
      setDays(days.map((d) => (d.dayOfWeek === dayOfWeek ? body.day : d)));
      setDrafts((current) => ({ ...current, [dayOfWeek]: draftFromDay(body.day) }));
      if (active) setExpandedDay(dayOfWeek);
    } catch (error) {
      setMessage((error as Error).message);
    } finally {
      setTogglingDay(null);
    }
  }

  async function saveDay(dayOfWeek: number) {
    const draft = drafts[dayOfWeek];
    if (!draft) return;
    const preview = previewDraft(draft);
    if (preview.error) {
      setMessage(preview.error);
      return;
    }
    setSavingDay(dayOfWeek);
    setMessage("Saving...");
    try {
      const body = await api<{ day: DayTemplate }>(`/api/v1/me/doctor/availability/week/${dayOfWeek}`, {
        method: "PUT",
        body: JSON.stringify(draft),
      });
      setDays((current) => current?.map((d) => (d.dayOfWeek === dayOfWeek ? body.day : d)) ?? current);
      setDrafts((current) => ({ ...current, [dayOfWeek]: draftFromDay(body.day) }));
      setMessage(`${DAY_NAMES_FULL[dayOfWeek]} hours saved.`);
    } catch (error) {
      setMessage((error as Error).message);
    } finally {
      setSavingDay(null);
    }
  }

  async function submitCopy() {
    if (copySource === null || !copyTargets.length) return;
    setCopying(true);
    setMessage("");
    try {
      const body = await api<{ days: DayTemplate[] }>(`/api/v1/me/doctor/availability/week/${copySource}/copy`, {
        method: "POST",
        body: JSON.stringify({ targetDays: copyTargets }),
      });
      setDays((current) => {
        if (!current) return current;
        const updated = new Map(body.days.map((d) => [d.dayOfWeek, d]));
        return current.map((d) => updated.get(d.dayOfWeek) ?? d);
      });
      setDrafts((current) => {
        const next = { ...current };
        for (const day of body.days) next[day.dayOfWeek] = draftFromDay(day);
        return next;
      });
      setMessage(`Copied ${DAY_NAMES_FULL[copySource]}'s hours to ${copyTargets.length} day${copyTargets.length > 1 ? "s" : ""}.`);
      setCopySource(null);
      setCopyTargets([]);
    } catch (error) {
      setMessage((error as Error).message);
    } finally {
      setCopying(false);
    }
  }

  const weekSummary = useMemo(() => {
    if (!days) return null;
    return days.reduce((sum, d) => sum + (d.active ? d.slotCount : 0), 0);
  }, [days]);

  if (!days) {
    return <p className="text-sm text-slate-600">{message}</p>;
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900">
        <strong>Weekly template</strong> defines your recurring hours — they repeat every week until you change them. About{" "}
        <strong>{weekSummary}</strong> appointment slots per week from this template. Use <strong>Blocks &amp; Leaves</strong> for
        one-time exceptions like a conference day or vacation.
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {days.map((day) => (
          <button
            key={day.dayOfWeek}
            type="button"
            onClick={() => expand(day.dayOfWeek)}
            aria-pressed={expandedDay === day.dayOfWeek}
            className={`flex w-24 shrink-0 flex-col items-center rounded-xl border px-2 py-3 text-sm transition ${
              expandedDay === day.dayOfWeek
                ? "border-teal-700 bg-teal-50"
                : day.active
                  ? "border-(--line) bg-white hover:border-teal-700"
                  : "border-(--line) bg-slate-50"
            }`}
          >
            <span className="font-semibold">{DAY_NAMES_SHORT[day.dayOfWeek]}</span>
            <span className={`mt-1 text-xs ${day.active ? "text-teal-800" : "text-slate-400"}`}>{day.active ? `${day.slotCount} slots` : "Off"}</span>
          </button>
        ))}
      </div>

      <p role="status" aria-live="polite" className="text-sm text-slate-600">
        {message}
      </p>

      <ul className="space-y-3">
        {days.map((day) => {
          const isExpanded = expandedDay === day.dayOfWeek;
          const draft = drafts[day.dayOfWeek] ?? draftFromDay(day);
          const preview = isExpanded ? previewDraft(draft) : null;

          return (
            <li key={day.dayOfWeek} className={`rounded-2xl border bg-white shadow-sm ${isExpanded ? "border-teal-700" : "border-(--line)"}`}>
              <div className="flex flex-wrap items-center gap-3 px-5 py-4">
                <button
                  type="button"
                  role="switch"
                  aria-checked={day.active}
                  aria-label={`Turn ${DAY_NAMES_FULL[day.dayOfWeek]} ${day.active ? "off" : "on"}`}
                  disabled={togglingDay === day.dayOfWeek}
                  onClick={() => void toggleDay(day.dayOfWeek, !day.active)}
                  className={`relative h-6 w-11 shrink-0 rounded-full transition disabled:opacity-60 ${day.active ? "bg-emerald-600" : "bg-slate-300"}`}
                >
                  <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition ${day.active ? "left-[22px]" : "left-0.5"}`} />
                </button>
                <button type="button" onClick={() => expand(day.dayOfWeek)} className="flex flex-1 flex-wrap items-center gap-2 text-left">
                  <span className="font-semibold">{DAY_NAMES_FULL[day.dayOfWeek]}</span>
                  {day.active && day.grossStart && day.grossEnd ? (
                    <span className="text-sm text-slate-600">
                      {day.slotCount} slots · {to12h(day.grossStart)} – {to12h(day.grossEnd)} ({day.slotIntervalMinutes} min)
                      {day.breaks.length ? ` · ${day.breaks.length} break${day.breaks.length > 1 ? "s" : ""}` : ""}
                    </span>
                  ) : (
                    <span className="text-sm text-slate-400">Day off</span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCopySource(day.dayOfWeek);
                    setCopyTargets([]);
                  }}
                  disabled={!day.active}
                  title="Copy this day's hours to other days"
                  className="rounded-lg border px-2 py-1 text-xs text-slate-600 hover:border-teal-700 hover:text-teal-800 disabled:opacity-40"
                >
                  Copy to…
                </button>
                <button type="button" onClick={() => expand(day.dayOfWeek)} aria-label={isExpanded ? "Collapse" : "Expand"} className="text-slate-500">
                  {isExpanded ? "▲" : "▼"}
                </button>
              </div>

              {copySource === day.dayOfWeek ? (
                <div className="border-t border-(--line) bg-slate-50 px-5 py-4">
                  <p className="mb-2 text-sm font-medium">Copy {DAY_NAMES_FULL[day.dayOfWeek]}&apos;s hours to:</p>
                  <div className="mb-3 flex flex-wrap gap-3">
                    {days
                      .filter((d) => d.dayOfWeek !== day.dayOfWeek)
                      .map((d) => (
                        <label key={d.dayOfWeek} className="flex items-center gap-1.5 text-sm">
                          <input
                            type="checkbox"
                            checked={copyTargets.includes(d.dayOfWeek)}
                            onChange={(e) =>
                              setCopyTargets((current) => (e.target.checked ? [...current, d.dayOfWeek] : current.filter((x) => x !== d.dayOfWeek)))
                            }
                          />
                          {DAY_NAMES_SHORT[d.dayOfWeek]}
                        </label>
                      ))}
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={!copyTargets.length || copying}
                      onClick={() => void submitCopy()}
                      className="rounded-lg bg-teal-800 px-3 py-1.5 text-sm text-white disabled:opacity-60"
                    >
                      Copy
                    </button>
                    <button type="button" onClick={() => setCopySource(null)} className="rounded-lg border px-3 py-1.5 text-sm">
                      Cancel
                    </button>
                  </div>
                </div>
              ) : null}

              {isExpanded ? (
                <div className="space-y-5 border-t border-(--line) px-5 py-5">
                  <div className="grid gap-4 sm:grid-cols-3">
                    <label className="text-sm font-medium">
                      Start time
                      <input
                        type="time"
                        value={draft.grossStart}
                        onChange={(e) => setDrafts({ ...drafts, [day.dayOfWeek]: { ...draft, grossStart: e.target.value } })}
                        className="mt-1 w-full rounded-lg border px-2 py-2"
                      />
                    </label>
                    <label className="text-sm font-medium">
                      End time
                      <input
                        type="time"
                        value={draft.grossEnd}
                        onChange={(e) => setDrafts({ ...drafts, [day.dayOfWeek]: { ...draft, grossEnd: e.target.value } })}
                        className="mt-1 w-full rounded-lg border px-2 py-2"
                      />
                    </label>
                    <label className="text-sm font-medium">
                      Effective from
                      <input
                        type="date"
                        value={draft.effectiveFrom}
                        onChange={(e) => setDrafts({ ...drafts, [day.dayOfWeek]: { ...draft, effectiveFrom: e.target.value } })}
                        className="mt-1 w-full rounded-lg border px-2 py-2"
                      />
                    </label>
                  </div>

                  <div>
                    <p className="mb-1.5 text-sm font-medium">Slot interval</p>
                    <div className="flex flex-wrap gap-1.5">
                      {SLOT_LENGTH_OPTIONS.map((minutes) => (
                        <button
                          key={minutes}
                          type="button"
                          onClick={() => setDrafts({ ...drafts, [day.dayOfWeek]: { ...draft, slotIntervalMinutes: minutes } })}
                          className={`rounded-lg border px-3 py-1.5 text-sm ${
                            draft.slotIntervalMinutes === minutes ? "border-teal-700 bg-teal-800 text-white" : "border-(--line) bg-white text-slate-700"
                          }`}
                        >
                          {minutes}m
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <p className="text-sm font-medium">Break windows (e.g. lunch)</p>
                      <button
                        type="button"
                        onClick={() =>
                          setDrafts({ ...drafts, [day.dayOfWeek]: { ...draft, breaks: [...draft.breaks, { start: "13:00", end: "14:00" }] } })
                        }
                        className="text-sm font-medium text-teal-800 hover:underline"
                      >
                        + Add break
                      </button>
                    </div>
                    {draft.breaks.length ? (
                      <ul className="space-y-2">
                        {draft.breaks.map((brk, index) => (
                          <li key={index} className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2">
                            <input
                              type="time"
                              value={brk.start}
                              onChange={(e) => {
                                const breaks = draft.breaks.map((b, i) => (i === index ? { ...b, start: e.target.value } : b));
                                setDrafts({ ...drafts, [day.dayOfWeek]: { ...draft, breaks } });
                              }}
                              className="rounded-lg border px-2 py-1"
                            />
                            <span className="text-slate-500">to</span>
                            <input
                              type="time"
                              value={brk.end}
                              onChange={(e) => {
                                const breaks = draft.breaks.map((b, i) => (i === index ? { ...b, end: e.target.value } : b));
                                setDrafts({ ...drafts, [day.dayOfWeek]: { ...draft, breaks } });
                              }}
                              className="rounded-lg border px-2 py-1"
                            />
                            <button
                              type="button"
                              onClick={() => setDrafts({ ...drafts, [day.dayOfWeek]: { ...draft, breaks: draft.breaks.filter((_, i) => i !== index) } })}
                              className="ml-auto text-sm text-rose-800 hover:underline"
                            >
                              Remove
                            </button>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-sm text-slate-500">No breaks — the full window is bookable.</p>
                    )}
                  </div>

                  <div className="rounded-xl border border-(--line) bg-slate-50 px-4 py-3">
                    <p className="text-sm font-medium">Generated slot preview</p>
                    {preview?.error ? (
                      <p className="mt-1 text-sm text-rose-700">{preview.error}</p>
                    ) : (
                      <>
                        <p className="mb-2 text-xs text-slate-500">
                          {preview?.slots.length ?? 0} appointment slots · {draft.slotIntervalMinutes} min each
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {preview?.slots.map((slot) => (
                            <span key={slot} className="rounded-md bg-emerald-100 px-2 py-1 text-xs text-emerald-900">
                              {to12h(slot)}
                            </span>
                          ))}
                        </div>
                      </>
                    )}
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={savingDay === day.dayOfWeek}
                      onClick={() => void saveDay(day.dayOfWeek)}
                      className="rounded-lg bg-teal-800 px-4 py-2 text-sm text-white disabled:opacity-60"
                    >
                      Save {DAY_NAMES_FULL[day.dayOfWeek]}
                    </button>
                    <button type="button" onClick={() => setExpandedDay(null)} className="rounded-lg border px-4 py-2 text-sm">
                      Close
                    </button>
                  </div>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
