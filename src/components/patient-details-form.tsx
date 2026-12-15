"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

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

function Summary({ label, value, emphasis = false }: { label: string; value: string; emphasis?: boolean }) {
  return <div><dt className="text-sm text-slate-500">{label}</dt><dd className={`mt-1 wrap-break-word text-sm font-medium ${emphasis ? "text-rose-800" : "text-slate-950"}`}>{value}</dd></div>;
}

function ProfileCard({ title, onEdit, children }: { title: string; onEdit: () => void; children: React.ReactNode }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-(--line) bg-white shadow-sm">
      <div className="flex items-center justify-between gap-3 border-b border-(--line) px-5 py-4 sm:px-7">
        <h2 className="font-semibold text-slate-950">{title}</h2>
        <button type="button" onClick={onEdit} className="min-h-10 rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold text-slate-800 hover:bg-slate-50">Edit</button>
      </div>
      <dl className="grid gap-x-8 gap-y-5 p-5 sm:grid-cols-2 sm:p-7">{children}</dl>
    </section>
  );
}

/**
 * Comprehensive self-service patient profile form: identity, contact address, emergency contact,
 * medical history, and insurance. Doctors see the medical-history and emergency-contact sections
 * read-only on the appointment detail page once a patient books with them (see
 * `PatientProfileCard`), so keeping this data current directly improves care safety.
 */
export function PatientDetailsForm({
  initialPatient,
  email,
  displayName,
  bookingRequired = false,
}: {
  initialPatient: PatientDetails;
  email: string;
  displayName?: string | null;
  bookingRequired?: boolean;
}) {
  const router = useRouter();
  const [savedDisplayName, setSavedDisplayName] = useState(displayName ?? "");
  const [editing, setEditing] = useState(bookingRequired);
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

  const completionFields = [form.givenName, form.familyName, form.dateOfBirth, form.phoneE164];
  const completion = Math.round((completionFields.filter(Boolean).length / completionFields.length) * 100);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    const invalidPhone = [form.phoneE164, form.emergencyContactPhone].find((value) => value && !/^\+977\d{10}$/.test(value.replace(/[\s()-]/g, "")));
    if (invalidPhone) {
      setStatus({ kind: "error", message: "Enter Nepal's +977 country code followed by exactly 10 digits, for example +9779861122333." });
      return;
    }
    setStatus({ kind: "saving", message: "Saving your details…" });
    try {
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
      setSavedDisplayName(`${form.givenName} ${form.familyName}`.trim());
      setStatus({ kind: "saved", message: "Your details were saved." });
      if (bookingRequired) {
        router.push("/book");
        return;
      }
      setEditing(false);
    } catch {
      setStatus({ kind: "error", message: "We could not reach the clinic securely. Check your connection and try again." });
    }
  }

  if (!editing) {
    const patientName = savedDisplayName || `${form.givenName} ${form.familyName}`.trim();
    const address = [form.addressLine1, form.addressLine2, form.city, form.stateProvince, form.postalCode, form.country].filter(Boolean).join(", ");
    const value = (item: string) => item || "Not provided";
    return (
      <div className="space-y-5" aria-labelledby="patient-profile-heading">
        {bookingRequired ? (
          <div role="alert" className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
            Add your date of birth and phone number to your profile before booking an appointment.
          </div>
        ) : null}
        <header className="overflow-hidden rounded-3xl border border-sky-200 bg-white shadow-sm">
          <div className="h-24 bg-linear-to-r from-cyan-700 via-sky-600 to-blue-700 sm:h-32" />
          <div className="relative px-5 pb-5 sm:px-8">
            <div className="-mt-10 flex flex-wrap items-end justify-between gap-4 sm:-mt-12">
              <div className="flex items-end gap-4">
                <div aria-hidden="true" className="flex h-20 w-20 items-center justify-center rounded-2xl border-4 border-white bg-sky-100 text-2xl font-bold text-sky-800 shadow-md sm:h-24 sm:w-24">{`${form.givenName[0] ?? ""}${form.familyName[0] ?? ""}`.toUpperCase() || "PT"}</div>
                <div className="pb-1"><p className="text-sm font-semibold text-sky-700">Patient profile</p><h1 id="patient-profile-heading" className="text-2xl font-bold text-slate-950 sm:text-3xl">{patientName}</h1><p className="mt-1 text-sm text-slate-600">{initialPatient.medicalRecordNo} · {email}</p></div>
              </div>
              <button type="button" onClick={() => setEditing(true)} className="min-h-11 rounded-lg bg-teal-800 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-900">Edit profile</button>
            </div>
            <div className="mt-6 grid gap-4 border-t border-slate-200 pt-5 sm:grid-cols-3"><div><p className="text-2xl font-bold text-sky-800">{completion}%</p><p className="text-xs text-slate-600">Profile complete</p></div><div><p className="text-2xl font-bold text-slate-900">{form.bloodGroup || "—"}</p><p className="text-xs text-slate-600">Blood group</p></div><div><p className="text-2xl font-bold text-slate-900">{form.phoneE164 ? "Ready" : "Add"}</p><p className="text-xs text-slate-600">Contact details</p></div></div>
          </div>
        </header>
        {status.message ? <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">{status.message}</p> : null}
        <ProfileCard title="Basic information" onEdit={() => setEditing(true)}><Summary label="First name" value={value(form.givenName)} /><Summary label="Last name" value={value(form.familyName)} /><Summary label="Date of birth" value={value(form.dateOfBirth)} /><Summary label="Gender" value={form.gender === "UNDISCLOSED" ? "Prefer not to say" : value(form.gender)} /><Summary label="Blood group" value={value(form.bloodGroup)} /><Summary label="Medical record number" value={initialPatient.medicalRecordNo} /></ProfileCard>
        <ProfileCard title="Contact information" onEdit={() => setEditing(true)}><Summary label="Email address" value={email} /><Summary label="Phone number" value={value(form.phoneE164)} /><Summary label="Address" value={value(address)} /></ProfileCard>
        <ProfileCard title="Medical records" onEdit={() => setEditing(true)}><Summary label="Known allergies" value={value(form.allergies)} emphasis={Boolean(form.allergies)} /><Summary label="Chronic conditions" value={value(form.chronicConditions)} /><Summary label="Current medications" value={value(form.currentMedications)} /></ProfileCard>
        <ProfileCard title="Emergency contact" onEdit={() => setEditing(true)}><Summary label="Name" value={value(form.emergencyContactName)} /><Summary label="Phone number" value={value(form.emergencyContactPhone)} /><Summary label="Relationship" value={value(form.emergencyContactRelation)} /></ProfileCard>
        <ProfileCard title="Insurance" onEdit={() => setEditing(true)}><Summary label="Provider" value={value(form.insuranceProvider)} /><Summary label="Policy number" value={value(form.insurancePolicyNo)} /></ProfileCard>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6" aria-labelledby="patient-details-heading">
      {bookingRequired ? (
        <div role="alert" className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          Complete your name, date of birth, and phone number to continue booking.
        </div>
      ) : null}
      <header className="overflow-hidden rounded-3xl border border-sky-200 bg-white shadow-sm">
        <div className="h-24 bg-linear-to-r from-cyan-700 via-sky-600 to-blue-700 sm:h-32" />
        <div className="relative px-5 pb-5 sm:px-8">
          <div className="-mt-10 flex flex-wrap items-end justify-between gap-4 sm:-mt-12">
            <div className="flex items-end gap-4">
              <div aria-hidden="true" className="flex h-20 w-20 items-center justify-center rounded-2xl border-4 border-white bg-sky-100 text-2xl font-bold text-sky-800 shadow-md sm:h-24 sm:w-24">{`${form.givenName[0] ?? ""}${form.familyName[0] ?? ""}`.toUpperCase() || "PT"}</div>
              <div className="pb-1">
                <p className="text-sm font-semibold text-sky-700">Patient profile</p>
                <h1 id="patient-details-heading" className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">{savedDisplayName || `${form.givenName} ${form.familyName}`}</h1>
                <p className="mt-1 text-sm text-slate-600">{initialPatient.medicalRecordNo} · {email}</p>
              </div>
            </div>
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">Verified patient</span>
          </div>
          <div className="mt-6 grid gap-4 border-t border-slate-200 pt-5 sm:grid-cols-3">
            <div><p className="text-2xl font-bold text-sky-800">{completion}%</p><p className="text-xs text-slate-600">Profile complete</p></div>
            <div><p className="text-2xl font-bold text-slate-900">{form.bloodGroup || "—"}</p><p className="text-xs text-slate-600">Blood group</p></div>
            <div><p className="text-2xl font-bold text-slate-900">{form.phoneE164 ? "Ready" : "Add"}</p><p className="text-xs text-slate-600">Contact details</p></div>
          </div>
        </div>
      </header>

      <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"><strong>Privacy first.</strong> Your medical information is shared only with your treating care team and authorized clinic staff who need it for care.</div>

      {status.message ? <p role={status.kind === "error" ? "alert" : "status"} aria-live="polite" className={`rounded-xl border px-4 py-3 text-sm ${status.kind === "error" ? "border-rose-200 bg-rose-50 text-rose-900" : "border-emerald-200 bg-emerald-50 text-emerald-900"}`}>{status.message}</p> : null}

      <section className="rounded-2xl border border-(--line) bg-white p-5 shadow-sm sm:p-6" aria-labelledby="personal-info-heading">
        <div className="mb-5 border-b border-(--line) pb-4"><h2 id="personal-info-heading" className="font-semibold text-slate-950">Personal information</h2><p className="mt-1 text-sm text-slate-600">Used to identify you safely and coordinate your appointments.</p></div>
      <div className="mb-5 rounded-xl bg-slate-50 p-3 text-sm">
        <span className="text-slate-500">Medical record number</span>
        <p className="font-mono text-base font-medium text-slate-900">{initialPatient.medicalRecordNo}</p>
      </div>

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
          Date of birth <span className="text-rose-700">(required for booking)</span>
          <input
            type="date"
            required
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
          Phone number <span className="text-rose-700">(required for booking)</span>
          <input
            type="tel"
            required
            autoComplete="tel"
            inputMode="tel"
            pattern="\+977[\s()-]*\d{10}"
            title="Use Nepal's +977 country code followed by exactly 10 digits, for example +9779861122333"
            placeholder="+9779861122333"
            value={form.phoneE164}
            onChange={(event) => setForm({ ...form, phoneE164: event.target.value.replace(/[^0-9+()\s-]/g, "") })}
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
      </section>

      <section className="rounded-2xl border border-(--line) bg-white p-5 shadow-sm sm:p-6" aria-labelledby="emergency-heading">
      <div className="mb-5 border-b border-(--line) pb-4"><h2 id="emergency-heading" className="font-semibold text-slate-950">Emergency contact</h2><p className="mt-1 text-sm text-slate-600">Someone the clinic can contact if you need urgent assistance.</p></div>
      <fieldset className="space-y-4" >
        <legend className="sr-only">Emergency contact details</legend>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Full name">
            <input value={form.emergencyContactName} onChange={(event) => update("emergencyContactName", event.target.value)} className="mt-1 w-full rounded-lg border border-(--line) px-3 py-2" />
          </Field>
          <Field label="Phone number">
            <input type="tel" inputMode="tel" pattern="\+977[\s()-]*\d{10}" title="Use Nepal's +977 country code followed by exactly 10 digits" placeholder="+9779861122333" value={form.emergencyContactPhone} onChange={(event) => update("emergencyContactPhone", event.target.value.replace(/[^0-9+()\s-]/g, ""))} className="mt-1 w-full rounded-lg border border-(--line) px-3 py-2" />
          </Field>
          <Field label="Relationship">
            <input placeholder="Spouse, parent, sibling…" value={form.emergencyContactRelation} onChange={(event) => update("emergencyContactRelation", event.target.value)} className="mt-1 w-full rounded-lg border border-(--line) px-3 py-2" />
          </Field>
        </div>
      </fieldset>
      </section>

      <section className="rounded-2xl border border-(--line) bg-white p-5 shadow-sm sm:p-6" aria-labelledby="medical-heading">
      <div className="mb-5 border-b border-(--line) pb-4"><h2 id="medical-heading" className="font-semibold text-slate-950">Medical records</h2><p className="mt-1 text-sm text-slate-600">Share accurate information to help your care team make safer decisions.</p></div>
      <fieldset className="space-y-4">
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
      </section>

      <section className="rounded-2xl border border-(--line) bg-white p-5 shadow-sm sm:p-6" aria-labelledby="insurance-heading">
      <div className="mb-5 border-b border-(--line) pb-4"><h2 id="insurance-heading" className="font-semibold text-slate-950">Insurance</h2><p className="mt-1 text-sm text-slate-600">Optional billing information for your care team.</p></div>
      <fieldset className="space-y-4 border-t border-(--line) pt-5">
        <legend className="sr-only">Insurance details</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Provider" hint="(optional)">
            <input value={form.insuranceProvider} onChange={(event) => update("insuranceProvider", event.target.value)} className="mt-1 w-full rounded-lg border border-(--line) px-3 py-2" />
          </Field>
          <Field label="Policy number" hint="(optional)">
            <input value={form.insurancePolicyNo} onChange={(event) => update("insurancePolicyNo", event.target.value)} className="mt-1 w-full rounded-lg border border-(--line) px-3 py-2" />
          </Field>
        </div>
      </fieldset>
      </section>

      <p className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs leading-5 text-slate-600">
        Your information is protected health information. It is only visible to your care team and clinic staff who
        need it to treat you, in line with our privacy and HIPAA-aligned data handling policy.
      </p>

      <div className="sticky bottom-3 z-10 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-lg backdrop-blur sm:flex-row sm:items-center sm:justify-between"><p className="text-xs text-slate-600">You can update these details at any time. Save after making changes.</p><div className="flex flex-col gap-2 sm:flex-row"><button type="button" onClick={() => setEditing(false)} className="min-h-11 rounded-lg border border-slate-300 px-4 py-2 font-semibold text-slate-800">Cancel</button><button type="submit" disabled={status.kind === "saving"} className="min-h-11 rounded-lg bg-teal-800 px-5 py-2 font-semibold text-white disabled:opacity-60">{status.kind === "saving" ? "Saving…" : "Save patient profile"}</button></div></div>
    </form>
  );
}
