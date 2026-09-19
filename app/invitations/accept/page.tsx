"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createBrowserSupabase } from "@/src/lib/supabase/browser";

export default function AcceptInvitationPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [message, setMessage] = useState("Preparing your secure invitation…");
  const [pending, setPending] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function prepare() {
      const supabase = createBrowserSupabase();
      const code = new URLSearchParams(window.location.search).get("code");
      if (code) {
        const exchangeResult = await Promise.race([
          supabase.auth.exchangeCodeForSession(code),
          new Promise<{ error: Error }>((resolve) => window.setTimeout(() => resolve({ error: new Error("Invitation session setup timed out") }), 10000)),
        ]);
        const exchangeError = exchangeResult.error;
        if (exchangeError) {
          if (!cancelled) setMessage(`${exchangeError.message} Request a new invitation.`);
          setPending(false);
          return;
        }
        window.history.replaceState({}, document.title, window.location.pathname);
      }
      const hash = new URLSearchParams(window.location.hash.slice(1));
      const accessToken = hash.get("access_token");
      const refreshToken = hash.get("refresh_token");
      if (accessToken && refreshToken) {
        const { error } = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken,
        });
        if (error) {
          if (!cancelled) setMessage("This invitation link is invalid or has expired.");
          setPending(false);
          return;
        }
        window.history.replaceState({}, document.title, window.location.pathname);
      }
      const { data: { user } } = await supabase.auth.getUser();
      if (!cancelled) {
        setDisplayName(user?.user_metadata?.full_name ?? "");
        setMessage(user ? "Create your password to finish setting up your staff account." : "Open this link from the invitation email.");
        setPending(false);
      }
    }
    void prepare();
    return () => { cancelled = true; };
  }, []);

  async function accept(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    const supabase = createBrowserSupabase();
    const { error: passwordError } = await supabase.auth.updateUser({
      password,
      data: { full_name: displayName.trim() },
    });
    if (passwordError) {
      setMessage(passwordError.message);
      setPending(false);
      return;
    }
    const response = await fetch("/api/v1/invitations/accept", { method: "POST" });
    const body = await response.json();
    if (!response.ok) {
      setMessage(body.error ?? "Unable to accept invitation");
      setPending(false);
      return;
    }
    setMessage("Invitation accepted. Continue with MFA setup.");
    router.push("/security/mfa");
    router.refresh();
  }

  return (
    <main className="min-h-full bg-slate-50 px-6 py-16">
      <form onSubmit={accept} className="mx-auto max-w-md space-y-4 rounded-2xl bg-white p-8 shadow-sm">
        <h1 className="text-xl font-semibold">Staff invitation</h1>
        <p role="status" className="text-sm text-slate-600">{message}</p>
        {!pending && <><label className="block text-sm font-medium">Full name<input required minLength={2} value={displayName} onChange={(event) => setDisplayName(event.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2" /></label>
        <label className="block text-sm font-medium">Password<input required minLength={12} type="password" value={password} onChange={(event) => setPassword(event.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2" /><span className="mt-1 block text-xs text-slate-500">Use at least 12 characters.</span></label>
        <button disabled={!password || pending} className="w-full rounded-lg bg-teal-800 px-4 py-2 text-white disabled:opacity-60">{pending ? "Preparing..." : "Set password and continue"}</button></>}
      </form>
    </main>
  );
}
