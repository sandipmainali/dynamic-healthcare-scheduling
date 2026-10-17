"use client";

import { formatWhen } from "@/src/lib/api";

export type AlternativeSlot = { doctorId: string; doctorName: string | null; startsAt: string; endsAt: string; estimatedMinutes: number };

type Props = {
  todayFull: boolean;
  checked: boolean;
  onCheckedChange: (value: boolean) => void;
  departmentName?: string;
  alternatives: AlternativeSlot[] | null;
  alternativesLoading: boolean;
  onShowAlternatives: () => void;
  onPickAlternative: (slot: AlternativeSlot) => void;
};

/**
 * Shown under the time picker once the patient has chosen a later slot. Mirrors what leading
 * hospital portals offer: keep the confirmed booking, optionally be told if an earlier time opens
 * (nothing changes unless they accept), or see other doctors with times today.
 */
export function EarlierSlotOptions({
  todayFull,
  checked,
  onCheckedChange,
  departmentName,
  alternatives,
  alternativesLoading,
  onShowAlternatives,
  onPickAlternative,
}: Props) {
  return (
    <section aria-labelledby="earlier-heading" className="space-y-3 rounded-xl border border-teal-200 bg-teal-50/60 p-4">
      <div>
        <h3 id="earlier-heading" className="font-semibold text-teal-950">
          {todayFull ? "No more times today with this doctor" : "Need to be seen sooner?"}
        </h3>
        <p className="mt-1 text-sm text-slate-700">
          Your later time is secured when you book it. If an earlier time opens up because someone cancels, we can offer it to you first.
        </p>
      </div>
      <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg bg-white p-3 text-sm ring-1 ring-(--line)">
        <input
          type="checkbox"
          checked={checked}
          onChange={(event) => onCheckedChange(event.target.checked)}
          className="mt-0.5 h-5 w-5 accent-teal-800"
        />
        <span>
          <span className="font-medium text-slate-900">Notify me if an earlier appointment becomes available</span>
          <span className="mt-0.5 block text-xs text-slate-600">
            You keep your booking until you accept. An offered time is held for you for 10 minutes, and you can decline at no cost.
          </span>
        </span>
      </label>
      <div>
        <p className="text-sm font-medium text-slate-800">Other options</p>
        <button
          type="button"
          onClick={onShowAlternatives}
          disabled={alternativesLoading}
          className="mt-1 min-h-11 rounded-lg border border-teal-700 bg-white px-4 text-sm font-medium text-teal-900 disabled:opacity-60"
        >
          {alternativesLoading ? "Checking…" : `See other ${departmentName ? `${departmentName} ` : ""}doctors today`}
        </button>
        {alternatives ? (
          alternatives.length ? (
            <ul className="mt-2 grid gap-2 sm:grid-cols-2">
              {alternatives.map((slot) => (
                <li key={`${slot.doctorId}-${slot.startsAt}`}>
                  <button
                    type="button"
                    onClick={() => onPickAlternative(slot)}
                    className="w-full rounded-lg border border-(--line) bg-white p-3 text-left text-sm hover:border-teal-700"
                  >
                    <span className="block font-medium">{formatWhen(slot.startsAt)}</span>
                    <span className="block text-slate-600">{slot.doctorName ?? "Doctor"} · {slot.estimatedMinutes} min</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p role="status" className="mt-2 text-sm text-slate-600">No other doctors have open times today.</p>
          )
        ) : null}
      </div>
    </section>
  );
}
