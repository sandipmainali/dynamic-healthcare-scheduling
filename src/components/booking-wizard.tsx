"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { api, formatWhen } from "@/src/lib/api";
import { AvailabilityCalendar } from "@/src/components/availability-calendar";
import { WaitlistJoinForm } from "@/src/components/waitlist-join-form";

type Department = { id: string; name: string; code: string };
type Doctor = { id: string; name: string | null; specialization: string | null; clinicalStatus: string };
type Slot = {
  doctorId: string;
  doctorName: string | null;
  departmentId?: string;
  departmentName?: string;
  startsAt: string;
  endsAt: string;
  estimatedMinutes: number;
};

export function BookingWizard() {
  const router = useRouter();
  const [departments, setDepartments] = useState<Department[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [departmentId, setDepartmentId] = useState("");
  const [doctorId, setDoctorId] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [visitType, setVisitType] = useState("NEW");
  const [reason, setReason] = useState("");
  const [recommendedSlots, setRecommendedSlots] = useState<Slot[]>([]);
  const [selected, setSelected] = useState<Slot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [noAvailability, setNoAvailability] = useState(false);

  useEffect(() => {
    void api<{ departments: Department[] }>("/api/v1/departments").then((row) => {
      setDepartments(row.departments);
      if (row.departments[0]) setDepartmentId(row.departments[0].id);
    });
  }, []);

  useEffect(() => {
    if (!departmentId) return;
    // Only clinically Available doctors are ever returned here (see /api/v1/doctors), so a
    // patient can never book someone who is Busy, Emergency, or Unavailable right now.
    void api<{ doctors: Doctor[] }>(`/api/v1/doctors?departmentId=${departmentId}`).then((row) => {
      setDoctors(row.doctors);
      setDoctorId("");
      setSelected(null);
    });
  }, [departmentId]);

  const query = useMemo(() => {
    const params = new URLSearchParams({ date, visitType, departmentId });
    return params.toString();
  }, [date, visitType, departmentId]);

  async function loadRecommendations() {
    setError(null);
    try {
      const row = await api<{ recommendations: Slot[] }>(`/api/v1/recommendations?${query}`);
      setRecommendedSlots(row.recommendations);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load slots");
    }
  }

  function handleCalendarSlot(slot: { startsAt: string; endsAt: string; estimatedMinutes: number }) {
    setSelected({
      ...slot,
      doctorId,
      doctorName: doctors.find((d) => d.id === doctorId)?.name ?? null,
      departmentId,
    });
  }

  async function holdSlot() {
    if (!selected) return;
    setPending(true);
    setError(null);
    try {
      const created = await api<{
        id: string;
        consultationFeeMinor: number;
        feeCurrency: string;
      }>("/api/v1/appointments", {
        method: "POST",
        headers: { "Idempotency-Key": crypto.randomUUID() },
        body: JSON.stringify({
          doctorId: selected.doctorId,
          departmentId: selected.departmentId ?? departmentId,
          startsAt: selected.startsAt,
          visitType,
          reason: reason || undefined,
        }),
      });
      const checkout = await api<{ checkoutUrl: string | null; provider?: string; form?: Record<string, string> }>(
        "/api/v1/payments/checkout",
        {
          method: "POST",
          body: JSON.stringify({ appointmentId: created.id, provider: "CASH" }),
        },
      );
      if (checkout.checkoutUrl) {
        window.location.href = checkout.checkoutUrl;
        return;
      }
      router.push(`/appointments/${created.id}`);
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Booking failed");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 rounded-2xl border border-(--line) bg-white p-6 md:grid-cols-2">
        <label className="text-sm">
          Department
          <select value={departmentId} onChange={(event) => setDepartmentId(event.target.value)} className="mt-1 w-full rounded-lg border border-(--line) px-3 py-2">
            {departments.map((row) => (
              <option key={row.id} value={row.id}>
                {row.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          Doctor
          <select
            value={doctorId}
            onChange={(event) => {
              setDoctorId(event.target.value);
              setSelected(null);
              setNoAvailability(false);
            }}
            className="mt-1 w-full rounded-lg border border-(--line) px-3 py-2"
          >
            <option value="">Let the engine recommend a doctor</option>
            {doctors.map((row) => (
              <option key={row.id} value={row.id}>
                {row.name} {row.specialization ? `· ${row.specialization}` : ""}
              </option>
            ))}
          </select>
          {doctorId ? null : <p className="mt-1 text-xs text-slate-500">Only doctors currently marked Available are shown.</p>}
        </label>
        <label className="text-sm">
          Visit type
          <select value={visitType} onChange={(event) => setVisitType(event.target.value)} className="mt-1 w-full rounded-lg border border-(--line) px-3 py-2">
            <option value="NEW">New</option>
            <option value="FOLLOW_UP">Follow-up</option>
            <option value="TELEHEALTH">Telehealth</option>
            <option value="ROUTINE_CHECKUP">Routine checkup</option>
          </select>
        </label>
        <label className="text-sm">
          Reason
          <input value={reason} onChange={(event) => setReason(event.target.value)} className="mt-1 w-full rounded-lg border border-(--line) px-3 py-2" />
        </label>
      </div>
      {error ? <p className="text-sm text-rose-700">{error}</p> : null}

      {doctorId ? (
        <div className="rounded-2xl border border-(--line) bg-white p-6">
          <h2 className="mb-3 font-semibold">Pick a date and time</h2>
          <AvailabilityCalendar
            doctorId={doctorId}
            visitType={visitType}
            onSelectSlot={handleCalendarSlot}
            selectedSlot={selected}
            onAvailabilityChecked={(hasAny) => setNoAvailability(!hasAny)}
          />
          {noAvailability ? (
            <div className="mt-4">
              <WaitlistJoinForm doctorId={doctorId} departmentId={departmentId} visitType={visitType} defaultDate={date} />
            </div>
          ) : null}
        </div>
      ) : (
        <div className="space-y-4">
          <label className="block text-sm">
            Date
            <input type="date" value={date} onChange={(event) => setDate(event.target.value)} className="mt-1 w-full max-w-xs rounded-lg border border-(--line) px-3 py-2" />
          </label>
          <button type="button" onClick={() => void loadRecommendations()} className="rounded-lg bg-teal-800 px-4 py-2 text-sm font-medium text-white">
            Show recommended times
          </button>
          <ul className="grid gap-3">
            {recommendedSlots.map((slot) => (
              <li key={`${slot.doctorId}-${slot.startsAt}`}>
                <button
                  type="button"
                  onClick={() => setSelected(slot)}
                  className={`w-full rounded-xl border p-4 text-left ${selected?.startsAt === slot.startsAt && selected.doctorId === slot.doctorId ? "border-teal-700 bg-teal-50" : "border-(--line) bg-white"}`}
                >
                  <div className="font-medium">{formatWhen(slot.startsAt)}</div>
                  <div className="text-sm text-slate-600">
                    {slot.doctorName} · {slot.estimatedMinutes} min
                    {slot.departmentName ? ` · ${slot.departmentName}` : ""}
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {selected ? (
        <button
          type="button"
          disabled={pending}
          onClick={() => void holdSlot()}
          className="rounded-lg bg-teal-800 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-60"
        >
          {pending ? "Holding slot…" : `Hold ${formatWhen(selected.startsAt)}`}
        </button>
      ) : null}
      <p className="text-xs text-slate-500">
        The slot is held for 10 minutes. Checkout records desk payment so the visit can be confirmed in this environment.
      </p>
    </div>
  );
}
