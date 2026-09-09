"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { api, formatWhen } from "@/src/lib/api";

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
  const [slots, setSlots] = useState<Slot[]>([]);
  const [selected, setSelected] = useState<Slot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    void api<{ departments: Department[] }>("/api/v1/departments").then((row) => {
      setDepartments(row.departments);
      if (row.departments[0]) setDepartmentId(row.departments[0].id);
    });
  }, []);

  useEffect(() => {
    if (!departmentId) return;
    void api<{ doctors: Doctor[] }>(`/api/v1/doctors?departmentId=${departmentId}`).then((row) => {
      setDoctors(row.doctors);
      setDoctorId("");
    });
  }, [departmentId]);

  const query = useMemo(() => {
    const params = new URLSearchParams({ date, visitType, departmentId });
    return params.toString();
  }, [date, visitType, departmentId]);

  async function loadSlots() {
    setError(null);
    try {
      if (doctorId) {
        const row = await api<{ slots: Array<Slot & { startsAt: string }> }>(
          `/api/v1/doctors/${doctorId}/availability?date=${date}&visitType=${visitType}`,
        );
        setSlots(
          row.slots.map((slot) => ({
            ...slot,
            doctorId,
            doctorName: doctors.find((d) => d.id === doctorId)?.name ?? null,
          })),
        );
      } else {
        const row = await api<{ recommendations: Slot[] }>(`/api/v1/recommendations?${query}`);
        setSlots(row.recommendations);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load slots");
    }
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
          Doctor (optional)
          <select value={doctorId} onChange={(event) => setDoctorId(event.target.value)} className="mt-1 w-full rounded-lg border border-(--line) px-3 py-2">
            <option value="">Engine recommends</option>
            {doctors.map((row) => (
              <option key={row.id} value={row.id}>
                {row.name} {row.specialization ? `· ${row.specialization}` : ""}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          Date
          <input type="date" value={date} onChange={(event) => setDate(event.target.value)} className="mt-1 w-full rounded-lg border border-(--line) px-3 py-2" />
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
        <label className="text-sm md:col-span-2">
          Reason
          <input value={reason} onChange={(event) => setReason(event.target.value)} className="mt-1 w-full rounded-lg border border-(--line) px-3 py-2" />
        </label>
        <button type="button" onClick={() => void loadSlots()} className="rounded-lg bg-teal-800 px-4 py-2 text-sm font-medium text-white">
          Show recommended times
        </button>
      </div>
      {error ? <p className="text-sm text-rose-700">{error}</p> : null}
      <ul className="grid gap-3">
        {slots.map((slot) => (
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
