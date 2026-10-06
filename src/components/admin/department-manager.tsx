"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/src/lib/api";
import { Alert, Pill, ui } from "@/src/components/ui";

type Department = { id: string; code: string; name: string; description: string | null; active: boolean; doctorCount: number };

export function DepartmentManager({ departments }: { departments: Department[] }) {
  const router = useRouter();
  const [form, setForm] = useState({ name: "", description: "" });
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState({ name: "", description: "" });
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  async function run(action: () => Promise<unknown>, success: string) {
    setBusy(true);
    setFeedback(null);
    try {
      await action();
      setFeedback({ kind: "success", text: success });
      router.refresh();
      return true;
    } catch (cause) {
      setFeedback({ kind: "error", text: cause instanceof Error ? cause.message : "Something went wrong" });
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function create(event: React.FormEvent) {
    event.preventDefault();
    const ok = await run(
      () => api("/api/v1/admin/departments", { method: "POST", body: JSON.stringify({ name: form.name, description: form.description || undefined }) }),
      `Department "${form.name.trim()}" created.`,
    );
    if (ok) setForm({ name: "", description: "" });
  }

  async function saveEdit(department: Department) {
    const ok = await run(
      () => api(`/api/v1/admin/departments/${department.id}`, { method: "PATCH", body: JSON.stringify({ name: draft.name, description: draft.description || null }) }),
      "Department updated.",
    );
    if (ok) setEditing(null);
  }

  function toggleActive(department: Department) {
    void run(
      () => api(`/api/v1/admin/departments/${department.id}`, { method: "PATCH", body: JSON.stringify({ active: !department.active }) }),
      `${department.name} ${department.active ? "deactivated" : "reactivated"}.`,
    );
  }

  return (
    <div className="grid gap-6 xl:grid-cols-3">
      <form onSubmit={create} className={`${ui.card} space-y-4 p-5 xl:col-span-1 xl:self-start`} aria-labelledby="add-department-heading">
        <h2 id="add-department-heading" className="text-lg font-semibold text-slate-900">Add department</h2>
        <div>
          <label htmlFor="dept-name" className={ui.label}>Department name <span aria-hidden="true">*</span></label>
          <input
            id="dept-name"
            required
            minLength={2}
            maxLength={120}
            value={form.name}
            onChange={(event) => setForm({ ...form, name: event.target.value })}
            className={`${ui.input} mt-1`}
            placeholder="e.g. Cardiology"
            autoComplete="off"
          />
        </div>
        <div>
          <label htmlFor="dept-description" className={ui.label}>Description</label>
          <textarea
            id="dept-description"
            rows={4}
            maxLength={1000}
            value={form.description}
            onChange={(event) => setForm({ ...form, description: event.target.value })}
            className={`${ui.input} mt-1`}
            aria-describedby="dept-description-hint"
          />
          <p id="dept-description-hint" className={ui.hint}>Shown to patients when choosing where to book. {form.description.length}/1000</p>
        </div>
        <button type="submit" disabled={busy || form.name.trim().length < 2} className={`${ui.primary} w-full`}>
          {busy ? "Saving…" : "Create department"}
        </button>
      </form>

      <section aria-labelledby="department-list-heading" className="space-y-4 xl:col-span-2">
        <h2 id="department-list-heading" className="text-lg font-semibold text-slate-900">
          All departments <span className="text-sm font-normal text-slate-600">({departments.length})</span>
        </h2>
        {feedback ? <Alert kind={feedback.kind}>{feedback.text}</Alert> : null}
        {departments.length === 0 ? <p className={`${ui.card} p-5 text-sm text-slate-600`}>No departments yet. Create the first one.</p> : null}
        <ul className="space-y-3">
          {departments.map((department) => (
            <li key={department.id} className={`${ui.card} p-4 sm:p-5`}>
              {editing === department.id ? (
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    void saveEdit(department);
                  }}
                  className="space-y-3"
                >
                  <div>
                    <label htmlFor={`name-${department.id}`} className={ui.label}>Department name</label>
                    <input id={`name-${department.id}`} required minLength={2} maxLength={120} value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} className={`${ui.input} mt-1`} />
                  </div>
                  <div>
                    <label htmlFor={`desc-${department.id}`} className={ui.label}>Description</label>
                    <textarea id={`desc-${department.id}`} rows={3} maxLength={1000} value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} className={`${ui.input} mt-1`} />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button type="submit" disabled={busy} className={ui.primary}>Save changes</button>
                    <button type="button" onClick={() => setEditing(null)} className={ui.secondary}>Cancel</button>
                  </div>
                </form>
              ) : (
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-semibold text-slate-900">{department.name}</h3>
                      <Pill tone={department.active ? "green" : "slate"}>{department.active ? "Active" : "Inactive"}</Pill>
                    </div>
                    <p className="mt-1 text-sm text-slate-700">{department.description || <span className="text-slate-600">No description provided.</span>}</p>
                    <p className="mt-2 text-xs text-slate-600">
                      Code {department.code} · {department.doctorCount} assigned doctor{department.doctorCount === 1 ? "" : "s"}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(department.id);
                        setDraft({ name: department.name, description: department.description ?? "" });
                      }}
                      className={ui.secondary}
                      aria-label={`Edit ${department.name}`}
                    >
                      Edit
                    </button>
                    <button type="button" disabled={busy} onClick={() => toggleActive(department)} className={department.active ? ui.danger : ui.secondary} aria-label={`${department.active ? "Deactivate" : "Reactivate"} ${department.name}`}>
                      {department.active ? "Deactivate" : "Reactivate"}
                    </button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
