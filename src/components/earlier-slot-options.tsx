"use client";

import { formatWhen } from "@/src/lib/api";

export type AlternativeSlot = { doctorId: string; doctorName: string | null; startsAt: string; endsAt: string; estimatedMinutes: number };

type Props = {
  todayFull: boolean;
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
          After your appointment is confirmed, you can ask us to offer you an earlier time if one opens. Your booked time stays in place unless you accept the change.
        </p>
      </div>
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
