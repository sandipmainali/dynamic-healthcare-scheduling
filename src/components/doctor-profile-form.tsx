"use client";

import { useMemo, useState } from "react";
import { ui } from "@/src/components/ui";

type DoctorProfile = {
  displayName: string | null;
  email: string;
  status: string;
  doctor: {
    licenseNo: string;
    education: string | null;
    specialization: string | null;
    experienceYears: number | null;
    consultationTimezone: string;
    defaultDurationMinutes: number;
  } | null;
};

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "DR";
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className={ui.label}>
      {label} {hint ? <span className="font-normal text-slate-500">{hint}</span> : null}
      {children}
    </label>
  );
}

function Summary({ label, value }: { label: string; value: string }) {
  return <div><dt className="text-sm text-slate-500">{label}</dt><dd className="mt-1 break-words text-sm font-medium text-slate-950">{value}</dd></div>;
}

function ProfileCard({ title, onEdit, children }: { title: string; onEdit: () => void; children: React.ReactNode }) {
  return <section className="overflow-hidden rounded-2xl border border-(--line) bg-white shadow-sm"><div className="flex items-center justify-between gap-3 border-b border-(--line) px-5 py-4 sm:px-7"><h2 className="font-semibold text-slate-950">{title}</h2><button type="button" onClick={onEdit} className="min-h-10 rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold text-slate-800 hover:bg-slate-50">Edit</button></div><dl className="grid gap-x-8 gap-y-5 p-5 sm:grid-cols-2 sm:p-7">{children}</dl></section>;
}

export function DoctorProfileForm({ profile }: { profile: DoctorProfile }) {
  const existing = profile.doctor;
  const [form, setForm] = useState({
    displayName: profile.displayName ?? "",
    licenseNo: existing?.licenseNo ?? "",
    education: existing?.education ?? "",
    specialization: existing?.specialization ?? "",
    experienceYears: existing?.experienceYears?.toString() ?? "",
    consultationTimezone: existing?.consultationTimezone ?? "Asia/Kathmandu",
    defaultDurationMinutes: existing?.defaultDurationMinutes?.toString() ?? "25",
  });
  const [editing, setEditing] = useState(false);
  const [status, setStatus] = useState<{ kind: "idle" | "saving" | "saved" | "error"; message: string }>({ kind: "idle", message: "" });
  const completion = useMemo(() => {
    const values = [form.displayName, form.licenseNo, form.education, form.specialization, form.experienceYears];
    return Math.round((values.filter(Boolean).length / values.length) * 100);
  }, [form]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setStatus({ kind: "saving", message: "Saving your professional profile…" });
    try {
      const response = await fetch("/api/v1/me/profile", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          displayName: form.displayName,
          licenseNo: form.licenseNo,
          education: form.education || undefined,
          specialization: form.specialization || undefined,
          experienceYears: form.experienceYears ? Number(form.experienceYears) : undefined,
          consultationTimezone: form.consultationTimezone,
          defaultDurationMinutes: Number(form.defaultDurationMinutes),
        }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        setStatus({ kind: "error", message: body?.error ?? "Unable to save your profile. Please try again." });
        return;
      }
      setStatus({ kind: "saved", message: "Profile saved. Changes to clinical access and credentials may require administrator review." });
      setEditing(false);
    } catch {
      setStatus({ kind: "error", message: "We could not reach the clinic securely. Check your connection and try again." });
    }
  }

  if (!editing) {
    const value = (item: string) => item || "Not provided";
    return (
      <div className="space-y-5" aria-labelledby="doctor-profile-heading">
        <header className="overflow-hidden rounded-3xl border border-violet-200 bg-white shadow-sm">
          <div className="h-24 bg-gradient-to-r from-violet-800 via-violet-600 to-indigo-500 sm:h-32" />
          <div className="relative px-5 pb-5 sm:px-8">
            <div className="-mt-10 flex flex-wrap items-end justify-between gap-4 sm:-mt-12"><div className="flex items-end gap-4"><div aria-hidden="true" className="flex h-20 w-20 items-center justify-center rounded-2xl border-4 border-white bg-violet-100 text-2xl font-bold text-violet-800 shadow-md sm:h-24 sm:w-24">{initials(form.displayName)}</div><div className="pb-1"><p className="text-sm font-semibold text-violet-700">Professional profile</p><h1 id="doctor-profile-heading" className="text-2xl font-bold text-slate-950 sm:text-3xl">{form.displayName || "Doctor profile"}</h1><p className="mt-1 text-sm text-slate-600">{form.specialization || "Specialization not provided"} · {profile.email}</p></div></div><button type="button" onClick={() => setEditing(true)} className="min-h-11 rounded-lg bg-violet-700 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-800">Edit profile</button></div>
            <div className="mt-6 grid gap-4 border-t border-slate-200 pt-5 sm:grid-cols-3"><div><p className="text-2xl font-bold text-violet-800">{completion}%</p><p className="text-xs text-slate-600">Profile complete</p></div><div><p className="text-2xl font-bold text-slate-900">{form.experienceYears || "—"}</p><p className="text-xs text-slate-600">Years of experience</p></div><div><p className="text-2xl font-bold text-slate-900">{form.defaultDurationMinutes} min</p><p className="text-xs text-slate-600">Default consultation</p></div></div>
          </div>
        </header>
        {status.message ? <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">{status.message}</p> : null}
        <ProfileCard title="Identity & credentials" onEdit={() => setEditing(true)}><Summary label="Display name" value={value(form.displayName)} /><Summary label="Email address" value={profile.email} /><Summary label="Medical license / NMC number" value={value(form.licenseNo)} /><Summary label="Specialization" value={value(form.specialization)} /><Summary label="Education and qualifications" value={value(form.education)} /><Summary label="Experience" value={form.experienceYears ? `${form.experienceYears} years` : "Not provided"} /></ProfileCard>
        <ProfileCard title="Practice preferences" onEdit={() => setEditing(true)}><Summary label="Consultation timezone" value={form.consultationTimezone} /><Summary label="Default consultation length" value={`${form.defaultDurationMinutes} minutes`} /><Summary label="Account status" value={profile.status} /></ProfileCard>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-6" aria-labelledby="doctor-profile-heading">
      <header className="overflow-hidden rounded-3xl border border-violet-200 bg-white shadow-sm">
        <div className="h-24 bg-gradient-to-r from-violet-800 via-violet-600 to-indigo-500 sm:h-32" />
        <div className="relative px-5 pb-5 sm:px-8">
          <div className="-mt-10 flex flex-wrap items-end justify-between gap-4 sm:-mt-12">
            <div className="flex items-end gap-4">
              <div aria-hidden="true" className="flex h-20 w-20 items-center justify-center rounded-2xl border-4 border-white bg-violet-100 text-2xl font-bold text-violet-800 shadow-md sm:h-24 sm:w-24">{initials(form.displayName)}</div>
              <div className="pb-1">
                <p className="text-sm font-semibold text-violet-700">Professional profile</p>
                <h1 id="doctor-profile-heading" className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">{form.displayName || "Doctor profile"}</h1>
                <p className="mt-1 text-sm text-slate-600">{form.specialization || "Add your specialty"} · {profile.email}</p>
              </div>
            </div>
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">Account {profile.status.toLowerCase()}</span>
          </div>
          <div className="mt-6 grid gap-4 border-t border-slate-200 pt-5 sm:grid-cols-3">
            <div><p className="text-2xl font-bold text-violet-800">{completion}%</p><p className="text-xs text-slate-600">Profile complete</p></div>
            <div><p className="text-2xl font-bold text-slate-900">{form.experienceYears || "—"}</p><p className="text-xs text-slate-600">Years of experience</p></div>
            <div><p className="text-2xl font-bold text-slate-900">{form.defaultDurationMinutes} min</p><p className="text-xs text-slate-600">Default consultation</p></div>
          </div>
        </div>
      </header>

      {status.message ? <p role={status.kind === "error" ? "alert" : "status"} aria-live="polite" className={`rounded-xl border px-4 py-3 text-sm ${status.kind === "error" ? "border-rose-200 bg-rose-50 text-rose-900" : "border-emerald-200 bg-emerald-50 text-emerald-900"}`}>{status.message}</p> : null}

      <section className={`${ui.card} overflow-hidden`} aria-labelledby="identity-heading">
        <div className="border-b border-(--line) bg-slate-50/70 px-5 py-4 sm:px-6">
          <h2 id="identity-heading" className="font-semibold text-slate-950">Identity & credentials</h2>
          <p className="mt-1 text-sm text-slate-600">Keep these details accurate so patients and clinic staff see the right information.</p>
        </div>
        <div className="grid gap-5 p-5 sm:grid-cols-2 sm:p-6">
          <Field label="Display name"><input required minLength={2} className={ui.input} value={form.displayName} onChange={(e) => setForm({ ...form, displayName: e.target.value })} autoComplete="name" /></Field>
          <Field label="Email address" hint="(managed by hospital account)"><input disabled className={ui.input} value={profile.email} /></Field>
          <Field label="Medical license / NMC number"><input required className={ui.input} value={form.licenseNo} onChange={(e) => setForm({ ...form, licenseNo: e.target.value })} /></Field>
          <Field label="Specialization"><input className={ui.input} value={form.specialization} onChange={(e) => setForm({ ...form, specialization: e.target.value })} placeholder="e.g. Cardiology" /></Field>
          <Field label="Education and qualifications"><input className={ui.input} value={form.education} onChange={(e) => setForm({ ...form, education: e.target.value })} placeholder="e.g. MD, Cardiology" /></Field>
          <Field label="Years of experience"><input type="number" min="0" max="70" className={ui.input} value={form.experienceYears} onChange={(e) => setForm({ ...form, experienceYears: e.target.value })} /></Field>
        </div>
      </section>

      <section className={`${ui.card} overflow-hidden`} aria-labelledby="practice-heading">
        <div className="border-b border-(--line) bg-slate-50/70 px-5 py-4 sm:px-6">
          <h2 id="practice-heading" className="font-semibold text-slate-950">Practice preferences</h2>
          <p className="mt-1 text-sm text-slate-600">These settings help the scheduling team offer safe, accurate appointment times.</p>
        </div>
        <div className="grid gap-5 p-5 sm:grid-cols-2 sm:p-6">
          <Field label="Consultation timezone"><select className={ui.input} value={form.consultationTimezone} onChange={(e) => setForm({ ...form, consultationTimezone: e.target.value })}><option value="Asia/Kathmandu">Asia/Kathmandu (Nepal)</option><option value="Asia/Kolkata">Asia/Kolkata (India)</option><option value="UTC">UTC</option></select></Field>
          <Field label="Default consultation length"><select className={ui.input} value={form.defaultDurationMinutes} onChange={(e) => setForm({ ...form, defaultDurationMinutes: e.target.value })}><option value="15">15 minutes</option><option value="20">20 minutes</option><option value="25">25 minutes</option><option value="30">30 minutes</option><option value="45">45 minutes</option><option value="60">60 minutes</option></select></Field>
        </div>
      </section>

      <div className="sticky bottom-3 z-10 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-lg backdrop-blur sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-slate-600">Staff profile changes are protected by hospital MFA.</p>
        <div className="flex flex-col gap-2 sm:flex-row"><button type="button" onClick={() => setEditing(false)} className={ui.secondary}>Cancel</button><button type="submit" disabled={status.kind === "saving"} className={ui.primary}>{status.kind === "saving" ? "Saving…" : "Save professional profile"}</button></div>
      </div>
    </form>
  );
}
