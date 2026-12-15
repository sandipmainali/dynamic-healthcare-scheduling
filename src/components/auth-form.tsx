"use client";

import Link from "next/link";
import { useState } from "react";
import type { FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createBrowserSupabase } from "@/src/lib/supabase/browser";
import { isMfaRequiredResponse } from "@/src/lib/auth/mfa-routing";
import { safeAuthRedirect } from "@/src/server/auth/redirect";
import { Checkbox, Field, FormAlert, PasswordField, PasswordMeter, SubmitButton } from "@/src/components/auth/fields";

export const TERMS_VERSION = "2026-10";
const STAFF_ROLES = ["DOCTOR", "RECEPTIONIST", "ADMIN", "SUPERADMIN"];

type Errors = Partial<Record<"givenName" | "familyName" | "email" | "password" | "confirm" | "terms", string>>;

function friendlyAuthError(message: string) {
  if (/invalid login credentials/i.test(message)) return "The email or password is incorrect.";
  if (/email not confirmed/i.test(message)) return "Please verify your email address first. Check your inbox for the confirmation link.";
  if (/rate limit|too many/i.test(message)) return "Too many attempts. Please wait a few minutes and try again.";
  return message;
}

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const search = useSearchParams();
  const next = safeAuthRedirect(search.get("next"));
  const resetSucceeded = search.get("reset") === "success";
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Errors>({});
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const isSignup = mode === "signup";

  function validate(form: FormData): Errors {
    const errors: Errors = {};
    if (isSignup) {
      if (!String(form.get("givenName") ?? "").trim()) errors.givenName = "Enter your given name.";
      if (!String(form.get("familyName") ?? "").trim()) errors.familyName = "Enter your family name.";
    }
    if (!/^\S+@\S+\.\S+$/.test(String(form.get("email") ?? "").trim())) errors.email = "Enter a valid email address.";
    const pass = String(form.get("password") ?? "");
    if (!pass) errors.password = "Enter your password.";
    else if (isSignup && pass.length < 12) errors.password = "Use at least 12 characters.";
    if (isSignup) {
      if (String(form.get("confirm") ?? "") !== pass) errors.confirm = "The passwords do not match.";
      if (form.get("terms") !== "on") errors.terms = "You must accept the Terms and Conditions and Privacy Policy to create an account.";
    }
    return errors;
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const errors = validate(form);
    setFieldErrors(errors);
    setError(null);
    if (Object.keys(errors).length > 0) {
      const first = Object.keys(errors)[0];
      event.currentTarget.querySelector<HTMLElement>(first === "terms" ? "input[name=terms]" : `input[name=${first}]`)?.focus();
      return;
    }

    setPending(true);
    const email = String(form.get("email")).trim();
    const pass = String(form.get("password"));
    const supabase = createBrowserSupabase();
    try {
      if (isSignup) {
        const givenName = String(form.get("givenName")).trim();
        const familyName = String(form.get("familyName")).trim();
        const { error: signError } = await supabase.auth.signUp({
          email,
          password: pass,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
            data: {
              given_name: givenName,
              family_name: familyName,
              full_name: `${givenName} ${familyName}`.trim(),
              terms_accepted_at: new Date().toISOString(),
              terms_version: TERMS_VERSION,
            },
          },
        });
        if (signError) throw signError;
        router.push(`/verify-email?email=${encodeURIComponent(email)}`);
        return;
      }

      const { error: signError } = await supabase.auth.signInWithPassword({ email, password: pass });
      if (signError) throw signError;
      const profile = await fetch("/api/v1/me", { credentials: "include" });
      const account = (await profile.json().catch(() => null)) as { error?: string; code?: string; roles?: string[]; status?: string } | null;
      if (isMfaRequiredResponse(profile.ok, account?.code)) {
        router.replace("/security/mfa");
        return;
      }
      if (!profile.ok) throw new Error(account?.error ?? "Unable to load your account");
      const roles = account?.roles ?? [];

      if (!roles.some((role) => STAFF_ROLES.includes(role))) {
        router.push(next);
      } else {
        const factors = await supabase.auth.mfa.listFactors();
        const hasVerifiedFactor = factors.data?.totp.some((factor) => factor.status === "verified") ?? false;
        // A trusted device (MFA completed here within 24h) skips the code; any other browser must enter it.
        const status = hasVerifiedFactor ? await fetch("/api/v1/auth/mfa-status", { credentials: "include" }).then((r) => r.json()).catch(() => null) as { satisfied?: boolean } | null : null;
        router.push(!status?.satisfied
          ? "/security/mfa"
          : account?.status === "INVITED"
            ? "/profile"
            : roles.includes("SUPERADMIN") || roles.includes("ADMIN")
              ? "/admin"
              : roles.includes("DOCTOR") ? "/doctor" : "/reception");
      }
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? friendlyAuthError(cause.message) : "Authentication failed. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div>
      <h1 className="text-3xl font-semibold tracking-tight text-slate-900">{isSignup ? "Create your patient account" : "Welcome back"}</h1>
      <p className="mt-2 text-base text-slate-600">
        {isSignup ? "Book appointments and access your care online. It only takes a minute." : "Sign in to manage appointments, visit notes and your health records."}
      </p>

      <form onSubmit={(event) => void onSubmit(event)} noValidate className="mt-8 space-y-5">
        {resetSucceeded && !isSignup ? <FormAlert kind="success">Your password was updated. Sign in with your new password.</FormAlert> : null}
        {error ? <FormAlert>{error}</FormAlert> : null}

        {isSignup ? (
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Given name" name="givenName" autoComplete="given-name" required error={fieldErrors.givenName} />
            <Field label="Family name" name="familyName" autoComplete="family-name" required error={fieldErrors.familyName} />
          </div>
        ) : null}

        <Field label="Email address" name="email" type="email" inputMode="email" autoComplete={isSignup ? "email" : "username"} autoCapitalize="none" spellCheck={false} placeholder="you@example.com" required error={fieldErrors.email} />

        <div>
          <PasswordField
            label="Password"
            name="password"
            autoComplete={isSignup ? "new-password" : "current-password"}
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            error={fieldErrors.password}
          />
          {isSignup ? <PasswordMeter password={password} /> : null}
          {!isSignup ? (
            <p className="mt-2 text-right">
              <Link href="/forgot-password" className="text-sm font-medium text-teal-800 underline-offset-4 hover:underline">Forgot your password?</Link>
            </p>
          ) : null}
        </div>

        {isSignup ? (
          <>
            <PasswordField label="Confirm password" name="confirm" autoComplete="new-password" required error={fieldErrors.confirm} />
            <Checkbox name="terms" error={fieldErrors.terms}>
              I agree to Himalayan Care Hospital&apos;s{" "}
              <Link href="/terms" target="_blank" rel="noopener" className="font-medium text-teal-800 underline">Terms and Conditions</Link>{" "}
              and{" "}
              <Link href="/privacy" target="_blank" rel="noopener" className="font-medium text-teal-800 underline">Privacy Policy</Link>.
            </Checkbox>
          </>
        ) : null}

        <SubmitButton pending={pending} pendingLabel={isSignup ? "Creating account…" : "Signing in…"}>
          {isSignup ? "Create account" : "Sign in"}
        </SubmitButton>
      </form>

      <p className="mt-6 text-center text-sm text-slate-700">
        {isSignup ? (
          <>Already have an account? <Link href="/login" className="font-semibold text-teal-800 underline-offset-4 hover:underline">Sign in</Link></>
        ) : (
          <>New patient? <Link href="/signup" className="font-semibold text-teal-800 underline-offset-4 hover:underline">Create an account</Link></>
        )}
      </p>
      <p className="mt-2 text-center text-xs text-slate-600">
        {isSignup ? "Doctors, reception and admin accounts are created by invitation only." : "Staff: sign in with your hospital account. You may be asked for an authenticator code on new devices."}
      </p>
    </div>
  );
}
