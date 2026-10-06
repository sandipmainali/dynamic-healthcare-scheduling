"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/src/lib/api";
import { Alert, Pill, ui } from "@/src/components/ui";

type DoctorRow = {
  id: string;
  userId: string;
  name: string;
  email: string;
  licenseNo: string;
  specialization: string | null;
  accountStatus: string;
  active: boolean;
  deactivatedAt: string | null;
  deactivationReason: string | null;
  upcomingAppointments: number;
  departments: { id: string; name: string; primary: boolean }[];
};

type Filter = "ALL" | "ACTIVE" | "INACTIVE";

export function DoctorManager({ doctors, selfUserId }: { doctors: DoctorRow[]; selfUserId: string }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("ALL");
  const [panel, setPanel] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [cancelUpcoming, setCancelUpcoming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  const isLive = (doctor: DoctorRow) => doctor.active && doctor.accountStatus === "ACTIVE";
  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();
    return doctors.filter((doctor) => {
      if (filter === "ACTIVE" && !isLive(doctor)) return false;
      if (filter === "INACTIVE" && isLive(doctor)) return false;
      return !term || [doctor.name, doctor.email, doctor.licenseNo, ...doctor.departments.map((d) => d.name)].some((value) => value.toLowerCase().includes(term));
    });
  }, [doctors, query, filter]);

  async function run<T>(action: () => Promise<T>, success: (result: T) => string) {
    setBusy(true);
    setFeedback(null);
    try {
      const result = await action();
      setFeedback({ kind: "success", text: success(result) });
      setPanel(null);
      setReason("");
      setCancelUpcoming(false);
      router.refresh();
    } catch (cause) {
      setFeedback({ kind: "error", text: cause instanceof Error ? cause.message : "Something went wrong" });
    } finally {
      setBusy(false);
    }
  }

  function deactivate(doctor: DoctorRow) {
    void run(
      () => api<{ cancelledAppointments: number; refundsRequired: number }>(`/api/v1/admin/doctors/${doctor.id}`, { method: "PATCH", body: JSON.stringify({ action: "DEACTIVATE", reason, cancelUpcoming }) }),
      (result) =>
        `${doctor.name} was deactivated and signed out.` +
        (result.cancelledAppointments ? ` ${result.cancelledAppointments} appointment(s) were cancelled and patients notified.` : "") +
        (result.refundsRequired ? ` ${result.refundsRequired} paid appointment(s) need a refund from billing.` : ""),
    );
  }

  function reactivate(doctor: DoctorRow) {
    void run(() => api(`/api/v1/admin/doctors/${doctor.id}`, { method: "PATCH", body: JSON.stringify({ action: "REACTIVATE" }) }), () => `${doctor.name} was reactivated and can sign in again.`);
  }

  function unassign(doctor: DoctorRow, department: { id: string; name: string }) {
    void run(() => api(`/api/v1/admin/doctors/${doctor.id}/departments/${department.id}`, { method: "DELETE" }), () => `${doctor.name} was removed from ${department.name}.`);
  }

  return (
    <div className="space-y-4">
      <div className={`${ui.card} flex flex-wrap items-end gap-4 p-4`}>
        <div className="min-w-56 flex-1">
          <label htmlFor="doctor-search" className={ui.label}>Search doctors</label>
          <input id="doctor-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Name, email, licence or department" className={`${ui.input} mt-1`} />
        </div>
        <div>
          <label htmlFor="doctor-filter" className={ui.label}>Status</label>
          <select id="doctor-filter" value={filter} onChange={(event) => setFilter(event.target.value as Filter)} className={`${ui.input} mt-1`}>
            <option value="ALL">All doctors</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive / pending</option>
          </select>
        </div>
      </div>

      <div aria-live="polite">{feedback ? <Alert kind={feedback.kind}>{feedback.text}</Alert> : null}</div>
      <p className="text-sm text-slate-600" aria-live="polite">{visible.length} of {doctors.length} doctors shown</p>

      <ul className="space-y-3">
        {visible.map((doctor) => {
          const live = isLive(doctor);
          const isSelf = doctor.userId === selfUserId;
          const panelId = `deactivate-${doctor.id}`;
          return (
            <li key={doctor.id} className={`${ui.card} p-4 sm:p-5`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-semibold text-slate-900">Dr. {doctor.name}</h2>
                    <Pill tone={live ? "green" : doctor.accountStatus === "INVITED" ? "amber" : "red"}>
                      {live ? "Active" : doctor.accountStatus === "INVITED" ? "Pending activation" : "Deactivated"}
                    </Pill>
                  </div>
                  <p className="mt-1 break-all text-sm text-slate-600">{doctor.email}</p>
                  <p className="text-sm text-slate-600">
                    Licence {doctor.licenseNo}
                    {doctor.specialization ? ` · ${doctor.specialization}` : ""}
                  </p>
                  {!live && doctor.deactivatedAt ? (
                    <p className="mt-1 text-sm text-rose-900">
                      Deactivated {new Date(doctor.deactivatedAt).toLocaleDateString()}
                      {doctor.deactivationReason ? ` — ${doctor.deactivationReason}` : ""}
                    </p>
                  ) : null}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {live && !isSelf ? (
                    <button
                      type="button"
                      aria-expanded={panel === doctor.id}
                      aria-controls={panelId}
                      onClick={() => setPanel(panel === doctor.id ? null : doctor.id)}
                      className={ui.danger}
                    >
                      Deactivate access
                    </button>
                  ) : null}
                  {!live && doctor.accountStatus === "DISABLED" ? (
                    <button type="button" disabled={busy} onClick={() => reactivate(doctor)} className={ui.secondary}>
                      Reactivate
                    </button>
                  ) : null}
                </div>
              </div>

              <div className="mt-3">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600">Departments</h3>
                {doctor.departments.length === 0 ? (
                  <p className="mt-1 text-sm text-slate-600">Not assigned to a department.</p>
                ) : (
                  <ul className="mt-2 flex flex-wrap gap-2">
                    {doctor.departments.map((department) => (
                      <li key={department.id} className="flex items-center gap-1 rounded-full border border-slate-300 bg-slate-50 py-1 pl-3 pr-1 text-sm text-slate-900">
                        <span>
                          {department.name}
                          {department.primary ? <span className="ml-1 text-xs text-slate-600">(primary)</span> : null}
                        </span>
                        {!isSelf ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => unassign(doctor, department)}
                            aria-label={`Remove Dr. ${doctor.name} from ${department.name}`}
                            className="flex h-8 w-8 items-center justify-center rounded-full text-slate-700 hover:bg-rose-100 hover:text-rose-900"
                          >
                            <span aria-hidden="true">×</span>
                          </button>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )}
                {live ? <p className="mt-2 text-xs text-slate-600">{doctor.upcomingAppointments} upcoming appointment(s)</p> : null}
              </div>

              {panel === doctor.id ? (
                <form
                  id={panelId}
                  onSubmit={(event) => {
                    event.preventDefault();
                    deactivate(doctor);
                  }}
                  className="mt-4 space-y-3 rounded-xl border border-rose-200 bg-rose-50 p-4"
                >
                  <p className="text-sm text-rose-950">
                    The doctor is signed out immediately, can no longer log in, and is hidden from booking. Patient records and notes are kept for the medical-record retention period.
                  </p>
                  <div>
                    <label htmlFor={`reason-${doctor.id}`} className={ui.label}>Reason (kept in the audit log)</label>
                    <textarea id={`reason-${doctor.id}`} required minLength={5} maxLength={500} rows={2} value={reason} onChange={(event) => setReason(event.target.value)} className={`${ui.input} mt-1`} placeholder="e.g. Left the hospital on 30 Sep" />
                  </div>
                  {doctor.upcomingAppointments > 0 ? (
                    <label className="flex items-start gap-3 text-sm text-slate-900">
                      <input type="checkbox" checked={cancelUpcoming} onChange={(event) => setCancelUpcoming(event.target.checked)} className="mt-1 h-5 w-5" />
                      <span>
                        Cancel the {doctor.upcomingAppointments} upcoming appointment(s) and notify patients. Required to continue; paid visits are flagged for refund.
                      </span>
                    </label>
                  ) : null}
                  <div className="flex flex-wrap gap-2">
                    <button type="submit" disabled={busy || reason.trim().length < 5 || (doctor.upcomingAppointments > 0 && !cancelUpcoming)} className={ui.dangerSolid}>
                      {busy ? "Deactivating…" : "Confirm deactivation"}
                    </button>
                    <button type="button" onClick={() => setPanel(null)} className={ui.secondary}>Cancel</button>
                  </div>
                </form>
              ) : null}
            </li>
          );
        })}
      </ul>
      {visible.length === 0 ? <p className={`${ui.card} p-5 text-sm text-slate-600`}>No doctors match your search.</p> : null}
    </div>
  );
}
