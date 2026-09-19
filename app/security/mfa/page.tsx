"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createBrowserSupabase } from "@/src/lib/supabase/browser";

export default function MfaPage() {
  const router = useRouter();
  const [factorId, setFactorId] = useState<string | null>(null);
  const [challengeId, setChallengeId] = useState<string | null>(null);
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [message, setMessage] = useState("Set up an authenticator app to continue.");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    void createBrowserSupabase().auth.mfa.listFactors().then(({ data }) => {
      const verified = data?.totp.find((factor) => factor.status === "verified");
      if (verified) {
        setFactorId(verified.id);
        setMessage("Enter the code from your authenticator app to continue.");
      }
    });
  }, []);

  async function enroll() {
    setPending(true);
    const { data, error } = await createBrowserSupabase().auth.mfa.enroll({
      factorType: "totp",
      friendlyName: "Clinic authenticator",
    });
    if (error || !data) {
      setMessage(error?.message ?? "Unable to start MFA enrollment.");
    } else {
      setFactorId(data.id);
      setQrCode(data.totp.qr_code);
      setMessage("Scan the QR code with your authenticator app, then enter the six-digit code.");
    }
    setPending(false);
  }

  async function verify() {
    if (!factorId) return;
    setPending(true);
    const supabase = createBrowserSupabase();
    const challenge = await supabase.auth.mfa.challenge({ factorId });
    if (challenge.error || !challenge.data) {
      setMessage(challenge.error?.message ?? "Unable to challenge MFA factor.");
      setPending(false);
      return;
    }
    setChallengeId(challenge.data.id);
    const result = await supabase.auth.mfa.verify({ factorId, challengeId: challenge.data.id, code });
    if (result.error) {
      setMessage(result.error.message);
    } else {
      setMessage("MFA verified. Redirecting to your workspace...");
      const profileResponse = await fetch("/api/v1/me/profile");
      const profileBody = await profileResponse.json();
      const roles = profileBody.profile?.roles ?? [];
      router.push(profileResponse.ok && profileBody.profile?.user?.status === "INVITED"
        ? "/profile"
        : roles.includes("SUPERADMIN") || roles.includes("ADMIN")
          ? "/admin"
          : roles.includes("DOCTOR") ? "/doctor" : "/reception");
      router.refresh();
    }
    setPending(false);
  }

  return (
    <main className="mx-auto max-w-md px-6 py-16">
      <h1 className="text-2xl font-semibold">Set up staff MFA</h1>
      <p role="status" className="mt-3 text-sm text-slate-600">{message}</p>
      {!factorId ? (
        <button type="button" onClick={() => void enroll()} disabled={pending} className="mt-6 rounded-lg bg-teal-800 px-4 py-2 text-white disabled:opacity-60">
          {pending ? "Starting..." : "Start MFA setup"}
        </button>
      ) : (
        <div className="mt-6 space-y-4">
          {qrCode ? <img src={qrCode} alt="Authenticator setup QR code" className="mx-auto h-56 w-56" /> : null}
          <input value={code} onChange={(event) => setCode(event.target.value)} inputMode="numeric" pattern="[0-9]{6}" maxLength={6} placeholder="123456" className="w-full rounded-lg border px-3 py-2" />
          <button type="button" onClick={() => void verify()} disabled={pending || code.length !== 6} className="w-full rounded-lg bg-teal-800 px-4 py-2 text-white disabled:opacity-60">
            Verify MFA
          </button>
        </div>
      )}
    </main>
  );
}
