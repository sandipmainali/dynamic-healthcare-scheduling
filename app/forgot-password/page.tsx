"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { createBrowserSupabase } from "@/src/lib/supabase/browser";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    const { error } = await createBrowserSupabase().auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
    });
    if (error) {
      setMessage("Unable to start password recovery. Check the configured redirect URL and try again.");
      setPending(false);
      return;
    }
    setMessage("If an account exists for that email, recovery instructions have been sent.");
    setPending(false);
  }

  return (
    <main className="mx-auto max-w-md px-6 py-16">
      <h1 className="text-2xl font-semibold">Reset your password</h1>
      <form onSubmit={submit} className="mt-6 space-y-4">
        <input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="Email address" className="w-full rounded-lg border px-3 py-2" />
        <button disabled={pending} className="w-full rounded-lg bg-teal-800 px-4 py-2 text-white disabled:opacity-60">{pending ? "Sending..." : "Send recovery email"}</button>
      </form>
      {message ? <p role="status" className="mt-4 text-sm text-slate-600">{message}</p> : null}
    </main>
  );
}
