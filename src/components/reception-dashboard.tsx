"use client";

import { useEffect, useMemo, useState } from "react";
import { api, formatMoney, formatWhen } from "@/src/lib/api";
import { StatusBadge } from "@/src/components/status-badge";
import { AppointmentPrioritySelect } from "@/src/components/appointment-priority-select";

type ReceptionAppointment = {
  id: string;
  status: string;
  startsAt: string;
  reference: string;
  patientName: string;
  priority: string;
  medicalRecordNo: string;
  doctorName: string;
  departmentName: string;
  visitType: string;
  consultationFeeMinor: number;
  feeCurrency: string;
  paymentStatus: string;
  paymentProvider: string | null;
  arrivedAt: string | null;
};

type QueueResponse = { date: string; appointments: ReceptionAppointment[] };
type AttendanceReviewAppointment = Pick<
  ReceptionAppointment,
  "id" | "status" | "startsAt" | "reference" | "patientName" | "medicalRecordNo" | "doctorName" | "departmentName" | "paymentStatus"
> & { endsAt: string };
type AttendanceReviewResponse = { appointments: AttendanceReviewAppointment[]; graceMinutes: number };
type CashReceipt = {
  status: string;
  paymentStatus: string;
  amountMinor: number;
  receiptReference: string;
};

function clinicToday() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kathmandu",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const value = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${value("year")}-${value("month")}-${value("day")}`;
}

export function ReceptionDashboard() {
  const [date, setDate] = useState(clinicToday);
  const [appointments, setAppointments] = useState<ReceptionAppointment[]>([]);
  const [attendanceReviews, setAttendanceReviews] = useState<AttendanceReviewAppointment[]>([]);
  const [attendanceGraceMinutes, setAttendanceGraceMinutes] = useState(15);
  const [attendanceReviewError, setAttendanceReviewError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [paymentFilter, setPaymentFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;
    async function loadQueue() {
      const [queueResult, reviewResult] = await Promise.allSettled([
        api<QueueResponse>(`/api/v1/reception/queue?date=${encodeURIComponent(date)}`),
        api<AttendanceReviewResponse>("/api/v1/reception/attendance-review"),
      ]);
      if (active) {
        if (queueResult.status === "fulfilled") {
          setAppointments(queueResult.value.appointments);
          setError(null);
        } else {
          setError(queueResult.reason instanceof Error ? queueResult.reason.message : "Could not load today's appointments.");
        }
        if (reviewResult.status === "fulfilled") {
          setAttendanceReviews(reviewResult.value.appointments);
          setAttendanceGraceMinutes(reviewResult.value.graceMinutes);
          setAttendanceReviewError(null);
        } else {
          setAttendanceReviewError(
            reviewResult.reason instanceof Error
              ? reviewResult.reason.message
              : "Could not load attendance reviews.",
          );
        }
      }
      if (active) setLoading(false);
    }

    void loadQueue();
    const timer = window.setInterval(() => void loadQueue(), 30_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [date, refreshKey]);

  const filteredAppointments = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return appointments.filter((appointment) => {
      const matchesQuery =
        !normalizedQuery ||
        [appointment.patientName, appointment.reference, appointment.medicalRecordNo, appointment.doctorName]
          .some((value) => value.toLowerCase().includes(normalizedQuery));
      const matchesPayment =
        paymentFilter === "ALL" ||
        (paymentFilter === "DUE" && appointment.paymentStatus !== "PAID") ||
        (paymentFilter === "PAID" && appointment.paymentStatus === "PAID");
      return matchesQuery && matchesPayment;
    });
  }, [appointments, paymentFilter, query]);

  const unpaidCount = appointments.filter((appointment) => appointment.paymentStatus !== "PAID").length;
  const checkedInCount = appointments.filter((appointment) => appointment.status === "CHECKED_IN" || appointment.status === "IN_CONSULTATION").length;

  async function recordCash(appointment: ReceptionAppointment) {
    const amount = formatMoney(appointment.consultationFeeMinor, appointment.feeCurrency);
    if (!window.confirm(`Confirm that ${amount} cash has been physically received for ${appointment.patientName} (${appointment.reference})?`)) {
      return;
    }
    setBusyId(appointment.id);
    setError(null);
    setNotice(null);
    try {
      const receipt = await api<CashReceipt>("/api/v1/reception/cash", {
        method: "POST",
        body: JSON.stringify({ appointmentId: appointment.id }),
      });
      setNotice(
        `Cash recorded: ${formatMoney(receipt.amountMinor, appointment.feeCurrency)}. Receipt reference: ${receipt.receiptReference}. The appointment is ${receipt.status.toLowerCase()} and payment is ${receipt.paymentStatus.toLowerCase()}.`,
      );
      setRefreshKey((value) => value + 1);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Cash payment could not be recorded.");
    } finally {
      setBusyId(null);
    }
  }

  async function checkIn(appointment: ReceptionAppointment) {
    setBusyId(appointment.id);
    setError(null);
    setNotice(null);
    try {
      await api(`/api/v1/appointments/${appointment.id}/check-in`, { method: "POST" });
      setNotice(`${appointment.patientName} is checked in and added to the clinic queue.`);
      setRefreshKey((value) => value + 1);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Patient check-in failed.");
    } finally {
      setBusyId(null);
    }
  }

  async function recordReviewArrival(appointment: AttendanceReviewAppointment) {
    setBusyId(appointment.id);
    setError(null);
    setNotice(null);
    try {
      await api(`/api/v1/appointments/${appointment.id}/check-in`, { method: "POST" });
      setNotice(`${appointment.patientName} was recorded as arrived. Payment status was not changed.`);
      setRefreshKey((value) => value + 1);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Patient arrival could not be recorded.");
    } finally {
      setBusyId(null);
    }
  }

  async function markNoShow(appointment: AttendanceReviewAppointment) {
    if (!window.confirm(
      `Confirm that ${appointment.patientName} did not attend ${appointment.reference}? Verify the check-in, consultation, and cancellation records first. Payment records will not be changed.`,
    )) {
      return;
    }
    setBusyId(appointment.id);
    setError(null);
    setNotice(null);
    try {
      await api(`/api/v1/reception/appointments/${appointment.id}/no-show`, { method: "POST" });
      setNotice(`${appointment.patientName} was marked as a no-show. Payment records were not changed.`);
      setRefreshKey((value) => value + 1);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The appointment could not be marked as a no-show.");
    } finally {
      setBusyId(null);
    }
  }

  async function updatePriority(appointment: ReceptionAppointment, priority: string) {
    setBusyId(appointment.id);
    setError(null);
    setNotice(null);
    try {
      await api(`/api/v1/appointments/${appointment.id}/priority`, {
        method: "PATCH",
        body: JSON.stringify({ priority }),
      });
      setNotice(`${priority.charAt(0)}${priority.slice(1).toLowerCase()} priority assigned to ${appointment.patientName}.`);
      setRefreshKey((value) => value + 1);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Priority could not be updated.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-teal-800">Reception workspace</p>
          <h1 className="mt-1 text-2xl font-semibold text-slate-950">Front desk</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-600">
            Review today&apos;s visits, record verified cash payments, and check patients in. Payment and attendance are tracked separately.
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <label className="grid gap-1 text-sm font-medium text-slate-700">
            Clinic date
            <input
              type="date"
              value={date}
              onChange={(event) => {
                setLoading(true);
                setDate(event.target.value);
              }}
              className="min-h-11 rounded-lg border border-slate-300 bg-white px-3"
            />
          </label>
          <button
            type="button"
            onClick={() => setRefreshKey((value) => value + 1)}
            className="min-h-11 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            Refresh
          </button>
        </div>
      </header>

      <section aria-label="Daily reception totals" className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-sm text-slate-600">Appointments</p>
          <p className="mt-1 text-2xl font-semibold">{appointments.length}</p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
          <p className="text-sm text-amber-900">Payment due</p>
          <p className="mt-1 text-2xl font-semibold text-amber-950">{unpaidCount}</p>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
          <p className="text-sm text-emerald-900">Checked in / in consultation</p>
          <p className="mt-1 text-2xl font-semibold text-emerald-950">{checkedInCount}</p>
        </div>
      </section>

      <aside className="rounded-xl border border-teal-200 bg-teal-50 p-4 text-sm text-teal-950">
        <h2 className="font-semibold">Arrival guidance</h2>
        <p className="mt-1">
          Recommend arriving 15-20 minutes before the appointment; allow extra time for a first visit or registration. This is guidance, not a universal clinical rule. Verify identity and record arrival separately from payment. Do not delay emergency assessment for payment.
        </p>
      </aside>

      {error ? <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p> : null}
      {notice ? <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">{notice}</p> : null}

      <section aria-labelledby="attendance-review-heading" className="space-y-3">
        <div>
          <h2 id="attendance-review-heading" className="text-lg font-semibold">Attendance review</h2>
          <p className="text-sm text-slate-600">
            These confirmed appointments have passed their scheduled end and {attendanceGraceMinutes}-minute grace period without a recorded check-in.
            Review clinic records before making a final decision.
          </p>
        </div>
        {attendanceReviewError ? <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{attendanceReviewError}</p> : null}
        {attendanceReviews.length === 0 ? (
          <p className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600">
            {attendanceReviewError ? "Attendance reviews could not be loaded." : "No appointments are awaiting attendance review."}
          </p>
        ) : (
          <ul className="space-y-3">
            {attendanceReviews.map((appointment) => (
              <li key={appointment.id} className="rounded-xl border border-amber-300 bg-amber-50 p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-slate-950">{appointment.patientName}</p>
                    <p className="mt-1 text-sm text-slate-700">{appointment.medicalRecordNo} · {appointment.reference}</p>
                    <p className="mt-2 text-sm text-slate-800">
                      Scheduled {formatWhen(appointment.startsAt)} – {formatWhen(appointment.endsAt)}
                    </p>
                    <p className="mt-1 text-sm text-slate-700">{appointment.departmentName} · {appointment.doctorName}</p>
                    <p className="mt-1 text-sm text-slate-700">Payment: {appointment.paymentStatus.toLowerCase()}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status="PENDING_REVIEW" />
                    <button
                      type="button"
                      disabled={busyId === appointment.id}
                      onClick={() => void recordReviewArrival(appointment)}
                      className="min-h-11 rounded-lg border border-teal-800 px-4 text-sm font-semibold text-teal-900 hover:bg-teal-50 disabled:cursor-wait disabled:opacity-60"
                    >
                      {busyId === appointment.id ? "Updating..." : "Record arrival"}
                    </button>
                    <button
                      type="button"
                      disabled={busyId === appointment.id}
                      onClick={() => void markNoShow(appointment)}
                      className="min-h-11 rounded-lg bg-amber-900 px-4 text-sm font-semibold text-white hover:bg-amber-950 disabled:cursor-wait disabled:opacity-60"
                    >
                      {busyId === appointment.id ? "Updating..." : "Confirm no-show"}
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="appointments-heading" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="appointments-heading" className="text-lg font-semibold">Appointments</h2>
            <p className="text-sm text-slate-600">Cash is recorded only after the amount has been received and verified.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <label className="sr-only" htmlFor="reception-search">Search appointments</label>
            <input
              id="reception-search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Patient, MRN, reference, doctor"
              className="min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm sm:w-64"
            />
            <label className="sr-only" htmlFor="payment-filter">Filter by payment status</label>
            <select
              id="payment-filter"
              value={paymentFilter}
              onChange={(event) => setPaymentFilter(event.target.value)}
              className="min-h-11 rounded-lg border border-slate-300 bg-white px-3 text-sm"
            >
              <option value="ALL">All payments</option>
              <option value="DUE">Payment due</option>
              <option value="PAID">Paid</option>
            </select>
          </div>
        </div>

        {loading ? <p className="text-sm text-slate-600">Loading appointments...</p> : null}
        {!loading && filteredAppointments.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">
            {appointments.length ? "No appointments match those filters." : "No active appointments are scheduled for this clinic date."}
          </div>
        ) : null}
        <ul className="space-y-3">
          {filteredAppointments.map((appointment) => {
            const isCashDue =
              (appointment.status === "HELD" || appointment.status === "PENDING_PAYMENT") &&
              appointment.paymentProvider === "CASH" &&
              appointment.paymentStatus === "PENDING";
            const canCheckIn = appointment.status === "CONFIRMED";
            return (
              <li key={appointment.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-slate-950">{appointment.patientName}</p>
                    <p className="mt-1 text-sm text-slate-600">
                      {appointment.medicalRecordNo} · {appointment.reference}
                    </p>
                    <p className="mt-2 text-sm text-slate-800">
                      {formatWhen(appointment.startsAt)} · {appointment.departmentName} · {appointment.doctorName}
                    </p>
                    <p className="mt-1 text-xs text-slate-600">{appointment.visitType.replaceAll("_", " ").toLowerCase()}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <StatusBadge status={appointment.status} />
                    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${appointment.priority === "EMERGENCY" ? "bg-rose-100 text-rose-900" : appointment.priority === "URGENT" ? "bg-amber-100 text-amber-900" : "bg-slate-100 text-slate-800"}`}>
                      {appointment.priority.charAt(0)}{appointment.priority.slice(1).toLowerCase()}
                    </span>
                    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      appointment.paymentStatus === "PAID" ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-900"
                    }`}>
                      {appointment.paymentStatus === "PAID" ? "Paid" : "Payment due"}
                    </span>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
                  <p className="text-sm font-semibold text-slate-900">
                    {appointment.paymentStatus === "PAID" ? "Paid" : "Due"}: {formatMoney(appointment.consultationFeeMinor, appointment.feeCurrency)}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {["CONFIRMED", "CHECKED_IN", "IN_CONSULTATION"].includes(appointment.status) ? (
                      <AppointmentPrioritySelect
                        appointmentId={appointment.id}
                        patientName={appointment.patientName}
                        value={appointment.priority}
                        disabled={busyId === appointment.id}
                        onChange={(priority) => void updatePriority(appointment, priority)}
                      />
                    ) : null}
                    {isCashDue ? (
                      <button
                        type="button"
                        disabled={busyId === appointment.id}
                        onClick={() => void recordCash(appointment)}
                        className="min-h-11 rounded-lg bg-teal-800 px-4 text-sm font-semibold text-white hover:bg-teal-900 disabled:cursor-wait disabled:opacity-60"
                      >
                        {busyId === appointment.id ? "Recording..." : "Record cash received"}
                      </button>
                    ) : null}
                    {canCheckIn ? (
                      <button
                        type="button"
                        disabled={busyId === appointment.id}
                        onClick={() => void checkIn(appointment)}
                        className="min-h-11 rounded-lg border border-teal-800 px-4 text-sm font-semibold text-teal-900 hover:bg-teal-50 disabled:cursor-wait disabled:opacity-60"
                      >
                        {busyId === appointment.id ? "Checking in..." : "Check in"}
                      </button>
                    ) : null}
                    {appointment.status === "CHECKED_IN" || appointment.status === "IN_CONSULTATION" ? (
                      <span className="self-center text-sm font-medium text-emerald-800">
                        {appointment.arrivedAt ? `Arrived ${formatWhen(appointment.arrivedAt)}` : "Patient checked in"}
                      </span>
                    ) : null}
                    {appointment.status === "CONFIRMED" && appointment.paymentStatus !== "PAID" ? (
                      <span className="self-center text-sm text-amber-900">Payment due; attendance can still be recorded</span>
                    ) : null}
                    {appointment.status === "PENDING_PAYMENT" && appointment.paymentProvider !== "CASH" ? (
                      <span className="self-center text-sm text-amber-900">Online payment pending</span>
                    ) : null}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
