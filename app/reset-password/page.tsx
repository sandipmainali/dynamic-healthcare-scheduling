"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { createBrowserSupabase } from "@/src/lib/supabase/browser";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [requiresMfa, setRequiresMfa] = useState(false);
  const [factorId, setFactorId] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState("");
  const [mfaVerified, setMfaVerified] = useState(false);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function establishRecoverySession() {
      const supabase = createBrowserSupabase();
      const callbackError = new URLSearchParams(window.location.search).get("error");
      if (callbackError) {
        if (!cancelled) setError("The recovery link could not be completed. Request a new link and open it in the same browser where you requested it.");
        setReady(false);
        return;
      }
      const hashParams = new URLSearchParams(window.location.hash.slice(1));
      const hashError = hashParams.get("error_code") ?? hashParams.get("error");
      if (hashError) {
        if (!cancelled) {
          setError(hashParams.get("error_description")?.replace(/\+/g, " ") ?? "This recovery link is invalid or expired. Request a new link.");
          setReady(false);
        }
        return;
      }
      const params = new URLSearchParams(window.location.hash.slice(1));
      const accessToken = params.get("access_token");
      const refreshToken = params.get("refresh_token");
      if (accessToken && refreshToken) {
        const { error: sessionError } = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken,
        });
        if (sessionError) {
          if (!cancelled) setError("This recovery link is invalid or has expired. Request a new link.");
          setReady(false);
          return;
        }
        window.history.replaceState({}, document.title, window.location.pathname);
      }
      const { data: { session } } = await supabase.auth.getSession();
      if (!cancelled) {
        setReady(Boolean(session));
        if (!session) setError("Open the password reset link from your email, or request a new link.");
        if (session) {
          const factors = await supabase.auth.mfa.listFactors();
          const verifiedFactor = factors.data?.totp.find((factor) => factor.status === "verified");
          const assurance = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
          if (verifiedFactor && assurance.data?.currentLevel !== "aal2") {
            setFactorId(verifiedFactor.id);
            setRequiresMfa(true);
          }
        }
      }
    }
    void establishRecoverySession();
    return () => { cancelled = true; };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (password.length < 12 || password !== confirmation) {
      setError("Use at least 12 characters and make both passwords match.");
      return;
    }
    setPending(true);
    const { error: updateError } = await createBrowserSupabase().auth.updateUser({ password });
    if (updateError) {
      setError(`${updateError.message} Request a new reset link if the session has expired.`);
      setPending(false);
      return;
    }
    // A password change invalidates "remember this device" everywhere.
    await fetch("/api/v1/auth/trusted-device", { method: "DELETE", credentials: "include" }).catch(() => undefined);
    router.push("/login?reset=success");
  }

  async function verifyMfa() {
    if (!factorId || mfaCode.length !== 6) return;
    setPending(true);
    const supabase = createBrowserSupabase();
    const challenge = await supabase.auth.mfa.challenge({ factorId });
    if (challenge.error || !challenge.data) {
      setError(challenge.error?.message ?? "Unable to start MFA verification.");
      setPending(false);
      return;
    }
    const result = await supabase.auth.mfa.verify({ factorId, challengeId: challenge.data.id, code: mfaCode });
    if (result.error) {
      setError(result.error.message);
    } else {
      setRequiresMfa(false);
      setMfaVerified(true);
      setError(null);
    }
    setPending(false);
  }

  return (
    <main className="mx-auto max-w-md px-6 py-16">
      <h1 className="text-2xl font-semibold">Choose a new password</h1>
      <form onSubmit={submit} className="mt-6 space-y-4">
        <p role="status" className="text-sm text-slate-600">{!ready ? "Validating your recovery link..." : requiresMfa ? "Verify your authenticator code before changing your password." : "Choose a new password for your account."}</p>
        {requiresMfa ? <div className="space-y-3"><label className="block text-sm font-medium">Authenticator code<input required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={mfaCode} onChange={(event) => setMfaCode(event.target.value.replace(/\D/g, ""))} className="mt-1 w-full rounded-lg border px-3 py-2" /></label><button type="button" onClick={() => void verifyMfa()} disabled={pending || mfaCode.length !== 6} className="w-full rounded-lg border border-teal-800 px-4 py-2 text-teal-800 disabled:opacity-60">Verify MFA</button></div> : null}
        <input type="password" minLength={12} required disabled={!ready || requiresMfa || (!mfaVerified && factorId !== null)} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="New password" className="w-full rounded-lg border px-3 py-2" />
        <input type="password" minLength={12} required disabled={!ready || requiresMfa || (!mfaVerified && factorId !== null)} value={confirmation} onChange={(event) => setConfirmation(event.target.value)} placeholder="Confirm password" className="w-full rounded-lg border px-3 py-2" />
        {error ? <p role="alert" className="text-sm text-rose-700">{error}</p> : null}
        <button disabled={!ready || requiresMfa || pending || (!mfaVerified && factorId !== null)} className="w-full rounded-lg bg-teal-800 px-4 py-2 text-white disabled:opacity-60">Update password</button>
      </form>
    </main>
  );
}
