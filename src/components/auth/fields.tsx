"use client";

import { useId, useState } from "react";
import type { ComponentProps, ReactNode } from "react";

const control =
  "block w-full min-h-12 rounded-xl border bg-white px-4 py-3 text-base text-slate-900 placeholder:text-slate-500 shadow-xs transition focus:border-teal-700 focus:outline-none focus:ring-4 focus:ring-teal-700/20 disabled:bg-slate-100";

type FieldProps = Omit<ComponentProps<"input">, "id"> & { label: string; error?: string | null; hint?: ReactNode };

export function Field({ label, error, hint, className = "", ...input }: FieldProps) {
  const id = useId();
  const describedBy = [error ? `${id}-error` : null, hint ? `${id}-hint` : null].filter(Boolean).join(" ") || undefined;
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-slate-800">{label}</label>
      <input id={id} aria-invalid={error ? true : undefined} aria-describedby={describedBy} className={`${control} ${error ? "border-rose-600" : "border-slate-300"} ${className}`} {...input} />
      {hint ? <p id={`${id}-hint`} className="mt-1.5 text-xs text-slate-600">{hint}</p> : null}
      {error ? <p id={`${id}-error`} className="mt-1.5 text-sm font-medium text-rose-700">{error}</p> : null}
    </div>
  );
}

export function PasswordField({ label, error, hint, ...input }: FieldProps) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const describedBy = [error ? `${id}-error` : null, hint ? `${id}-hint` : null].filter(Boolean).join(" ") || undefined;
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-slate-800">{label}</label>
      <div className="relative">
        <input id={id} type={visible ? "text" : "password"} aria-invalid={error ? true : undefined} aria-describedby={describedBy} className={`${control} pr-20 ${error ? "border-rose-600" : "border-slate-300"}`} {...input} />
        <button
          type="button"
          onClick={() => setVisible((value) => !value)}
          aria-pressed={visible}
          className="absolute inset-y-1 right-1 rounded-lg px-3 text-sm font-semibold text-teal-800 hover:bg-teal-50"
        >
          {visible ? "Hide" : "Show"}
          <span className="sr-only"> password</span>
        </button>
      </div>
      {hint ? <p id={`${id}-hint`} className="mt-1.5 text-xs text-slate-600">{hint}</p> : null}
      {error ? <p id={`${id}-error`} className="mt-1.5 text-sm font-medium text-rose-700">{error}</p> : null}
    </div>
  );
}

export function Checkbox({ children, error, ...input }: Omit<ComponentProps<"input">, "type" | "id"> & { error?: string | null }) {
  const id = useId();
  return (
    <div>
      <div className="flex items-start gap-3">
        <input id={id} type="checkbox" aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined} className="mt-0.5 h-5 w-5 shrink-0 rounded border-slate-400 accent-teal-800" {...input} />
        <label htmlFor={id} className="text-sm leading-snug text-slate-700">{children}</label>
      </div>
      {error ? <p id={`${id}-error`} className="mt-1.5 pl-8 text-sm font-medium text-rose-700">{error}</p> : null}
    </div>
  );
}

export function SubmitButton({ pending, children, pendingLabel = "Please wait…" }: { pending: boolean; children: ReactNode; pendingLabel?: string }) {
  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-teal-800 px-5 py-3 text-base font-semibold text-white shadow-sm transition hover:bg-teal-900 focus-visible:outline-offset-4 disabled:cursor-not-allowed disabled:opacity-70"
    >
      {pending ? (
        <>
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 animate-spin" fill="none"><circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity=".3" strokeWidth="3" /><path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></svg>
          {pendingLabel}
        </>
      ) : (
        children
      )}
    </button>
  );
}

export function FormAlert({ kind = "error", children }: { kind?: "error" | "success" | "info"; children: ReactNode }) {
  const tone = kind === "error" ? "border-rose-300 bg-rose-50 text-rose-900" : kind === "success" ? "border-emerald-300 bg-emerald-50 text-emerald-900" : "border-sky-300 bg-sky-50 text-sky-900";
  return <p role={kind === "error" ? "alert" : "status"} className={`rounded-xl border px-4 py-3 text-sm ${tone}`}>{children}</p>;
}

/** 0–4 score from length and character variety; purely advisory, the server policy is authoritative. */
export function passwordScore(password: string) {
  if (!password) return 0;
  let score = 0;
  if (password.length >= 12) score += 1;
  if (password.length >= 16) score += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
  if (/\d/.test(password) && /[^A-Za-z0-9]/.test(password)) score += 1;
  return score;
}

export function PasswordMeter({ password }: { password: string }) {
  const score = passwordScore(password);
  const labels = ["Too short", "Weak", "Fair", "Good", "Strong"];
  const colors = ["bg-slate-300", "bg-rose-500", "bg-amber-500", "bg-teal-600", "bg-emerald-600"];
  const label = password.length < 12 ? labels[0] : labels[Math.max(score, 1)];
  const filled = password.length < 12 ? (password ? 1 : 0) : Math.max(score, 1);
  return (
    <div aria-live="polite" className="mt-2">
      <div className="flex gap-1" aria-hidden="true">
        {[1, 2, 3, 4].map((step) => (
          <span key={step} className={`h-1.5 flex-1 rounded-full ${step <= filled ? colors[Math.min(filled, 4)] : "bg-slate-200"}`} />
        ))}
      </div>
      <p className="mt-1 text-xs text-slate-600">Password strength: <span className="font-semibold">{password ? label : "—"}</span> · use 12 or more characters</p>
    </div>
  );
}
