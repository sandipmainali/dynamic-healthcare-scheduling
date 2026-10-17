"use client";

import { useEffect, useState } from "react";
import { ui } from "@/src/components/ui";

type Option = { id: string; name: string };
type Fee = { id: string; scope: "GLOBAL" | "DOCTOR"; doctorName: string; departmentName: string; visitType: string; amountMinor: number; effectiveFrom: string };

const visitTypes = [
  ["NEW", "New consultation"],
  ["FOLLOW_UP", "Follow-up"],
  ["TELEHEALTH", "Telehealth"],
  ["PROCEDURE", "Procedure"],
  ["ROUTINE_CHECKUP", "Routine checkup"],
  ["WALK_IN", "Walk-in"],
] as const;

const reasonCodes = [
  ["ANNUAL_REVIEW", "Annual price review"],
  ["SENIOR_CONSULTANT_PREMIUM", "Senior consultant premium"],
  ["SPECIALTY_COMPLEXITY", "Specialty complexity"],
  ["REGULATORY_CHANGE", "Regulatory change"],
  ["DATA_CORRECTION", "Data correction"],
] as const;

function today() {
  return new Date().toISOString().slice(0, 10);
}

export function FeeManager({ doctors, departments, fees }: { doctors: (Option & { departmentIds: string[] })[]; departments: Option[]; fees: Fee[] }) {
  const firstDepartment = departments.find((row) => doctors.some((doctor) => doctor.departmentIds.includes(row.id))) ?? departments[0];
  const [form, setForm] = useState({ scope: "GLOBAL", doctorId: doctors.find((doctor) => doctor.departmentIds.includes(firstDepartment?.id ?? ""))?.id ?? "", departmentId: firstDepartment?.id ?? "", visitType: "NEW", amount: "", effectiveFrom: today(), reasonCode: "ANNUAL_REVIEW", reasonNote: "" });
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<Fee | null>(null);
  const [deleting, setDeleting] = useState(false);
  const isDoctorOverride = form.scope === "DOCTOR";
  const departmentDoctors = doctors.filter((doctor) => doctor.departmentIds.includes(form.departmentId));

  useEffect(() => {
    if (!pendingDelete) return;
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape" && !deleting) setPendingDelete(null);
    }
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [pendingDelete, deleting]);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    const response = await fetch("/api/v1/admin/fees", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        scope: form.scope,
        doctorId: isDoctorOverride ? form.doctorId : undefined,
        departmentId: isDoctorOverride ? form.departmentId : undefined,
        visitType: form.visitType,
        amountMinor: Math.round(Number(form.amount) * 100),
        effectiveFrom: form.effectiveFrom,
        reasonCode: form.reasonCode,
        reasonNote: form.reasonNote || undefined,
      }),
    });
    const body = await response.json().catch(() => null);
    setSaving(false);
    setMessage(response.ok ? "Fee scheduled. Existing appointments keep their quoted fee." : body?.error ?? "Unable to save fee.");
    if (response.ok) window.location.reload();
  }

  async function removeOverride() {
    if (!pendingDelete) return;
    setDeleting(true);
    setMessage("");
    const response = await fetch(`/api/v1/admin/fees/${pendingDelete.id}`, { method: "DELETE" });
    const body = await response.json().catch(() => null);
    setDeleting(false);
    setPendingDelete(null);
    if (response.ok) {
      setMessage("Doctor override removed. New bookings will use the global default.");
      window.location.reload();
    } else {
      setMessage(body?.error ?? "Unable to remove the doctor override.");
    }
  }

  return (
    <div className="space-y-6">
      <form onSubmit={save} className={`${ui.card} grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4`}>
        <label className={ui.label}>Fee level<select className={ui.input} value={form.scope} onChange={(e) => setForm({ ...form, scope: e.target.value })}><option value="GLOBAL">Global default</option><option value="DOCTOR">Doctor override</option></select></label>
        {isDoctorOverride ? <label className={ui.label}>Department<select className={ui.input} value={form.departmentId} onChange={(e) => setForm({ ...form, departmentId: e.target.value, doctorId: doctors.find((doctor) => doctor.departmentIds.includes(e.target.value))?.id ?? "" })}>{departments.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}</select></label> : null}
        {isDoctorOverride ? <label className={ui.label}>Doctor<select className={ui.input} value={form.doctorId} disabled={!departmentDoctors.length} onChange={(e) => setForm({ ...form, doctorId: e.target.value })}>{departmentDoctors.length ? departmentDoctors.map((row) => <option key={row.id} value={row.id}>{row.name}</option>) : <option value="">No doctors in this department</option>}</select></label> : null}
        <label className={ui.label}>Visit type<select className={ui.input} value={form.visitType} onChange={(e) => setForm({ ...form, visitType: e.target.value })}>{visitTypes.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
        <label className={ui.label}>Fee (NPR)<input className={ui.input} type="number" min="1" step="0.01" required value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></label>
        <label className={ui.label}>Effective from<input className={ui.input} type="date" min={today()} required value={form.effectiveFrom} onChange={(e) => setForm({ ...form, effectiveFrom: e.target.value })} /></label>
        <label className={ui.label}>Reason<select className={ui.input} value={form.reasonCode} onChange={(e) => setForm({ ...form, reasonCode: e.target.value })}>{reasonCodes.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
        <label className={ui.label}>Notes (optional)<input className={ui.input} value={form.reasonNote} onChange={(e) => setForm({ ...form, reasonNote: e.target.value })} /></label>
        <div className="sm:col-span-2 lg:col-span-4"><button className={ui.primary} disabled={saving || (isDoctorOverride && !form.doctorId)}>{saving ? "Scheduling…" : "Schedule fee"}</button>{message ? <p role="status" className="mt-2 text-sm text-slate-700">{message}</p> : null}</div>
      </form>
      <div className={`${ui.card} overflow-hidden`}>
        <div className="border-b border-(--line) p-5"><h2 className="font-semibold">Current and upcoming fee schedule</h2><p className="mt-1 text-sm text-slate-600">Doctor overrides take precedence over the global default for the same visit type.</p></div>
        <div className="divide-y divide-(--line)">{fees.map((fee) => <div key={fee.id} className="grid gap-1 p-4 text-sm sm:grid-cols-[1.2fr_1.4fr_1fr_auto_auto] sm:items-center"><span className="font-medium">{fee.scope === "GLOBAL" ? "Global default" : fee.doctorName}</span><span className="text-slate-600">{fee.departmentName} · {fee.visitType}</span><span className="text-slate-600">From {fee.effectiveFrom}</span><strong>NPR {(fee.amountMinor / 100).toLocaleString("en-NP")}</strong>{fee.scope === "DOCTOR" ? <button type="button" onClick={() => setPendingDelete(fee)} aria-label={`Remove ${fee.doctorName} ${fee.visitType} override`} title="Remove doctor override" className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-rose-300 text-rose-800 hover:bg-rose-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-700"><svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 7h16M10 11v6m4-6v6M6 7l1 13h10l1-13M9 7V4h6v3" strokeLinecap="round" strokeLinejoin="round" /></svg></button> : <span aria-hidden="true" />}</div>)}</div>
      </div>
      {pendingDelete ? <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !deleting) setPendingDelete(null); }}>
        <section role="dialog" aria-modal="true" aria-labelledby="remove-fee-title" aria-describedby="remove-fee-description" className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
          <h2 id="remove-fee-title" className="text-lg font-semibold text-slate-900">Remove doctor override?</h2>
          <p id="remove-fee-description" className="mt-2 text-sm leading-6 text-slate-700">Remove the <strong>{pendingDelete.doctorName}</strong> override for <strong>{pendingDelete.visitType}</strong>? New bookings will fall back to the global default fee. Existing bookings and payment records will not change.</p>
          <div className="mt-6 flex justify-end gap-3">
            <button type="button" disabled={deleting} onClick={() => setPendingDelete(null)} className={ui.secondary}>Keep override</button>
            <button type="button" disabled={deleting} onClick={() => void removeOverride()} className={ui.dangerSolid}>{deleting ? "Removing…" : "Remove override"}</button>
          </div>
        </section>
      </div> : null}
    </div>
  );
}
