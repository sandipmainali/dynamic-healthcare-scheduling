"use client";

import { useEffect, useState } from "react";

type Rule = { id: string; dayOfWeek: number; startLocalTime: string; endLocalTime: string; effectiveFrom: string; slotIntervalMinutes: number };
const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const slotLengthOptions = [5, 10, 15, 20, 30, 45, 60];
const emptyForm = { dayOfWeek: "1", startLocalTime: "09:00", endLocalTime: "17:00", effectiveFrom: new Date().toISOString().slice(0, 10), slotIntervalMinutes: "15" };

/**
 * The API stores/returns a rule's wall-clock time as a UTC epoch date
 * (e.g. "1970-01-01T09:00:00.000Z") so it's the same regardless of server or
 * browser timezone. Extract the "HH:mm" straight from the ISO string instead of
 * naively slicing the first 5 characters (which used to grab "1970-").
 */
function wallTime(value: string): string {
  const match = /T(\d{2}):(\d{2})/.exec(value);
  return match ? `${match[1]}:${match[2]}` : value.slice(0, 5);
}

function formatWallTime(value: string): string {
  const [hours, minutes] = wallTime(value).split(":").map(Number);
  const period = hours >= 12 ? "PM" : "AM";
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${hour12}:${String(minutes).padStart(2, "0")} ${period}`;
}

export function AvailabilityRuleEditor() {
  const [rules, setRules] = useState<Rule[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [message, setMessage] = useState("Loading availability...");

  async function load() {
    const response = await fetch("/api/v1/me/doctor/availability");
    const body = await response.json();
    if (!response.ok) throw new Error(body.error);
    setRules(body.rules);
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

  function startEdit(rule: Rule) {
    setEditingId(rule.id);
    setForm({
      dayOfWeek: String(rule.dayOfWeek),
      startLocalTime: wallTime(rule.startLocalTime),
      endLocalTime: wallTime(rule.endLocalTime),
      effectiveFrom: rule.effectiveFrom.slice(0, 10),
      slotIntervalMinutes: String(rule.slotIntervalMinutes),
    });
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(emptyForm);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setMessage(editingId ? "Saving changes..." : "Saving...");
    const payload = { ...form, dayOfWeek: Number(form.dayOfWeek), slotIntervalMinutes: Number(form.slotIntervalMinutes) };
    const response = await fetch(editingId ? `/api/v1/me/doctor/availability/${editingId}` : "/api/v1/me/doctor/availability", {
      method: editingId ? "PUT" : "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
    const body = await response.json().catch(() => ({}));
    setMessage(response.ok ? (editingId ? "Availability updated." : "Availability saved.") : body.error ?? "Unable to save availability");
    if (response.ok) {
      cancelEdit();
      await load();
    }
  }

  async function remove(ruleId: string) {
    setMessage("Removing...");
    const response = await fetch(`/api/v1/me/doctor/availability/${ruleId}`, { method: "DELETE" });
    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      setMessage(body.error ?? "Unable to remove rule");
      return;
    }
    if (editingId === ruleId) cancelEdit();
    setMessage("Rule removed.");
    await load();
  }

  return (
    <div className="space-y-6">
      <form onSubmit={submit} aria-label={editingId ? "Edit availability rule" : "Add availability rule"} className="grid gap-4 rounded-2xl bg-white p-6 shadow-sm sm:grid-cols-3 lg:grid-cols-6">
        <label className="text-sm font-medium">
          Day
          <select value={form.dayOfWeek} onChange={(e) => setForm({ ...form, dayOfWeek: e.target.value })} className="mt-1 w-full rounded-lg border px-2 py-2">
            {days.map((day, index) => (
              <option key={day} value={index}>
                {day}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-medium">
          Start
          <input type="time" required value={form.startLocalTime} onChange={(e) => setForm({ ...form, startLocalTime: e.target.value })} className="mt-1 w-full rounded-lg border px-2 py-2" />
        </label>
        <label className="text-sm font-medium">
          End
          <input type="time" required value={form.endLocalTime} onChange={(e) => setForm({ ...form, endLocalTime: e.target.value })} className="mt-1 w-full rounded-lg border px-2 py-2" />
        </label>
        <label className="text-sm font-medium">
          Slot length
          <select
            value={form.slotIntervalMinutes}
            onChange={(e) => setForm({ ...form, slotIntervalMinutes: e.target.value })}
            className="mt-1 w-full rounded-lg border px-2 py-2"
          >
            {slotLengthOptions.map((minutes) => (
              <option key={minutes} value={minutes}>
                {minutes} min
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-medium">
          Effective from
          <input type="date" required value={form.effectiveFrom} onChange={(e) => setForm({ ...form, effectiveFrom: e.target.value })} className="mt-1 w-full rounded-lg border px-2 py-2" />
        </label>
        <div className="flex items-end gap-2">
          <button className="rounded-lg bg-teal-800 px-4 py-2 text-white">{editingId ? "Save changes" : "Add rule"}</button>
          {editingId ? (
            <button type="button" onClick={cancelEdit} className="rounded-lg border px-4 py-2">
              Cancel
            </button>
          ) : null}
        </div>
      </form>
      <p role="status" aria-live="polite" className="text-sm text-slate-600">
        {message}
      </p>
      <section aria-label="Availability rules" className="rounded-2xl bg-white p-6 shadow-sm">
        <ul className="divide-y">
          {rules.map((rule) => (
            <li key={rule.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <span>
                <span className="font-medium">{days[rule.dayOfWeek]}</span>: {formatWallTime(rule.startLocalTime)} – {formatWallTime(rule.endLocalTime)}
              </span>
              <span className="text-slate-600">{rule.slotIntervalMinutes}-minute slots</span>
              <span className="flex gap-2">
                <button type="button" onClick={() => startEdit(rule)} className="rounded-lg border px-3 py-1 text-sm">
                  Edit
                </button>
                <button type="button" onClick={() => void remove(rule.id)} className="rounded-lg border border-rose-200 px-3 py-1 text-sm text-rose-800">
                  Delete
                </button>
              </span>
            </li>
          ))}
          {!rules.length ? <li className="py-3 text-sm text-slate-600">No availability rules yet.</li> : null}
        </ul>
      </section>
    </div>
  );
}
