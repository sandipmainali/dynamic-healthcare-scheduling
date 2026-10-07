"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createBrowserSupabase } from "@/src/lib/supabase/browser";
import { Checkbox, FormAlert, SubmitButton } from "@/src/components/auth/fields";

async function destinationAfterMfa() {
  const response = await fetch("/api/v1/me/profile", { credentials: "include" });
  const body = (await response.json().catch(() => null)) as { profile?: { roles?: string[]; user?: { status?: string } } } | null;
  const roles = body?.profile?.roles ?? [];
  if (response.ok && body?.profile?.user?.status === "INVITED") return "/profile";
  if (roles.includes("SUPERADMIN") || roles.includes("ADMIN")) return "/admin";
  return roles.includes("DOCTOR") ? "/doctor" : "/reception";
}

export function MfaFlow() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [factorId, setFactorId] = useState<string | null>(null);
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [trust, setTrust] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const codeInput = useRef<HTMLInputElement>(null);
  const enrolling = Boolean(qrCode);

  useEffect(() => {
    let cancelled = false;
    async function init() {
      const supabase = createBrowserSupabase();
      const status = await fetch("/api/v1/auth/mfa-status", { credentials: "include" }).then((r) => r.json()).catch(() => null) as { satisfied?: boolean } | null;
      if (status?.satisfied) {
        router.replace(await destinationAfterMfa());
        return;
      }
      const { data } = await supabase.auth.mfa.listFactors();
      const verified = data?.totp.find((factor) => factor.status === "verified");
      if (!cancelled) {
        if (verified) setFactorId(verified.id);
        setLoading(false);
      }
    }
    void init();
    return () => { cancelled = true; };
  }, [router]);

  useEffect(() => {
    if (factorId) codeInput.current?.focus();
  }, [factorId]);

  async function enroll() {
    setPending(true);
    setError(null);
    const supabase = createBrowserSupabase();
    // Drop abandoned, never-verified enrolments so they cannot pile up or collide.
    const existing = await supabase.auth.mfa.listFactors();
    await Promise.all((existing.data?.all ?? []).filter((factor) => factor.status === "unverified").map((factor) => supabase.auth.mfa.unenroll({ factorId: factor.id })));
    const { data, error: enrollError } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: "Hospital authenticator" });
    if (enrollError || !data) {
      setError(enrollError?.message ?? "Unable to start authenticator setup.");
    } else {
      setFactorId(data.id);
      setQrCode(data.totp.qr_code);
      setSecret(data.totp.secret);
    }
    setPending(false);
  }

  async function verify(event: FormEvent) {
    event.preventDefault();
    if (!factorId || code.length !== 6) return;
    setPending(true);
    setError(null);
    const supabase = createBrowserSupabase();
    const challenge = await supabase.auth.mfa.challenge({ factorId });
    if (challenge.error || !challenge.data) {
      setError(challenge.error?.message ?? "Unable to start verification. Please try again.");
      setPending(false);
      return;
    }
    const result = await supabase.auth.mfa.verify({ factorId, challengeId: challenge.data.id, code });
    if (result.error) {
      setError("That code is incorrect or has expired. Enter the current 6-digit code from your authenticator app.");
      setCode("");
      setPending(false);
      codeInput.current?.focus();
      return;
    }
    if (trust) {
      // Best effort: failing to remember the device must never block a successful sign-in.
      await fetch("/api/v1/auth/trusted-device", { method: "POST", credentials: "include" }).catch(() => undefined);
    }
    router.push(await destinationAfterMfa());
    router.refresh();
  }

  if (loading) return <div role="status" className="h-72 animate-pulse rounded-2xl bg-slate-100"><span className="sr-only">Loading</span></div>;

  return (
    <div>
      <h1 className="text-3xl font-semibold tracking-tight text-slate-900">{enrolling || !factorId ? "Set up two-step verification" : "Two-step verification"}</h1>
      <p className="mt-2 text-base text-slate-600">
        {!factorId
          ? "Hospital staff accounts require an authenticator app (such as Google Authenticator or Microsoft Authenticator) to protect patient data."
          : enrolling
            ? "Scan the QR code with your authenticator app, then enter the 6-digit code it shows."
            : "Enter the 6-digit code from your authenticator app to continue."}
      </p>

      <div className="mt-8 space-y-5">
        {error ? <FormAlert>{error}</FormAlert> : null}
        {!factorId ? (
          <button type="button" onClick={() => void enroll()} disabled={pending} className="inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-teal-800 px-5 py-3 text-base font-semibold text-white hover:bg-teal-900 disabled:opacity-70">
            {pending ? "Starting…" : "Start setup"}
          </button>
        ) : (
          <form onSubmit={(event) => void verify(event)} className="space-y-5">
            {qrCode ? (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-center">
                {/* eslint-disable-next-line @next/next/no-img-element -- Supabase returns a data: URI */}
                <img src={qrCode} alt="Authenticator setup QR code" className="mx-auto h-48 w-48" />
                {secret ? <p className="mt-3 text-xs text-slate-600">Can&apos;t scan? Enter this key manually:<br /><code className="mt-1 inline-block break-all rounded bg-white px-2 py-1 font-mono text-sm text-slate-900">{secret}</code></p> : null}
              </div>
            ) : null}
            <div>
              <label htmlFor="mfa-code" className="mb-1.5 block text-sm font-medium text-slate-800">Authentication code</label>
              <input
                id="mfa-code"
                ref={codeInput}
                value={code}
                onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                maxLength={6}
                placeholder="123456"
                className="block min-h-14 w-full rounded-xl border border-slate-300 bg-white px-4 text-center font-mono text-2xl tracking-[0.5em] text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-4 focus:ring-teal-700/20"
              />
            </div>
            <Checkbox checked={trust} onChange={(event) => setTrust(event.target.checked)}>
              Don&apos;t ask again on this device for 24 hours. <span className="text-slate-600">Only use on a personal or hospital-managed device.</span>
            </Checkbox>
            <SubmitButton pending={pending} pendingLabel="Verifying…">Verify and continue</SubmitButton>
          </form>
        )}
      </div>

      <p className="mt-8 text-center text-sm">
        <button
          type="button"
          onClick={() => void createBrowserSupabase().auth.signOut().then(() => router.replace("/login"))}
          className="font-medium text-teal-800 underline-offset-4 hover:underline"
        >
          Sign out and use a different account
        </button>
      </p>
    </div>
  );
}
