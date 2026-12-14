"use client";

const PRIORITIES = [
  { value: "ROUTINE", label: "Routine" },
  { value: "URGENT", label: "Urgent" },
  { value: "EMERGENCY", label: "Emergency" },
] as const;

export function AppointmentPrioritySelect({
  appointmentId,
  patientName,
  value,
  disabled = false,
  onChange,
}: {
  appointmentId: string;
  patientName: string;
  value: string;
  disabled?: boolean;
  onChange: (priority: string) => void;
}) {
  return (
    <label className="inline-flex min-h-11 items-center gap-2 text-sm">
      <span className="sr-only">Triage priority for {patientName}</span>
      <select
        id={`priority-${appointmentId}`}
        aria-label={`Triage priority for ${patientName}`}
        value={value}
        disabled={disabled}
        onChange={(event) => {
          const next = event.target.value;
          if (next === value) return;
          if ((next === "URGENT" || next === "EMERGENCY") && !window.confirm(`Assign ${next.toLowerCase()} priority to ${patientName}? Use this only after clinical assessment.`)) {
            event.currentTarget.value = value;
            return;
          }
          onChange(next);
        }}
        className="min-h-11 rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-900 disabled:cursor-wait disabled:opacity-60"
      >
        {PRIORITIES.map((priority) => (
          <option key={priority.value} value={priority.value}>{priority.label}</option>
        ))}
      </select>
    </label>
  );
}
