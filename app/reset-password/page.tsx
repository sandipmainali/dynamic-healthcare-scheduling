"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { FormEvent } from "react";
import { createBrowserSupabase } from "@/src/lib/supabase/browser";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (password.length < 8 || password !== confirmation) {
      setError("Use at least 8 characters and make both passwords match.");
      return;
    }
    const { error: updateError } = await createBrowserSupabase().auth.updateUser({ password });
    if (updateError) {
      setError("This recovery link is invalid or expired.");
      return;
    }
    router.push("/login?reset=success");
  }

  return (
    <main className="mx-auto max-w-md px-6 py-16">
      <h1 className="text-2xl font-semibold">Choose a new password</h1>
      <form onSubmit={submit} className="mt-6 space-y-4">
        <input type="password" minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="New password" className="w-full rounded-lg border px-3 py-2" />
        <input type="password" minLength={8} required value={confirmation} onChange={(event) => setConfirmation(event.target.value)} placeholder="Confirm password" className="w-full rounded-lg border px-3 py-2" />
        {error ? <p role="alert" className="text-sm text-rose-700">{error}</p> : null}
        <button className="w-full rounded-lg bg-teal-800 px-4 py-2 text-white">Update password</button>
      </form>
    </main>
  );
}
