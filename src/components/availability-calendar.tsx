"use client";

import { useEffect, useMemo, useState } from "react";
import { api } from "@/src/lib/api";
import {
  addDateOnlyDays,
  formatDateOnly,
  formatKathmanduTime,
  kathmanduDateString,
  kathmanduHour,
} from "@/src/lib/clinic-time";

type CalendarDate = { date: string; available: boolean; slotCount: number };
type Slot = { startsAt: string; endsAt: string; estimatedMinutes: number };

const QUICK_DAYS = 3;

function parts(iso: string, today: string) {
  const offset = Math.round(
    (new Date(`${iso}T00:00:00.000Z`).getTime() - new Date(`${today}T00:00:00.000Z`).getTime()) / 86_400_000,
  );
  return {
    relative: offset === 0 ? "Today" : offset === 1 ? "Tomorrow" : formatDateOnly(iso, { weekday: "short" }),
    weekday: formatDateOnly(iso, { weekday: "long" }),
    day: Number(iso.slice(8, 10)),
    month: formatDateOnly(iso, { month: "short" }),
    long: formatDateOnly(iso, { weekday: "long", month: "long", day: "numeric" }),
  };
}

function period(slot: Slot) {
  const hour = kathmanduHour(new Date(slot.startsAt));
  return hour < 12 ? "Morning" : hour < 17 ? "Afternoon" : "Evening";
}

/**
 * Date and time picker. Shows today plus the next two days as always-visible cards (with an
 * explicit "No times" state instead of silently hiding them), surfaces the next available date
 * when those days are full, and tucks the rest of the window behind "More dates".
 */
export function AvailabilityCalendar({
  doctorId,
  visitType = "NEW",
  days = 28,
  onSelectSlot,
  selectedSlot,
  onAvailabilityChecked,
  onDatesLoaded,
}: {
  doctorId: string;
  visitType?: string;
  days?: number;
  onSelectSlot?: (slot: Slot) => void;
  selectedSlot?: Slot | null;
  onAvailabilityChecked?: (hasAnyAvailableDate: boolean) => void;
  onDatesLoaded?: (dates: CalendarDate[]) => void;
}) {
  const today = useMemo(() => kathmanduDateString(new Date()), []);
  const [dates, setDates] = useState<CalendarDate[]>([]);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [showMore, setShowMore] = useState(false);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [loadingDates, setLoadingDates] = useState(true);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dateRequestVersion, setDateRequestVersion] = useState(0);

  useEffect(() => {
    if (!doctorId) return;
    let active = true;
    void Promise.resolve()
      .then(() => {
        if (!active) return;
        setLoadingDates(true);
        setError(null);
      })
      .then(() => api<{ dates: CalendarDate[] }>(`/api/v1/doctors/${doctorId}/availability/calendar?from=${today}&days=${days}&visitType=${visitType}`))
      .then((body) => {
        if (!active) return;
        setDates(body.dates);
        const firstOpen = body.dates.find((row) => row.available);
        setSelectedDate(firstOpen?.date ?? null);
        setShowMore(false);
        onAvailabilityChecked?.(Boolean(firstOpen));
        onDatesLoaded?.(body.dates);
      })
      .catch((cause: Error) => {
        if (active) {
          setDates([]);
          setSelectedDate(null);
          setSlots([]);
          setError(cause.message);
        }
      })
      .finally(() => {
        if (active) setLoadingDates(false);
      });
    return () => {
      active = false;
    };
    // onAvailabilityChecked/onDatesLoaded are excluded: callers pass a fresh inline function every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doctorId, today, days, visitType, dateRequestVersion]);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (!active) return;
      if (!doctorId || !selectedDate) {
        setSlots([]);
        return;
      }
      setLoadingSlots(true);
      void api<{ slots: Slot[] }>(`/api/v1/doctors/${doctorId}/availability?date=${selectedDate}&visitType=${visitType}`)
        .then((body) => {
          if (active) setSlots(body.slots);
        })
        .catch((cause: Error) => {
          if (active) setError(cause.message);
        })
        .finally(() => {
          if (active) setLoadingSlots(false);
        });
    });
    return () => {
      active = false;
    };
  }, [doctorId, selectedDate, visitType]);

  const byDate = useMemo(() => new Map(dates.map((row) => [row.date, row])), [dates]);
  const quick = Array.from({ length: QUICK_DAYS }, (_, index) => addDateOnlyDays(today, index));
  const quickAvailable = quick.some((date) => byDate.get(date)?.available);
  const nextAvailable = dates.find((row) => row.available && !quick.includes(row.date));
  const later = dates.filter((row) => row.available && !quick.includes(row.date));
  const selectedIsLater = Boolean(selectedDate && !quick.includes(selectedDate));

  function card(date: string, row: CalendarDate | undefined, highlight = false) {
    const label = parts(date, today);
    const open = Boolean(row?.available);
    const isSelected = selectedDate === date;
    return (
      <button
        key={date}
        type="button"
        disabled={!open}
        aria-pressed={isSelected}
        aria-label={`${label.long}, ${open ? `${row?.slotCount} times open` : "no times available"}`}
        onClick={() => setSelectedDate(date)}
        className={`flex min-h-20 flex-col items-center justify-center rounded-xl border px-2 py-3 text-center text-sm transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
          !open
            ? "cursor-not-allowed border-(--line) bg-slate-50 text-slate-400"
            : isSelected
              ? "border-teal-700 bg-teal-800 text-white"
              : highlight
                ? "border-teal-600 bg-teal-50 text-teal-900 hover:border-teal-700"
                : "border-(--line) bg-white text-slate-700 hover:border-teal-700"
        }`}
      >
        <span className="text-xs font-semibold uppercase">{label.relative}</span>
        <span className="text-base font-bold">{label.month} {label.day}</span>
        <span className="text-xs">{open ? `${row?.slotCount} open` : "No times"}</span>
      </button>
    );
  }

  if (loadingDates) return <p className="text-sm text-slate-500" role="status">Loading availability…</p>;

  const grouped = (["Morning", "Afternoon", "Evening"] as const)
    .map((name) => ({ name, items: slots.filter((slot) => period(slot) === name) }))
    .filter((group) => group.items.length);

  return (
    <div className="space-y-4">
      {error ? (
        <div role="alert" className="space-y-2 text-sm text-rose-700">
          <p>Could not load appointment availability: {error}</p>
          <button
            type="button"
            disabled={loadingDates}
            onClick={() => setDateRequestVersion((version) => version + 1)}
            className="min-h-11 font-semibold underline underline-offset-2 disabled:opacity-50"
          >
            Try again
          </button>
        </div>
      ) : null}

      {!error ? (
        <>
          <div role="group" aria-label="Choose a date" className="grid grid-cols-3 gap-2 sm:gap-3">
            {quick.map((date) => card(date, byDate.get(date)))}
          </div>

          {!quickAvailable ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900" role="status">
              {nextAvailable ? (
                <>
                  <p className="font-semibold">No times in the next 3 days.</p>
                  <p className="mt-1">Next available: <strong>{parts(nextAvailable.date, today).long}</strong> ({nextAvailable.slotCount} open).</p>
                </>
              ) : (
                <p className="font-semibold">No open dates in the next {days} days. Join the waitlist below and we will notify you.</p>
              )}
            </div>
          ) : null}
        </>
      ) : null}

      {!error && later.length ? (
        <div>
          <button
            type="button"
            aria-expanded={showMore || selectedIsLater}
            onClick={() => setShowMore((value) => !value)}
            className="min-h-11 text-sm font-semibold text-teal-800 underline underline-offset-2"
          >
            {showMore || selectedIsLater ? "Hide later dates" : `More dates (${later.length} available)`}
          </button>
          {showMore || selectedIsLater ? (
            <div role="group" aria-label="Later dates" className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
              {later.map((row) => card(row.date, row, !quickAvailable && row.date === nextAvailable?.date))}
            </div>
          ) : null}
        </div>
      ) : null}

      {!error && selectedDate ? (
        <div aria-live="polite">
          <p className="mb-2 text-sm font-semibold text-slate-800">Times on {parts(selectedDate, today).long}</p>
          {loadingSlots ? (
            <p className="text-sm text-slate-500">Loading times…</p>
          ) : grouped.length ? (
            <div className="space-y-3">
              {grouped.map((group) => (
                <div key={group.name}>
                  <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">{group.name}</p>
                  <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
                    {group.items.map((slot) => {
                      const chosen = selectedSlot?.startsAt === slot.startsAt;
                      return (
                        <li key={slot.startsAt}>
                          <button
                            type="button"
                            onClick={() => onSelectSlot?.(slot)}
                            aria-pressed={chosen}
                            aria-label={`${formatKathmanduTime(new Date(slot.startsAt))}, approximately ${slot.estimatedMinutes} minutes`}
                            className={`flex min-h-14 w-full flex-col items-center justify-center rounded-lg border px-2 py-1 text-sm font-medium ${chosen ? "border-teal-700 bg-teal-800 text-white" : "border-(--line) bg-white hover:border-teal-700"}`}
                          >
                            {formatKathmanduTime(new Date(slot.startsAt))}
                            <span className="text-xs font-normal">~{slot.estimatedMinutes} min</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-600">No open slots this date.</p>
          )}
        </div>
      ) : null}
    </div>
  );
}
