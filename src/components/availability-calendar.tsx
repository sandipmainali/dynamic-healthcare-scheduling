"use client";

import { useEffect, useMemo, useState } from "react";
import { api, formatWhen } from "@/src/lib/api";

type CalendarDate = { date: string; available: boolean; slotCount: number };
type Slot = { startsAt: string; endsAt: string; estimatedMinutes: number };

function toDateLabel(iso: string, today: string) {
  const date = new Date(`${iso}T00:00:00`);
  const todayDate = new Date(`${today}T00:00:00`);
  const dayOffset = Math.round((date.getTime() - todayDate.getTime()) / 86_400_000);
  return {
    weekday:
      dayOffset === 0
        ? "Today"
        : dayOffset === 1
          ? "Tomorrow"
          : dayOffset === 2
            ? "In 2 days"
            : date.toLocaleDateString(undefined, { weekday: "short" }),
    day: date.toLocaleDateString(undefined, { day: "numeric" }),
    month: date.toLocaleDateString(undefined, { month: "short" }),
  };
}

function localDateString(date: Date) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
}

/**
 * Calendar-first schedule picker: renders a strip of upcoming dates and only lets the user
 * click a date the doctor is actually open on (no more guessing a date and getting an empty
 * slot list). Selecting a date loads that day's real time slots underneath. Used both by the
 * doctor to preview what patients will see, and by the patient booking wizard.
 */
export function AvailabilityCalendar({
  doctorId,
  visitType = "NEW",
  days = 7,
  onSelectSlot,
  selectedSlot,
  onAvailabilityChecked,
}: {
  doctorId: string;
  visitType?: string;
  days?: number;
  onSelectSlot?: (slot: Slot) => void;
  selectedSlot?: Slot | null;
  onAvailabilityChecked?: (hasAnyAvailableDate: boolean) => void;
}) {
  const today = useMemo(() => localDateString(new Date()), []);
  const [dates, setDates] = useState<CalendarDate[]>([]);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [loadingDates, setLoadingDates] = useState(true);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
        onAvailabilityChecked?.(Boolean(firstOpen));
      })
      .catch((cause: Error) => {
        if (active) setError(cause.message);
      })
      .finally(() => {
        if (active) setLoadingDates(false);
      });
    return () => {
      active = false;
    };
    // onAvailabilityChecked is intentionally excluded: callers pass a fresh inline function each
    // render, and including it would refetch the calendar on every parent re-render instead of
    // only when the doctor/date-range/visit type actually changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doctorId, today, days, visitType]);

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

  return (
    <div className="space-y-4">
      {error ? <p className="text-sm text-rose-700">{error}</p> : null}
      <div role="group" aria-label="Choose a date" className="flex gap-2 overflow-x-auto pb-2">
        {loadingDates ? (
          <p className="text-sm text-slate-500">Loading calendar…</p>
        ) : (
          dates.filter((row) => row.available).map((row) => {
              const label = toDateLabel(row.date, today);
              const isSelected = selectedDate === row.date;
              return (
              <button
                key={row.date}
                type="button"
                disabled={!row.available}
                aria-pressed={isSelected}
                aria-label={`${label.weekday} ${label.month} ${label.day}${row.available ? `, ${row.slotCount} slots open` : ", unavailable"}`}
                onClick={() => setSelectedDate(row.date)}
                className={`flex w-16 shrink-0 flex-col items-center rounded-xl border px-2 py-3 text-sm transition ${
                  !row.available
                    ? "cursor-not-allowed border-(--line) bg-slate-50 text-slate-300"
                    : isSelected
                      ? "border-teal-700 bg-teal-800 text-white"
                      : "border-(--line) bg-white text-slate-700 hover:border-teal-700"
                }`}
              >
                <span className="text-xs uppercase">{label.weekday}</span>
                <span className="text-lg font-semibold">{label.day}</span>
                <span className="text-xs">{label.month}</span>
              </button>
              );
            })
        )}
        {!loadingDates && dates.every((row) => !row.available) ? (
          <p className="self-center text-sm text-slate-600">No open dates in the next {days} days.</p>
        ) : null}
      </div>
      {selectedDate ? (
        <div>
          <p className="mb-2 text-sm font-medium text-slate-700">Times on {formatWhen(`${selectedDate}T00:00:00.000Z`).split(",")[0]}</p>
          {loadingSlots ? (
            <p className="text-sm text-slate-500">Loading times…</p>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {slots.map((slot) => (
                <li key={slot.startsAt}>
                  <button
                    type="button"
                    onClick={() => onSelectSlot?.(slot)}
                    aria-pressed={selectedSlot?.startsAt === slot.startsAt}
                    className={`rounded-lg border px-3 py-1.5 text-sm ${
                      selectedSlot?.startsAt === slot.startsAt ? "border-teal-700 bg-teal-50 text-teal-900" : "border-(--line) bg-white"
                    }`}
                  >
                    {new Date(slot.startsAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </button>
                </li>
              ))}
              {!slots.length ? <li className="text-sm text-slate-600">No open slots this date.</li> : null}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}
