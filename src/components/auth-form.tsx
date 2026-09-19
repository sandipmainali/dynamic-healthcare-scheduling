"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createBrowserSupabase } from "@/src/lib/supabase/browser";

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const search = useSearchParams();
  const next = search.get("next") ?? "/appointments";
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(formData: FormData) {
    setPending(true);
    setError(null);
    const email = String(formData.get("email") ?? "");
    const password = String(formData.get("password") ?? "");
    const supabase = createBrowserSupabase();
    try {
      if (mode === "signup") {
        const givenName = String(formData.get("givenName") ?? "");
        const familyName = String(formData.get("familyName") ?? "");
        const { error: signError } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
            data: { given_name: givenName, family_name: familyName, full_name: `${givenName} ${familyName}`.trim() },
          },
        });
        if (signError) throw signError;
      } else {
        const { error: signError } = await supabase.auth.signInWithPassword({ email, password });
        if (signError) throw signError;
      }
      if (mode === "signup") {
        router.push(`/verify-email?email=${encodeURIComponent(email)}`);
      } else {
        const profile = await fetch("/api/v1/me", { credentials: "include" });
        const accountBody = await profile.json().catch(() => null) as { error?: string; roles?: string[]; status?: string } | null;
        if (!profile.ok) throw new Error(accountBody?.error ?? "Unable to load your account");
        const account = accountBody ?? {};
        const roles = account.roles ?? [];
        const isStaff = roles.some((role) => ["DOCTOR", "RECEPTIONIST", "ADMIN", "SUPERADMIN"].includes(role));
        if (isStaff) {
          const assurance = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
          const factors = await supabase.auth.mfa.listFactors();
          const hasVerifiedFactor = factors.data?.totp.some((factor) => factor.status === "verified") ?? false;
          router.push(!hasVerifiedFactor || assurance.data?.currentLevel !== "aal2"
            ? "/security/mfa"
            : account.status === "INVITED"
              ? "/profile"
            : roles.includes("SUPERADMIN") || roles.includes("ADMIN")
              ? "/admin"
              : roles.includes("DOCTOR") ? "/doctor" : "/reception");
        } else {
          router.push(next);
        }
        router.refresh();
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Authentication failed");
    } finally {
      setPending(false);
    }
  }

  return (
    <form action={onSubmit} className="mx-auto w-full max-w-md space-y-4 rounded-2xl border border-(--line) bg-white p-8 shadow-sm">
      <h1 className="text-xl font-semibold">{mode === "login" ? "Sign in" : "Create patient account"}</h1>
      {mode === "signup" ? (
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-sm">
            Given name
            <input name="givenName" required className="mt-1 w-full rounded-lg border border-(--line) px-3 py-2" />
          </label>
          <label className="block text-sm">
            Family name
            <input name="familyName" required className="mt-1 w-full rounded-lg border border-(--line) px-3 py-2" />
          </label>
        </div>
      ) : null}
      <label className="block text-sm">
        Email
        <input name="email" type="email" required className="mt-1 w-full rounded-lg border border-(--line) px-3 py-2" />
      </label>
      <label className="block text-sm">
        Password
        <input name="password" type="password" minLength={8} required className="mt-1 w-full rounded-lg border border-(--line) px-3 py-2" />
      </label>
      {error ? <p role="alert" className="text-sm text-rose-700">{error}</p> : null}
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-lg bg-teal-800 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-60"
      >
        {pending ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"}
      </button>
      {mode === "login" ? (
        <a href="/forgot-password" className="block text-center text-sm text-teal-800">
          Forgot your password?
        </a>
      ) : null}
    </form>
  );
}
