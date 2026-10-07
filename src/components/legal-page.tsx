import Link from "next/link";
import type { ReactNode } from "react";
import { BrandMark, HOSPITAL_NAME } from "@/src/components/auth/auth-shell";

export function LegalPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-slate-50">
      <a href="#main-content" className="skip-link">Skip to main content</a>
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-5 py-4">
          <Link href="/" aria-label={`${HOSPITAL_NAME} home`}><BrandMark /></Link>
          <Link href="/login" className="text-sm font-semibold text-teal-800 underline-offset-4 hover:underline">Sign in</Link>
        </div>
      </header>
      <main id="main-content" className="mx-auto max-w-3xl px-5 py-10">
        <h1 className="text-3xl font-semibold tracking-tight text-slate-900">{title}</h1>
        <p className="mt-1 text-sm text-slate-600">Last updated {updated}</p>
        <div className="mt-8 space-y-6 text-base leading-relaxed text-slate-800 [&_h2]:mb-2 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-slate-900 [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-6">{children}</div>
      </main>
    </div>
  );
}
