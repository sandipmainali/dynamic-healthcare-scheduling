"use client";

import { useEffect, useState } from "react";
import { PatientDetailsForm } from "@/src/components/patient-details-form";

type Profile = {
  user: { displayName: string | null; email: string; status: string };
  roles: string[];
  doctor: { licenseNo: string; education: string | null; specialization: string | null; experienceYears: number | null; consultationTimezone: string; defaultDurationMinutes: number } | null;
  patient: {
    medicalRecordNo: string;
    givenName: string;
    familyName: string;
    dateOfBirth: string | null;
    gender: "FEMALE" | "MALE" | "OTHER" | "UNDISCLOSED";
    bloodGroup: string | null;
    phoneE164: string | null;
    addressLine1: string | null;
    addressLine2: string | null;
    city: string | null;
    stateProvince: string | null;
    postalCode: string | null;
    country: string | null;
    emergencyContactName: string | null;
    emergencyContactPhone: string | null;
    emergencyContactRelation: string | null;
    allergies: string | null;
    chronicConditions: string | null;
    currentMedications: string | null;
    insuranceProvider: string | null;
    insurancePolicyNo: string | null;
  } | null;
};

export default function ProfilePage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [form, setForm] = useState({ displayName: "", licenseNo: "", education: "", specialization: "", experienceYears: "", consultationTimezone: "Asia/Kathmandu", defaultDurationMinutes: "25" });
  const [message, setMessage] = useState("Loading profile...");
  const isDoctor = profile?.roles.includes("DOCTOR") ?? false;
  const isStaff = profile?.roles.some((role) => ["DOCTOR", "RECEPTIONIST", "ADMIN", "SUPERADMIN"].includes(role)) ?? false;

  useEffect(() => {
    // Staff (doctor/receptionist/admin) accounts fetch through the staff profile endpoint; pure
    // patient accounts are read/patched through /api/v1/me instead (see PatientDetailsForm).
    void fetch("/api/v1/me").then(async (response) => {
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Unable to load profile");
      const value = body as Profile;
      setProfile(value);
      setForm((current) => ({ ...current, displayName: value.user.displayName ?? "", licenseNo: value.doctor?.licenseNo ?? "", education: value.doctor?.education ?? "", specialization: value.doctor?.specialization ?? "", experienceYears: value.doctor?.experienceYears?.toString() ?? "", consultationTimezone: value.doctor?.consultationTimezone ?? current.consultationTimezone, defaultDurationMinutes: value.doctor?.defaultDurationMinutes?.toString() ?? current.defaultDurationMinutes }));
      setMessage("");
    }).catch((error: Error) => setMessage(error.message));
  }, []);

  async function submit(event: React.SubmitEvent) {
    event.preventDefault();
    setMessage("Saving...");
    const response = await fetch("/api/v1/me/profile", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ displayName: form.displayName, ...(isDoctor ? { licenseNo: form.licenseNo, education: form.education || undefined, specialization: form.specialization || undefined, experienceYears: form.experienceYears ? Number(form.experienceYears) : undefined, consultationTimezone: form.consultationTimezone, defaultDurationMinutes: Number(form.defaultDurationMinutes) } : {}) }) });
    const body = await response.json();
    setMessage(response.ok ? "Profile saved. An administrator must activate your account before operational access." : body.error ?? "Unable to save profile");
  }

  if (profile && !isStaff && profile.patient) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-12">
        <PatientDetailsForm initialPatient={profile.patient} email={profile.user.email} />
      </main>
    );
  }

  return <main className="mx-auto max-w-2xl px-6 py-12"><form onSubmit={submit} className="space-y-5 rounded-2xl bg-white p-8 shadow-sm"><h1 className="text-2xl font-semibold">Complete your staff profile</h1><p className="text-sm text-slate-600">{profile?.user.email}</p><p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Account status: <strong>{profile?.user.status ?? "loading"}</strong>. An administrator must review and activate your account before clinical access is enabled.</p><p role="status" aria-live="polite" className="text-sm text-slate-600">{message}</p><label className="block text-sm font-medium">Full name<input required minLength={2} value={form.displayName} onChange={(e) => setForm({ ...form, displayName: e.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2" /></label>{isDoctor && <div className="grid gap-4 sm:grid-cols-2"><label className="text-sm font-medium">NMC/license number<input required value={form.licenseNo} onChange={(e) => setForm({ ...form, licenseNo: e.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2" /></label><label className="text-sm font-medium">Experience (years)<input type="number" min="0" max="70" value={form.experienceYears} onChange={(e) => setForm({ ...form, experienceYears: e.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2" /></label><label className="text-sm font-medium">Specialization<input value={form.specialization} onChange={(e) => setForm({ ...form, specialization: e.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2" /></label><label className="text-sm font-medium">Education<input value={form.education} onChange={(e) => setForm({ ...form, education: e.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2" /></label></div>}<button className="rounded-lg bg-teal-800 px-5 py-2 text-white">Save profile</button></form></main>;
}
