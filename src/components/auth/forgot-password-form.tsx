"use client";

import Link from "next/link";
import { useState } from "react";
import type { FormEvent } from "react";
import { createBrowserSupabase } from "@/src/lib/supabase/browser";
import { Field, FormAlert, SubmitButton } from "@/src/components/auth/fields";

export function ForgotPasswordForm() {
  const [message, setMessage] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get("email") ?? "").trim();
    setPending(true);
    const { error } = await createBrowserSupabase().auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
    });
    setMessage(error
      ? { kind: "error", text: "Unable to start password recovery right now. Please try again shortly." }
      : { kind: "success", text: "If an account exists for that email, recovery instructions have been sent." });
    setPending(false);
  }

  return (
    <div>
      <h1 className="text-3xl font-semibold tracking-tight text-slate-900">Reset your password</h1>
      <p className="mt-2 text-base text-slate-600">Enter your account email and we&apos;ll send you a secure link to choose a new password.</p>
      <form onSubmit={(event) => void submit(event)} className="mt-8 space-y-5">
        {message ? <FormAlert kind={message.kind}>{message.text}</FormAlert> : null}
        <Field label="Email address" name="email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} placeholder="you@example.com" required />
        <SubmitButton pending={pending} pendingLabel="Sending…">Send recovery email</SubmitButton>
      </form>
      <p className="mt-6 text-center text-sm">
        <Link href="/login" className="font-semibold text-teal-800 underline-offset-4 hover:underline">Back to sign in</Link>
      </p>
    </div>
  );
}
