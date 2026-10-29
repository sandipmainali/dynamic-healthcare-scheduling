"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Props = {
  displayName: string | null;
  email: string;
  status: string;
  roles: string[];
  backHref: string;
};

const ROLE_LABELS: Record<string, string> = {
  ADMIN: "Administrator",
  SUPERADMIN: "Super administrator",
  RECEPTIONIST: "Receptionist",
};

export function StaffProfileForm({ displayName, email, status, roles, backHref }: Props) {
  const router = useRouter();
  const [name, setName] = useState(displayName ?? "");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch("/api/v1/me/profile", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ displayName: name.trim() }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error ?? "Unable to update your profile.");
      setName(body?.profile?.user?.displayName ?? name.trim());
      setMessage("Your profile was updated.");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to update your profile.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <a href={backHref} className="inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-slate-700 hover:bg-slate-100">
        <span aria-hidden="true">←</span> Back to dashboard
      </a>
      <section className="rounded-2xl border border-(--line) bg-white p-6 shadow-sm" aria-labelledby="staff-profile-heading">
        <p className="text-sm font-medium text-teal-800">Account settings</p>
        <h1 id="staff-profile-heading" className="mt-1 text-2xl font-semibold text-slate-950">My profile</h1>
        <p className="mt-2 text-sm text-slate-600">Manage the name shown in the administration portal. Your clinical and administrative access remains tied to your verified account.</p>

        <form onSubmit={(event) => void save(event)} className="mt-6 space-y-5">
          <label className="block text-sm font-medium text-slate-800">
            Display name
            <input
              required
              minLength={2}
              maxLength={160}
              autoComplete="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="mt-1 min-h-11 w-full rounded-lg border border-(--line) px-3 py-2"
            />
            <span className="mt-1 block text-xs font-normal text-slate-600">Use your name without a clinical title. The portal identifies your administrator role separately.</span>
          </label>

          <dl className="grid gap-4 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-slate-600">Sign-in email</dt>
              <dd className="mt-1 break-all font-medium text-slate-900">{email}</dd>
              <dd className="mt-1 text-xs text-slate-600">Contact a super administrator to change this verified address.</dd>
            </div>
            <div>
              <dt className="text-slate-600">Account status</dt>
              <dd className="mt-1 font-medium text-slate-900">{status.replaceAll("_", " ")}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-slate-600">Access roles</dt>
              <dd className="mt-1 flex flex-wrap gap-2">
                {roles.map((role) => (
                  <span key={role} className="rounded-full bg-teal-100 px-3 py-1 text-xs font-semibold text-teal-900">
                    {ROLE_LABELS[role] ?? role.replaceAll("_", " ")}
                  </span>
                ))}
              </dd>
            </div>
          </dl>

          <div className="flex flex-wrap items-center gap-3">
            <button type="submit" disabled={saving || name.trim().length < 2} className="min-h-11 rounded-lg bg-teal-800 px-5 py-2 text-sm font-semibold text-white disabled:opacity-60">
              {saving ? "Saving…" : "Save profile"}
            </button>
            <a href="/security/mfa" className="inline-flex min-h-11 items-center rounded-lg border border-(--line) px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50">
              Security &amp; MFA
            </a>
          </div>
          {message ? <p role={message.includes("updated") ? "status" : "alert"} className="text-sm text-slate-700">{message}</p> : null}
        </form>
      </section>
    </div>
  );
}
