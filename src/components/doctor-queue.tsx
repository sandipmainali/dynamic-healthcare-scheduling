"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api } from "@/src/lib/api";
import { StatusBadge } from "@/src/components/status-badge";
import { AppointmentPrioritySelect } from "@/src/components/appointment-priority-select";

type Department = { id: string; name: string };

export type QueueAppointment = {
  id: string;
  reference: string;
  status: string;
  priority: string;
  startsAt: string;
  patientName: string;
  visitType: string;
  estimatedMinutes: number;
  departmentId: string;
  departmentName: string;
  mrn?: string;
  age?: number | null;
  documentCount?: number;
};

const TRANSFERABLE_STATUSES = new Set(["CONFIRMED", "PENDING_PAYMENT", "HELD", "CHECKED_IN"]);

const priorityTone: Record<string, string> = {
  EMERGENCY: "bg-rose-100 text-rose-800",
  URGENT: "bg-amber-100 text-amber-900",
  ROUTINE: "bg-slate-100 text-slate-700",
};

function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

/**
 * Severity-ordered patient queue for a doctor. Appointments arrive already sorted by the
 * server (priority + wait time, mirroring QueueEntry.priorityScore) so the sickest / longest
 * waiting patients surface first, matching standard ED/OPD triage queueing practice.
 */
export function DoctorQueue({
  appointments,
  departments,
  activeConsultationId,
  mode = "queue",
}: {
  appointments: QueueAppointment[];
  departments: Department[];
  activeConsultationId?: string | null;
  /** "upcoming" hides same-day actions (check-in / start) and the queue position number. */
  mode?: "queue" | "upcoming";
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [transferTargetId, setTransferTargetId] = useState<string | null>(null);
  const [transferForm, setTransferForm] = useState({ departmentId: "", reason: "" });
  const [transferMessage, setTransferMessage] = useState<string | null>(null);
  const [priorityBusyId, setPriorityBusyId] = useState<string | null>(null);

  async function consult(appointmentId: string, action: "START" | "COMPLETE") {
    setError(null);
    try {
      await api(`/api/v1/me/doctor/appointments/${appointmentId}/consult`, {
        method: "PATCH",
        body: JSON.stringify({ action }),
      });
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Consultation update failed");
    }
  }

  async function checkIn(appointmentId: string) {
    setError(null);
    try {
      await api(`/api/v1/appointments/${appointmentId}/check-in`, { method: "POST" });
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Check-in failed");
    }
  }

  async function updatePriority(appointment: QueueAppointment, priority: string) {
    setPriorityBusyId(appointment.id);
    setError(null);
    try {
      await api(`/api/v1/appointments/${appointment.id}/priority`, {
        method: "PATCH",
        body: JSON.stringify({ priority }),
      });
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Priority could not be updated");
    } finally {
      setPriorityBusyId(null);
    }
  }

  function openTransfer(appointment: QueueAppointment) {
    setTransferTargetId(appointment.id);
    setTransferForm({ departmentId: appointment.departmentId, reason: "" });
    setTransferMessage(null);
  }

  async function submitTransfer(appointmentId: string) {
    setError(null);
    setTransferMessage(null);
    try {
      await api(`/api/v1/me/doctor/appointments/${appointmentId}/transfer`, {
        method: "POST",
        body: JSON.stringify({ targetDepartmentId: transferForm.departmentId, reason: transferForm.reason }),
      });
      setTransferMessage(
        "Referral offer sent to a colleague; the patient has been notified and can accept, reject, request a refund, or reschedule.",
      );
      setTransferTargetId(null);
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Transfer request failed");
    }
  }

  return (
    <div className="space-y-4">
      {error ? <p className="text-sm text-rose-700">{error}</p> : null}
      {transferMessage ? <p role="status" className="text-sm text-teal-800">{transferMessage}</p> : null}
      <ol className="space-y-3">
        {appointments.map((row, index) => (
          <li key={row.id} className="rounded-2xl border border-(--line) bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-teal-100 text-sm font-semibold text-teal-800">
                  {initials(row.patientName) || index + 1}
                </span>
                <div>
                  <div className="font-medium">
                    {mode === "queue" ? `#${index + 1} ` : ""}{row.patientName}
                    {row.age != null ? <span className="ml-2 text-sm font-normal text-slate-700">{row.age}y</span> : null}
                  </div>
                  <div className="text-sm text-slate-600">
                    {row.departmentName} · {row.visitType.replaceAll("_", " ").toLowerCase()} ·{" "}
                    {new Date(row.startsAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kathmandu" })} · est. ~{row.estimatedMinutes} min
                  </div>
                  <div className="mt-1 text-xs text-slate-700">{row.mrn ? `${row.mrn} · ` : ""}{row.reference}{row.documentCount ? ` · ${row.documentCount} document${row.documentCount === 1 ? "" : "s"}` : ""}</div>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={row.status} />
                <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${priorityTone[row.priority] ?? priorityTone.ROUTINE}`}>{row.priority}</span>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Link
                href={`/doctor/consultations/${row.id}`}
                className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-900 hover:bg-slate-50"
                aria-label={`Open medical record for ${row.patientName}`}
              >
                Records
              </Link>
              {mode === "queue" && row.status === "CONFIRMED" ? (
                <button type="button" onClick={() => void checkIn(row.id)} className="rounded-lg bg-teal-800 px-3 py-1.5 text-sm text-white">
                  Check in
                </button>
              ) : null}
              {["CONFIRMED", "CHECKED_IN", "IN_CONSULTATION"].includes(row.status) ? (
                <AppointmentPrioritySelect
                  appointmentId={row.id}
                  patientName={row.patientName}
                  value={row.priority}
                  disabled={priorityBusyId === row.id}
                  onChange={(priority) => void updatePriority(row, priority)}
                />
              ) : null}
              {mode === "upcoming" ? null : row.status === "IN_CONSULTATION" || activeConsultationId === row.id ? (
                <button type="button" onClick={() => void consult(row.id, "COMPLETE")} className="rounded-lg bg-teal-800 px-3 py-1.5 text-sm text-white">
                  Complete &amp; check out
                </button>
              ) : (
                <button
                  type="button"
                  disabled={row.status !== "CHECKED_IN"}
                  onClick={() => void consult(row.id, "START")}
                  className="rounded-lg bg-teal-800 px-3 py-1.5 text-sm text-white disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Start consultation
                </button>
              )}
              {row.status === "IN_CONSULTATION" ? (<Link href={`/doctor/consultations/${row.id}`} className="inline-flex min-h-11 items-center rounded-lg border border-teal-800 px-3 py-1.5 text-sm font-medium text-teal-900">Add / edit note</Link>) : null}
              {TRANSFERABLE_STATUSES.has(row.status) ? (
                <button
                  type="button"
                  onClick={() => openTransfer(row)}
                  className="rounded-lg border border-amber-300 px-3 py-1.5 text-sm text-amber-900"
                >
                  Refer / transfer patient
                </button>
              ) : null}
            </div>
            {transferTargetId === row.id ? (
              <div className="mt-4 space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
                <p className="text-sm text-slate-700">
                  Send this patient to another doctor based on their condition. Choose the same department to hand
                  off within your team, or a different department to refer to a specialist.
                </p>
                <label className="block text-sm">
                  Target department
                  <select
                    value={transferForm.departmentId}
                    onChange={(event) => setTransferForm((form) => ({ ...form, departmentId: event.target.value }))}
                    className="mt-1 w-full rounded-lg border px-2 py-2"
                  >
                    {departments.map((department) => (
                      <option key={department.id} value={department.id}>
                        {department.name}
                        {department.id === row.departmentId ? " (current)" : ""}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-sm">
                  Patient condition / reason for transfer
                  <textarea
                    value={transferForm.reason}
                    onChange={(event) => setTransferForm((form) => ({ ...form, reason: event.target.value }))}
                    className="mt-1 w-full rounded-lg border px-2 py-2"
                    rows={2}
                    placeholder="e.g. suspected cardiac involvement, refer to Cardiology"
                  />
                </label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={!transferForm.reason.trim()}
                    onClick={() => void submitTransfer(row.id)}
                    className="rounded-lg bg-teal-800 px-3 py-1.5 text-sm text-white disabled:opacity-50"
                  >
                    Send transfer request
                  </button>
                  <button type="button" onClick={() => setTransferTargetId(null)} className="rounded-lg border px-3 py-1.5 text-sm">
                    Cancel
                  </button>
                </div>
              </div>
            ) : null}
          </li>
        ))}
        {!appointments.length ? (
          <li className="rounded-2xl border border-dashed border-(--line) bg-white p-6 text-center text-sm text-slate-600">
            No patients in this list right now.
          </li>
        ) : null}
      </ol>
    </div>
  );
}
