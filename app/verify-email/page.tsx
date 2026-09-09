"use client";

import { useSearchParams } from "next/navigation";
import { useState, Suspense } from "react";
import { createBrowserSupabase } from "@/src/lib/supabase/browser";

function VerifyEmailContent() {
  const search = useSearchParams();
  const email = search.get("email") ?? "";
  const [message, setMessage] = useState("Check your inbox for the verification link.");
  const [pending, setPending] = useState(false);

  async function resend() {
    setPending(true);
    const { error } = await createBrowserSupabase().auth.resend({ type: "signup", email });
    setMessage(error ? "Unable to resend the email. Please try again later." : "Verification email sent.");
    setPending(false);
  }

  return (
    <main className="mx-auto max-w-md px-6 py-16">
      <h1 className="text-2xl font-semibold">Verify your email</h1>
      <p className="mt-3 text-slate-600">{message}</p>
      {email ? <p className="mt-2 font-medium">{email}</p> : null}
      <button type="button" onClick={() => void resend()} disabled={!email || pending} className="mt-6 rounded-lg bg-teal-800 px-4 py-2 text-white disabled:opacity-60">
        {pending ? "Sending..." : "Resend verification email"}
      </button>
    </main>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<main className="mx-auto max-w-md px-6 py-16">Loading...</main>}>
      <VerifyEmailContent />
    </Suspense>
  );
}
