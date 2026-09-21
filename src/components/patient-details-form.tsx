"use client";

import { useState } from "react";

type PatientDetails = {
  medicalRecordNo: string;
  givenName: string;
  familyName: string;
  dateOfBirth: string | null;
  gender: "FEMALE" | "MALE" | "OTHER" | "UNDISCLOSED";
  bloodGroup: string | null;
  phoneE164: string | null;
  addressLine1?: string | null;
  addressLine2?: string | null;
  city?: string | null;
  stateProvince?: string | null;
  postalCode?: string | null;
  country?: string | null;
  emergencyContactName?: string | null;
  emergencyContactPhone?: string | null;
  emergencyContactRelation?: string | null;
  allergies?: string | null;
  chronicConditions?: string | null;
  currentMedications?: string | null;
  insuranceProvider?: string | null;
  insurancePolicyNo?: string | null;
};

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block text-sm font-medium">
      {label} {hint ? <span className="font-normal text-slate-500">{hint}</span> : null}
      {children}
    </label>
  );
}

/**
 * Comprehensive self-service patient profile form: identity, contact address, emergency contact,
 * medical history, and insurance. Doctors see the medical-history and emergency-contact sections
 * read-only on the appointment detail page once a patient books with them (see
 * `PatientProfileCard`), so keeping this data current directly improves care safety.
 */
export function PatientDetailsForm({ initialPatient, email }: { initialPatient: PatientDetails; email: string }) {
  const [form, setForm] = useState({
    givenName: initialPatient.givenName,
    familyName: initialPatient.familyName,
    dateOfBirth: initialPatient.dateOfBirth?.slice(0, 10) ?? "",
    gender: initialPatient.gender,
    bloodGroup: initialPatient.bloodGroup ?? "",
    phoneE164: initialPatient.phoneE164 ?? "",
    addressLine1: initialPatient.addressLine1 ?? "",
    addressLine2: initialPatient.addressLine2 ?? "",
    city: initialPatient.city ?? "",
    stateProvince: initialPatient.stateProvince ?? "",
    postalCode: initialPatient.postalCode ?? "",
    country: initialPatient.country ?? "",
    emergencyContactName: initialPatient.emergencyContactName ?? "",
    emergencyContactPhone: initialPatient.emergencyContactPhone ?? "",
    emergencyContactRelation: initialPatient.emergencyContactRelation ?? "",
    allergies: initialPatient.allergies ?? "",
    chronicConditions: initialPatient.chronicConditions ?? "",
    currentMedications: initialPatient.currentMedications ?? "",
    insuranceProvider: initialPatient.insuranceProvider ?? "",
    insurancePolicyNo: initialPatient.insurancePolicyNo ?? "",
  });
  const [status, setStatus] = useState<{ kind: "idle" | "saving" | "saved" | "error"; message: string }>({
    kind: "idle",
    message: "",
  });

  function update<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setStatus({ kind: "saving", message: "Saving your details…" });
    const response = await fetch("/api/v1/me", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        givenName: form.givenName,
        familyName: form.familyName,
        dateOfBirth: form.dateOfBirth || undefined,
        gender: form.gender,
        bloodGroup: form.bloodGroup || undefined,
        phoneE164: form.phoneE164 || undefined,
        addressLine1: form.addressLine1 || undefined,
        addressLine2: form.addressLine2 || undefined,
        city: form.city || undefined,
        stateProvince: form.stateProvince || undefined,
        postalCode: form.postalCode || undefined,
        country: form.country || undefined,
        emergencyContactName: form.emergencyContactName || undefined,
        emergencyContactPhone: form.emergencyContactPhone || undefined,
        emergencyContactRelation: form.emergencyContactRelation || undefined,
        allergies: form.allergies || undefined,
        chronicConditions: form.chronicConditions || undefined,
        currentMedications: form.currentMedications || undefined,
        insuranceProvider: form.insuranceProvider || undefined,
        insurancePolicyNo: form.insurancePolicyNo || undefined,
      }),
    });
    const body = await response.json().catch(() => null);
    if (!response.ok) {
      setStatus({ kind: "error", message: body?.error ?? "Unable to save your details. Please try again." });
      return;
    }
    setStatus({ kind: "saved", message: "Your details were saved." });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5 rounded-2xl bg-white p-8 shadow-sm" aria-labelledby="patient-details-heading">
      <div>
        <h1 id="patient-details-heading" className="text-2xl font-semibold">
          My details
        </h1>
        <p className="text-sm text-slate-600">{email}</p>
      </div>

      <div className="rounded-lg bg-slate-50 p-3 text-sm">
        <span className="text-slate-500">Medical record number</span>
        <p className="font-mono text-base font-medium text-slate-900">{initialPatient.medicalRecordNo}</p>
      </div>

      <p role="status" aria-live="polite" className={`text-sm ${status.kind === "error" ? "text-rose-700" : "text-slate-600"}`}>
        {status.message}
      </p>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium">
          First name
          <input
            required
            minLength={1}
            maxLength={100}
            autoComplete="given-name"
            value={form.givenName}
            onChange={(event) => setForm({ ...form, givenName: event.target.value })}
            className="mt-1 w-full rounded-lg border border-(--line) px-3 py-2"
          />
        </label>
        <label className="block text-sm font-medium">
          Last name
          <input
            required
            minLength={1}
            maxLength={100}
            autoComplete="family-name"
            value={form.familyName}
            onChange={(event) => setForm({ ...form, familyName: event.target.value })}
            className="mt-1 w-full rounded-lg border border-(--line) px-3 py-2"
          />
        </label>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium">
          Date of birth
          <input
            type="date"
            autoComplete="bday"
            max={new Date().toISOString().slice(0, 10)}
            value={form.dateOfBirth}
            onChange={(event) => setForm({ ...form, dateOfBirth: event.target.value })}
            className="mt-1 w-full rounded-lg border border-(--line) px-3 py-2"
          />
        </label>
        <label className="block text-sm font-medium">
          Gender
          <select
            value={form.gender}
            onChange={(event) => setForm({ ...form, gender: event.target.value as PatientDetails["gender"] })}
            className="mt-1 w-full rounded-lg border border-(--line) px-3 py-2"
          >
            <option value="FEMALE">Female</option>
            <option value="MALE">Male</option>
            <option value="OTHER">Other</option>
            <option value="UNDISCLOSED">Prefer not to say</option>
          </select>
        </label>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium">
          Blood group <span className="font-normal text-slate-500">(optional)</span>
          <select
            value={form.bloodGroup}
            onChange={(event) => setForm({ ...form, bloodGroup: event.target.value })}
            className="mt-1 w-full rounded-lg border border-(--line) px-3 py-2"
          >
            <option value="">Not specified</option>
            {BLOOD_GROUPS.map((group) => (
              <option key={group} value={group}>
                {group}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm font-medium">
          Phone number
          <input
            type="tel"
            autoComplete="tel"
            placeholder="+9779800000000"
            value={form.phoneE164}
            onChange={(event) => setForm({ ...form, phoneE164: event.target.value })}
            className="mt-1 w-full rounded-lg border border-(--line) px-3 py-2"
          />
        </label>
      </div>

      <fieldset className="space-y-4 border-t border-(--line) pt-5">
        <legend className="px-0 text-sm font-semibold text-slate-800">Home address</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Address line 1">
            <input
              autoComplete="address-line1"
              value={form.addressLine1}
              onChange={(event) => update("addressLine1", event.target.value)}
              className="mt-1 w-full rounded-lg border border-(--line) px-3 py-2"
            />
          </Field>
          <Field label="Address line 2" hint="(optional)">
            <input
              autoComplete="address-line2"
              value={form.addressLine2}
              onChange={(event) => update("addressLine2", event.target.value)}
              className="mt-1 w-full rounded-lg border border-(--line) px-3 py-2"
            />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-4">
          <Field label="City">
            <input autoComplete="address-level2" value={form.city} onChange={(event) => update("city", event.target.value)} className="mt-1 w-full rounded-lg border border-(--line) px-3 py-2" />
          </Field>
          <Field label="State / province">
            <input autoComplete="address-level1" value={form.stateProvince} onChange={(event) => update("stateProvince", event.target.value)} className="mt-1 w-full rounded-lg border border-(--line) px-3 py-2" />
          </Field>
          <Field label="Postal code">
            <input autoComplete="postal-code" value={form.postalCode} onChange={(event) => update("postalCode", event.target.value)} className="mt-1 w-full rounded-lg border border-(--line) px-3 py-2" />
          </Field>
          <Field label="Country">
            <input autoComplete="country-name" value={form.country} onChange={(event) => update("country", event.target.value)} className="mt-1 w-full rounded-lg border border-(--line) px-3 py-2" />
          </Field>
        </div>
      </fieldset>

      <fieldset className="space-y-4 border-t border-(--line) pt-5">
        <legend className="px-0 text-sm font-semibold text-slate-800">Emergency contact</legend>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Full name">
            <input value={form.emergencyContactName} onChange={(event) => update("emergencyContactName", event.target.value)} className="mt-1 w-full rounded-lg border border-(--line) px-3 py-2" />
          </Field>
          <Field label="Phone number">
            <input type="tel" placeholder="+9779800000000" value={form.emergencyContactPhone} onChange={(event) => update("emergencyContactPhone", event.target.value)} className="mt-1 w-full rounded-lg border border-(--line) px-3 py-2" />
          </Field>
          <Field label="Relationship">
            <input placeholder="Spouse, parent, sibling…" value={form.emergencyContactRelation} onChange={(event) => update("emergencyContactRelation", event.target.value)} className="mt-1 w-full rounded-lg border border-(--line) px-3 py-2" />
          </Field>
        </div>
      </fieldset>

      <fieldset className="space-y-4 border-t border-(--line) pt-5">
        <legend className="px-0 text-sm font-semibold text-slate-800">Medical history</legend>
        <p className="text-xs text-slate-500">
          Shared only with the doctors treating you, to help them provide safer, faster care during your visit.
        </p>
        <Field label="Known allergies" hint="(medications, food, latex, etc.)">
          <textarea rows={2} value={form.allergies} onChange={(event) => update("allergies", event.target.value)} className="mt-1 w-full rounded-lg border border-(--line) px-3 py-2" />
        </Field>
        <Field label="Chronic conditions" hint="(e.g. diabetes, hypertension, asthma)">
          <textarea rows={2} value={form.chronicConditions} onChange={(event) => update("chronicConditions", event.target.value)} className="mt-1 w-full rounded-lg border border-(--line) px-3 py-2" />
        </Field>
        <Field label="Current medications">
          <textarea rows={2} value={form.currentMedications} onChange={(event) => update("currentMedications", event.target.value)} className="mt-1 w-full rounded-lg border border-(--line) px-3 py-2" />
        </Field>
      </fieldset>

      <fieldset className="space-y-4 border-t border-(--line) pt-5">
        <legend className="px-0 text-sm font-semibold text-slate-800">Insurance</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Provider" hint="(optional)">
            <input value={form.insuranceProvider} onChange={(event) => update("insuranceProvider", event.target.value)} className="mt-1 w-full rounded-lg border border-(--line) px-3 py-2" />
          </Field>
          <Field label="Policy number" hint="(optional)">
            <input value={form.insurancePolicyNo} onChange={(event) => update("insurancePolicyNo", event.target.value)} className="mt-1 w-full rounded-lg border border-(--line) px-3 py-2" />
          </Field>
        </div>
      </fieldset>

      <p className="rounded-lg bg-slate-50 p-3 text-xs text-slate-500">
        Your information is protected health information. It is only visible to your care team and clinic staff who
        need it to treat you, in line with our privacy and HIPAA-aligned data handling policy.
      </p>

      <button type="submit" disabled={status.kind === "saving"} className="rounded-lg bg-teal-800 px-5 py-2 text-white disabled:opacity-60">
        {status.kind === "saving" ? "Saving…" : "Save details"}
      </button>
    </form>
  );
}
