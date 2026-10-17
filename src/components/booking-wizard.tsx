"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { api, formatMoney, formatWhen } from "@/src/lib/api";
import { AvailabilityCalendar } from "@/src/components/availability-calendar";
import { WaitlistJoinForm } from "@/src/components/waitlist-join-form";
import { EarlierSlotOptions, type AlternativeSlot } from "@/src/components/earlier-slot-options";
import { PaymentMethodPicker } from "@/src/components/payment-method-picker";
import { DocumentUploader, type UploadedDocument } from "@/src/components/document-uploader";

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

const VISIT_TYPES: { id: string; label: string; hint: string }[] = [
  { id: "NEW", label: "New patient visit", hint: "First time seeing this doctor" },
  { id: "FOLLOW_UP", label: "Follow-up", hint: "Continuing an existing treatment" },
  { id: "TELEHEALTH", label: "Telehealth", hint: "Video consultation" },
  { id: "ROUTINE_CHECKUP", label: "Routine checkup", hint: "General wellness visit" },
];

const STEPS = ["Department", "Doctor", "Visit type", "Date & time", "Patient info", "Review", "Payment", "Confirmed"] as const;
type Step = (typeof STEPS)[number];

function localDateString(date: Date) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
}

function StepHeader({ current }: { current: Step }) {
  const currentIndex = STEPS.indexOf(current);
  return (
    <ol className="flex flex-wrap items-center gap-x-2 gap-y-3 text-xs">
      {STEPS.map((label, index) => {
        const state = index < currentIndex ? "done" : index === currentIndex ? "active" : "todo";
        return (
          <li key={label} className="flex items-center gap-2">
            <span
              className={`flex h-6 w-6 items-center justify-center rounded-full font-semibold ${
                state === "done"
                  ? "bg-teal-800 text-white"
                  : state === "active"
                    ? "bg-teal-100 text-teal-900 ring-2 ring-teal-700"
                    : "bg-slate-100 text-slate-400"
              }`}
            >
              {state === "done" ? "✓" : index + 1}
            </span>
            <span className={state === "todo" ? "text-slate-400" : "text-slate-700"}>{label}</span>
            {index < STEPS.length - 1 ? <span className="mx-1 h-px w-4 bg-(--line)" /> : null}
          </li>
        );
      })}
    </ol>
  );
}

/**
 * Multi-step appointment booking wizard: Department → Doctor → Visit type → Date & time →
 * Patient info → Review → Payment → Confirmed. Each step is validated before the patient can
 * continue, and the appointment is only held (server-side, with a 10-minute lock) once the
 * patient reaches Review and confirms — never speculatively before that.
 */
export function BookingWizard() {
  const [step, setStep] = useState<Step>("Department");
  const [departments, setDepartments] = useState<Department[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [departmentId, setDepartmentId] = useState("");
  const [doctorId, setDoctorId] = useState("");
  const [date, setDate] = useState(() => localDateString(new Date()));
  const [visitType, setVisitType] = useState("NEW");
  const [reason, setReason] = useState("");
  const [symptoms, setSymptoms] = useState("");
  const [documents, setDocuments] = useState<UploadedDocument[]>([]);
  const [uploadBusy, setUploadBusy] = useState(false);
  const [recommendedSlots, setRecommendedSlots] = useState<Slot[]>([]);
  const [selected, setSelected] = useState<Slot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [noAvailability, setNoAvailability] = useState(false);
  const [todayFull, setTodayFull] = useState(false);
  const [wantsEarlier, setWantsEarlier] = useState(false);
  const [earlierJoined, setEarlierJoined] = useState<"joined" | "failed" | null>(null);
  const [alternatives, setAlternatives] = useState<AlternativeSlot[] | null>(null);
  const [alternativesLoading, setAlternativesLoading] = useState(false);
  const [heldAppointment, setHeldAppointment] = useState<{
    id: string;
    reference: string;
    consultationFeeMinor: number;
    feeCurrency: string;
  } | null>(null);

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

  const selectedDepartment = departments.find((d) => d.id === departmentId);
  const selectedDoctor = doctors.find((d) => d.id === doctorId);
  const selectedIsAfterToday = Boolean(selected && localDateString(new Date(selected.startsAt)) !== localDateString(new Date()));

  async function showAlternatives() {
    setAlternativesLoading(true);
    try {
      const params = new URLSearchParams({ date: localDateString(new Date()), visitType, departmentId });
      const row = await api<{ recommendations: AlternativeSlot[] }>(`/api/v1/recommendations?${params}`);
      const now = Date.now();
      setAlternatives(row.recommendations.filter((slot) => slot.doctorId !== doctorId && new Date(slot.startsAt).getTime() > now));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load other doctors");
    } finally {
      setAlternativesLoading(false);
    }
  }

  function pickAlternative(slot: AlternativeSlot) {
    setDoctorId(slot.doctorId);
    setSelected({ ...slot, departmentId });
    setWantsEarlier(false);
    setAlternatives(null);
  }

  function goTo(next: Step) {
    setError(null);
    setStep(next);
  }

  async function confirmAndHold() {
    if (!selected) return;
    setPending(true);
    setError(null);
    try {
      const created = await api<{
        id: string;
        reference: string;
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
          symptoms: symptoms || undefined,
          documentIds: documents.length ? documents.map((document) => document.id) : undefined,
        }),
      });
      setHeldAppointment(created);
      if (wantsEarlier && selectedIsAfterToday) {
        // Best effort: the booking itself must never fail because the optional waitlist did.
        const joined = await fetch("/api/v1/waitlist", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            doctorId: selected.doctorId,
            departmentId: selected.departmentId ?? departmentId,
            visitType,
            preferredDate: localDateString(new Date()),
            currentAppointmentId: created.id,
          }),
        }).catch(() => null);
        setEarlierJoined(joined?.ok ? "joined" : "failed");
      } else {
        setEarlierJoined(null);
      }
      goTo("Payment");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Booking failed");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-(--line) bg-white p-4">
        <StepHeader current={step} />
      </div>
      {error ? <p className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p> : null}

      {step === "Department" ? (
        <div className="space-y-4 rounded-2xl border border-(--line) bg-white p-6">
          <h2 className="font-semibold">Which department do you need?</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {departments.map((row) => (
              <button
                key={row.id}
                type="button"
                onClick={() => setDepartmentId(row.id)}
                className={`rounded-xl border p-4 text-left ${departmentId === row.id ? "border-teal-700 bg-teal-50" : "border-(--line)"}`}
              >
                <div className="font-medium">{row.name}</div>
                <div className="text-xs text-slate-700">{row.code}</div>
              </button>
            ))}
          </div>
          <button
            type="button"
            disabled={!departmentId}
            onClick={() => goTo("Doctor")}
            className="rounded-lg bg-teal-800 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            Continue
          </button>
        </div>
      ) : null}

      {step === "Doctor" ? (
        <div className="space-y-4 rounded-2xl border border-(--line) bg-white p-6">
          <h2 className="font-semibold">Choose a doctor</h2>
          <p className="text-xs text-slate-700">Only doctors currently marked Available are shown.</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => {
                setDoctorId("");
                setSelected(null);
              }}
              className={`rounded-xl border p-4 text-left ${doctorId === "" ? "border-teal-700 bg-teal-50" : "border-(--line)"}`}
            >
              <div className="font-medium">Let the engine recommend a doctor</div>
              <div className="text-xs text-slate-700">We&apos;ll rank the next open slots for you.</div>
            </button>
            {doctors.map((row) => (
              <button
                key={row.id}
                type="button"
                onClick={() => {
                  setDoctorId(row.id);
                  setSelected(null);
                }}
                className={`rounded-xl border p-4 text-left ${doctorId === row.id ? "border-teal-700 bg-teal-50" : "border-(--line)"}`}
              >
                <div className="font-medium">{row.name}</div>
                <div className="text-xs text-slate-700">{row.specialization ?? "General"}</div>
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => goTo("Department")} className="rounded-lg border border-(--line) px-4 py-2 text-sm">
              Back
            </button>
            <button type="button" onClick={() => goTo("Visit type")} className="rounded-lg bg-teal-800 px-4 py-2 text-sm font-medium text-white">
              Continue
            </button>
          </div>
        </div>
      ) : null}

      {step === "Visit type" ? (
        <div className="space-y-4 rounded-2xl border border-(--line) bg-white p-6">
          <h2 className="font-semibold">What kind of visit is this?</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {VISIT_TYPES.map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => setVisitType(option.id)}
                className={`rounded-xl border p-4 text-left ${visitType === option.id ? "border-teal-700 bg-teal-50" : "border-(--line)"}`}
              >
                <div className="font-medium">{option.label}</div>
                <div className="text-xs text-slate-700">{option.hint}</div>
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => goTo("Doctor")} className="rounded-lg border border-(--line) px-4 py-2 text-sm">
              Back
            </button>
            <button type="button" onClick={() => goTo("Date & time")} className="rounded-lg bg-teal-800 px-4 py-2 text-sm font-medium text-white">
              Continue
            </button>
          </div>
        </div>
      ) : null}

      {step === "Date & time" ? (
        <div className="space-y-4 rounded-2xl border border-(--line) bg-white p-6">
          <h2 className="font-semibold">Pick a date and time</h2>
          {doctorId ? (
            <>
              <AvailabilityCalendar
                doctorId={doctorId}
                visitType={visitType}
                onSelectSlot={handleCalendarSlot}
                selectedSlot={selected}
                onAvailabilityChecked={(hasAny) => setNoAvailability(!hasAny)}
                onDatesLoaded={(rows) => setTodayFull(!rows.find((row) => row.date === localDateString(new Date()))?.available)}
              />
              {selected && selectedIsAfterToday ? (
                <EarlierSlotOptions
                  todayFull={todayFull}
                  checked={wantsEarlier}
                  onCheckedChange={setWantsEarlier}
                  departmentName={selectedDepartment?.name}
                  alternatives={alternatives}
                  alternativesLoading={alternativesLoading}
                  onShowAlternatives={() => void showAlternatives()}
                  onPickAlternative={pickAlternative}
                />
              ) : null}
              {noAvailability ? (
                <div className="mt-2">
                  <WaitlistJoinForm doctorId={doctorId} departmentId={departmentId} visitType={visitType} defaultDate={date} />
                </div>
              ) : null}
            </>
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
          <div className="flex gap-2">
            <button type="button" onClick={() => goTo("Visit type")} className="rounded-lg border border-(--line) px-4 py-2 text-sm">
              Back
            </button>
            <button
              type="button"
              disabled={!selected}
              onClick={() => goTo("Patient info")}
              className="rounded-lg bg-teal-800 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              Continue
            </button>
          </div>
        </div>
      ) : null}

      {step === "Patient info" ? (
        <div className="space-y-4 rounded-2xl border border-(--line) bg-white p-6">
          <h2 className="font-semibold">Tell the doctor why you&apos;re coming in</h2>
          <label className="block text-sm font-medium">
            Reason for visit
            <input
              value={reason}
              maxLength={1000}
              onChange={(event) => setReason(event.target.value)}
              placeholder="e.g. Persistent cough, annual checkup, medication refill"
              className="mt-1 w-full rounded-lg border border-(--line) px-3 py-2"
            />
          </label>
          <label className="block text-sm font-medium">
            Symptoms <span className="font-normal text-slate-700">(optional, helps the doctor prepare)</span>
            <textarea
              rows={4}
              value={symptoms}
              maxLength={2000}
              onChange={(event) => setSymptoms(event.target.value)}
              placeholder="Describe what you're experiencing, when it started, and its severity."
              className="mt-1 w-full rounded-lg border border-(--line) px-3 py-2"
            />
          </label>
          <div>
            <p className="block text-sm font-medium">
              Upload medical documents <span className="font-normal text-slate-700">(optional)</span>
            </p>
            <p className="mb-2 text-xs text-slate-700">Previous reports, prescriptions or scans. Only the doctor you are booking can open them.</p>
            <DocumentUploader value={documents} onChange={setDocuments} onBusyChange={setUploadBusy} />
          </div>
          <p className="rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
            This information becomes part of your protected medical record and is visible only to the doctor treating
            you and authorized clinic staff, in line with our HIPAA-aligned privacy policy.
          </p>
          <div className="flex gap-2">
            <button type="button" onClick={() => goTo("Date & time")} className="rounded-lg border border-(--line) px-4 py-2 text-sm">
              Back
            </button>
            <button
              type="button"
              disabled={!reason.trim() || uploadBusy}
              onClick={() => goTo("Review")}
              className="rounded-lg bg-teal-800 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              Continue
            </button>
          </div>
        </div>
      ) : null}

      {step === "Review" && selected ? (
        <div className="space-y-4 rounded-2xl border border-(--line) bg-white p-6">
          <h2 className="font-semibold">Review your appointment</h2>
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-slate-700">Department</dt>
              <dd className="font-medium">{selectedDepartment?.name ?? selected.departmentName}</dd>
            </div>
            <div>
              <dt className="text-slate-700">Doctor</dt>
              <dd className="font-medium">{selectedDoctor?.name ?? selected.doctorName}</dd>
            </div>
            <div>
              <dt className="text-slate-700">Visit type</dt>
              <dd className="font-medium">{VISIT_TYPES.find((v) => v.id === visitType)?.label ?? visitType}</dd>
            </div>
            <div>
              <dt className="text-slate-700">When</dt>
              <dd className="font-medium">{formatWhen(selected.startsAt)}</dd>
            </div>
            <div>
              <dt className="text-slate-700">Duration</dt>
              <dd className="font-medium">{selected.estimatedMinutes} minutes</dd>
            </div>
            <div>
              <dt className="text-slate-700">Reason</dt>
              <dd className="font-medium">{reason || "—"}</dd>
            </div>
            <div>
              <dt className="text-slate-700">Medical documents</dt>
              <dd className="font-medium">{documents.length ? documents.map((document) => document.originalName).join(", ") : "None attached"}</dd>
            </div>
          </dl>
          <p className="text-xs text-slate-700">
            The slot will be held for 10 minutes while you complete payment. If you already have an active appointment
            with this doctor today, we&apos;ll let you know instead of double-booking you.
          </p>
          <div className="flex gap-2">
            <button type="button" onClick={() => goTo("Patient info")} className="rounded-lg border border-(--line) px-4 py-2 text-sm">
              Back
            </button>
            <button type="button" disabled={pending} onClick={() => void confirmAndHold()} className="rounded-lg bg-teal-800 px-4 py-2 text-sm font-medium text-white disabled:opacity-60">
              {pending ? "Holding slot…" : "Confirm & continue to payment"}
            </button>
          </div>
        </div>
      ) : null}

      {step === "Payment" && heldAppointment ? (
        <div className="space-y-4">
          <PaymentMethodPicker
            appointmentId={heldAppointment.id}
            amountMinor={heldAppointment.consultationFeeMinor}
            currency={heldAppointment.feeCurrency}
            onCashConfirmed={() => goTo("Confirmed")}
            onBack={() => goTo("Review")}
          />
          <p className="text-xs text-slate-700">Reference {heldAppointment.reference}. Your slot is held for 10 minutes.</p>
        </div>
      ) : null}

      {step === "Confirmed" && heldAppointment ? (
        <div className="space-y-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center">
          <p className="text-3xl">✅</p>
          <h2 className="text-xl font-semibold text-emerald-900">Appointment confirmed</h2>
          <p className="text-sm text-emerald-800">
            Reference <strong>{heldAppointment.reference}</strong> · {formatMoney(heldAppointment.consultationFeeMinor, heldAppointment.feeCurrency)}
          </p>
          <Link href={`/appointments/${heldAppointment.id}`} className="inline-block rounded-lg bg-teal-800 px-4 py-2 text-sm font-medium text-white">
            View appointment
          </Link>
          {earlierJoined === "joined" ? (
            <p role="status" className="text-sm text-emerald-900">
              You&apos;re on the earlier-appointment list. If a sooner time opens, we&apos;ll offer it to you; your booking stays as it is until you accept. <Link href="/waitlist" className="font-semibold underline">Manage</Link>
            </p>
          ) : null}
          {earlierJoined === "failed" ? (
            <p role="alert" className="text-sm text-amber-900">
              Your appointment is booked, but we couldn&apos;t add you to the earlier-appointment list.
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
