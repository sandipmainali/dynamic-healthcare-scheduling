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
};

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

/**
 * Self-service patient details form (medical record number, name, date of birth, optional blood
 * group, gender, phone). The medical record number is system-generated at account creation and is
 * always read-only here.
 */
export function PatientDetailsForm({ initialPatient, email }: { initialPatient: PatientDetails; email: string }) {
  const [form, setForm] = useState({
    givenName: initialPatient.givenName,
    familyName: initialPatient.familyName,
    dateOfBirth: initialPatient.dateOfBirth?.slice(0, 10) ?? "",
    gender: initialPatient.gender,
    bloodGroup: initialPatient.bloodGroup ?? "",
    phoneE164: initialPatient.phoneE164 ?? "",
  });
  const [status, setStatus] = useState<{ kind: "idle" | "saving" | "saved" | "error"; message: string }>({
    kind: "idle",
    message: "",
  });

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

      <button type="submit" disabled={status.kind === "saving"} className="rounded-lg bg-teal-800 px-5 py-2 text-white disabled:opacity-60">
        {status.kind === "saving" ? "Saving…" : "Save details"}
      </button>
    </form>
  );
}
