"use client";

import { useState } from "react";
import { ui } from "@/src/components/ui";

type Option = { id: string; name: string };
type Fee = { id: string; doctorName: string; departmentName: string; visitType: string; amountMinor: number; effectiveFrom: string };

const visitTypes = [
  ["NEW", "New consultation"],
  ["FOLLOW_UP", "Follow-up"],
  ["TELEHEALTH", "Telehealth"],
  ["ROUTINE_CHECKUP", "Routine checkup"],
  ["PROCEDURE", "Procedure"],
  ["WALK_IN", "Walk-in"],
] as const;

export function FeeManager({ doctors, departments, fees }: { doctors: Option[]; departments: Option[]; fees: Fee[] }) {
  const [form, setForm] = useState({ doctorId: doctors[0]?.id ?? "", departmentId: departments[0]?.id ?? "", visitType: "NEW", amount: "", effectiveFrom: new Date().toISOString().slice(0, 10) });
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    const response = await fetch("/api/v1/admin/fees", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ doctorId: form.doctorId, departmentId: form.departmentId, visitType: form.visitType, amountMinor: Math.round(Number(form.amount) * 100), effectiveFrom: form.effectiveFrom }),
    });
    const body = await response.json().catch(() => null);
    setSaving(false);
    setMessage(response.ok ? "Fee published. New bookings use it from the effective date; existing appointments keep their quoted fee." : body?.error ?? "Unable to save fee.");
    if (response.ok) window.location.reload();
  }

  return (
    <div className="space-y-6">
      <form onSubmit={save} className={`${ui.card} grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-5`}>
        <label className={ui.label}>Doctor<select className={ui.input} value={form.doctorId} onChange={(e) => setForm({ ...form, doctorId: e.target.value })}>{doctors.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}</select></label>
        <label className={ui.label}>Department<select className={ui.input} value={form.departmentId} onChange={(e) => setForm({ ...form, departmentId: e.target.value })}>{departments.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}</select></label>
        <label className={ui.label}>Visit type<select className={ui.input} value={form.visitType} onChange={(e) => setForm({ ...form, visitType: e.target.value })}>{visitTypes.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
        <label className={ui.label}>Fee (NPR)<input className={ui.input} type="number" min="1" step="0.01" required value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></label>
        <label className={ui.label}>Effective from<input className={ui.input} type="date" required value={form.effectiveFrom} onChange={(e) => setForm({ ...form, effectiveFrom: e.target.value })} /></label>
        <div className="sm:col-span-2 lg:col-span-5"><button className={ui.primary} disabled={saving}>{saving ? "Publishing…" : "Publish fee"}</button>{message ? <p role="status" className="mt-2 text-sm text-slate-700">{message}</p> : null}</div>
      </form>
      <div className={`${ui.card} overflow-hidden`}>
        <div className="border-b border-(--line) p-5"><h2 className="font-semibold">Current fee schedule</h2><p className="mt-1 text-sm text-slate-600">Fees are versioned so a price change never alters an appointment already booked.</p></div>
        <div className="divide-y divide-(--line)">{fees.map((fee) => <div key={fee.id} className="grid gap-1 p-4 text-sm sm:grid-cols-[1.4fr_1fr_1fr_auto] sm:items-center"><span className="font-medium">{fee.doctorName}</span><span className="text-slate-600">{fee.departmentName} · {fee.visitType}</span><span className="text-slate-600">From {fee.effectiveFrom}</span><strong>NPR {(fee.amountMinor / 100).toLocaleString("en-NP")}</strong></div>)}</div>
      </div>
    </div>
  );
}
