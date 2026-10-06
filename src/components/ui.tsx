import Link from "next/link";
import type { ReactNode } from "react";

/** Shared Tailwind class tokens so every portal uses the same, contrast-checked controls. */
export const ui = {
  card: "rounded-2xl border border-(--line) bg-white shadow-sm",
  input:
    "block w-full min-h-11 rounded-lg border border-slate-400 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500 disabled:bg-slate-100",
  label: "block text-sm font-medium text-slate-800",
  hint: "mt-1 text-xs text-slate-600",
  primary:
    "inline-flex min-h-11 items-center justify-center rounded-lg bg-teal-800 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-900 disabled:cursor-not-allowed disabled:opacity-50",
  secondary:
    "inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-400 bg-white px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50",
  danger:
    "inline-flex min-h-11 items-center justify-center rounded-lg border border-rose-700 bg-white px-4 py-2 text-sm font-semibold text-rose-800 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50",
  dangerSolid:
    "inline-flex min-h-11 items-center justify-center rounded-lg bg-rose-700 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-800 disabled:cursor-not-allowed disabled:opacity-50",
} as const;

export function PageHeader({ eyebrow, title, description, actions }: { eyebrow?: string; title: string; description?: string; actions?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        {eyebrow ? <p className="text-sm font-semibold text-teal-800">{eyebrow}</p> : null}
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">{title}</h1>
        {description ? <p className="mt-1 max-w-2xl text-sm text-slate-600 sm:text-base">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </header>
  );
}

const pillTones = {
  green: "bg-emerald-50 text-emerald-900 ring-emerald-200",
  amber: "bg-amber-50 text-amber-900 ring-amber-200",
  red: "bg-rose-50 text-rose-900 ring-rose-200",
  slate: "bg-slate-100 text-slate-800 ring-slate-300",
  teal: "bg-teal-50 text-teal-900 ring-teal-200",
} as const;

/** Status is always conveyed by text as well as colour (WCAG 1.4.1). */
export function Pill({ tone = "slate", children }: { tone?: keyof typeof pillTones; children: ReactNode }) {
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${pillTones[tone]}`}>{children}</span>;
}

export function Alert({ kind, children }: { kind: "success" | "error" | "info"; children: ReactNode }) {
  const tone = kind === "success" ? "border-emerald-300 bg-emerald-50 text-emerald-900" : kind === "error" ? "border-rose-300 bg-rose-50 text-rose-900" : "border-sky-300 bg-sky-50 text-sky-900";
  return (
    <p role={kind === "error" ? "alert" : "status"} className={`rounded-lg border px-4 py-3 text-sm ${tone}`}>
      {children}
    </p>
  );
}

export function StatCard({ label, value, hint, tone = "text-slate-900", href }: { label: string; value: number | string; hint?: string; tone?: string; href?: string }) {
  const body = (
    <>
      <dt className="text-sm font-medium text-slate-600">{label}</dt>
      <dd className={`mt-2 text-3xl font-semibold tabular-nums ${tone}`}>{value}</dd>
      {hint ? <dd className="mt-1 text-xs text-slate-600">{hint}</dd> : null}
    </>
  );
  return href ? (
    <Link href={href} className={`${ui.card} block p-5 transition hover:border-teal-700`}>
      {body}
    </Link>
  ) : (
    <div className={`${ui.card} p-5`}>{body}</div>
  );
}
