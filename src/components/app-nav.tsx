"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { createBrowserSupabase } from "@/src/lib/supabase/browser";

type Props = {
  email: string | null;
  displayName: string | null;
  roles: string[];
};

export function AppNav({ email, displayName, roles }: Props) {
  const router = useRouter();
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

  return (
    <header className="border-b border-(--line) bg-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-4">
        <Link href="/" className="font-semibold tracking-tight text-teal-800">
          Himalaya Clinic
        </Link>
        <nav className="flex flex-wrap items-center gap-4 text-sm text-slate-600">
          {isPatient ? (
            <>
              <Link href="/dashboard">Dashboard</Link>
              <Link href="/book">Book</Link>
              <Link href="/appointments">Appointments</Link>
              <Link href="/waitlist">Waiting list</Link>
              <Link href="/notifications">Alerts</Link>
            </>
          ) : null}
          {isDoctor ? <Link href="/doctor">Doctor board</Link> : null}
          {isReception ? <Link href="/reception">Reception</Link> : null}
          {isAdmin ? <Link href="/admin">Admin</Link> : null}
          <Link href="/profile">{displayName ?? email}</Link>
          <button type="button" onClick={() => void signOut()} className="text-teal-800">
            Sign out
          </button>
        </nav>
      </div>
    </header>
  );
}
