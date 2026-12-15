"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { NotificationBell } from "@/src/components/notification-bell";
import { createBrowserSupabase } from "@/src/lib/supabase/browser";

type Props = {
  email: string | null;
  displayName: string | null;
  roles: string[];
};

export function AppNav({ email, displayName, roles }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const isPatient = roles.includes("PATIENT");
  const isDoctor = roles.includes("DOCTOR");
  const isReception = roles.includes("RECEPTIONIST") || roles.includes("ADMIN") || roles.includes("SUPERADMIN");
  const isAdmin = roles.includes("ADMIN") || roles.includes("SUPERADMIN");

  async function signOut() {
    const supabase = createBrowserSupabase();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  const link = "inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-slate-800 hover:bg-teal-50 hover:text-teal-900";

  return (
    <header className="border-b border-(--line) bg-white">
      <a href="#main-content" className="skip-link">Skip to main content</a>
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-2 sm:px-6">
        <Link href="/" className="inline-flex min-h-11 items-center font-semibold tracking-tight text-teal-800">
          Himalayan Care Hospital
        </Link>
        <div className="flex items-center gap-2">
        <NotificationBell />
        <button
          type="button"
          className="inline-flex min-h-11 items-center rounded-lg border border-slate-400 px-3 text-sm font-semibold text-slate-900 md:hidden"
          aria-expanded={open}
          aria-controls="primary-nav"
          onClick={() => setOpen((value) => !value)}
        >
          {open ? "Close menu" : "Menu"}
        </button>
        </div>
        <nav id="primary-nav" aria-label="Primary" className={`${open ? "flex" : "hidden"} w-full flex-col gap-1 md:flex md:w-auto md:flex-row md:flex-wrap md:items-center`}>
          {isPatient ? (
            <>
              <Link className={link} href="/dashboard">Dashboard</Link>
              <Link className={link} href="/book">Book</Link>
              <Link className={link} href="/appointments">Appointments</Link>
              <Link className={link} href="/consultations">Visit notes</Link>
              <Link className={link} href="/waitlist">Waiting list</Link>
              <Link className={link} href="/notifications">Alerts</Link>
            </>
          ) : null}
          {isDoctor ? <Link className={link} href="/doctor">Doctor board</Link> : null}
          {isReception ? <Link className={link} href="/reception">Reception</Link> : null}
          {isAdmin ? <Link className={link} href="/admin">Admin</Link> : null}
          <Link className={link} href="/profile">{displayName ?? email}</Link>
          <button type="button" onClick={() => void signOut()} className={`${link} text-left text-teal-900`}>
            Sign out
          </button>
        </nav>
      </div>
    </header>
  );
}
