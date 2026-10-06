"use client";

import { useEffect, useState } from "react";
import { Alert, PageHeader, Pill, ui } from "@/src/components/ui";

type Invitation = { id: string; email: string; role: string; status: string; expiresAt: string; lastSentAt: string | null };

const tone = { PENDING: "amber", ACCEPTED: "green", REVOKED: "red", EXPIRED: "slate" } as const;

export default function AdminInvitationsPage() {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("RECEPTIONIST");
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    void fetch("/api/v1/admin/invitations").then(async (response) => {
      const body = await response.json();
      if (active && response.ok) setInvitations(body.invitations);
    });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const response = await fetch("/api/v1/admin/invitations", {
      method: "POST",
      headers: { "content-type": "application/json", "Idempotency-Key": crypto.randomUUID() },
      body: JSON.stringify({ email, role }),
    });
    const body = await response.json();
    if (response.ok) {
      setFeedback({ kind: "success", text: "Invitation sent." });
      setEmail("");
      setReloadKey((key) => key + 1);
    } else {
      setFeedback({ kind: "error", text: body.error ?? "Unable to send invitation" });
    }
  }

  async function changeInvitation(id: string, method: "POST" | "DELETE") {
    const response = await fetch(`/api/v1/admin/invitations/${id}`, { method });
    const body = await response.json();
    if (response.ok) {
      setFeedback({ kind: "success", text: method === "POST" ? "Invitation resent." : "Invitation revoked." });
      setReloadKey((key) => key + 1);
    } else {
      setFeedback({ kind: "error", text: body.error ?? "Unable to update invitation" });
    }
  }

  return (
    <>
      <PageHeader eyebrow="Administration" title="Staff invitations" description="The recipient creates a password from the email link, enrols MFA, completes their profile and stays pending until reviewed." />
      <div aria-live="polite">{feedback ? <Alert kind={feedback.kind}>{feedback.text}</Alert> : null}</div>
      <div className="grid gap-6 xl:grid-cols-3">
        <form onSubmit={submit} className={`${ui.card} space-y-4 p-5 xl:self-start`}>
          <h2 className="text-lg font-semibold text-slate-900">Invite staff</h2>
          <div>
            <label htmlFor="invite-email" className={ui.label}>Email address</label>
            <input id="invite-email" type="email" required autoComplete="off" value={email} onChange={(event) => setEmail(event.target.value)} className={`${ui.input} mt-1`} />
          </div>
          <div>
            <label htmlFor="invite-role" className={ui.label}>Role</label>
            <select id="invite-role" value={role} onChange={(event) => setRole(event.target.value)} className={`${ui.input} mt-1`}>
              <option value="RECEPTIONIST">Receptionist</option>
              <option value="ADMIN">Admin</option>
              <option value="DOCTOR">Doctor</option>
            </select>
          </div>
          <button type="submit" className={`${ui.primary} w-full`}>Send invitation</button>
        </form>

        <section aria-labelledby="history-heading" className="space-y-3 xl:col-span-2">
          <h2 id="history-heading" className="text-lg font-semibold text-slate-900">Invitation history</h2>
          {invitations.length === 0 ? <p className={`${ui.card} p-5 text-sm text-slate-600`}>No invitations sent yet.</p> : null}
          <ul className="space-y-3">
            {invitations.map((invitation) => (
              <li key={invitation.id} className={`${ui.card} flex flex-wrap items-center justify-between gap-3 p-4`}>
                <div className="min-w-0">
                  <p className="break-all text-sm font-medium text-slate-900">{invitation.email}</p>
                  <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-600">
                    {invitation.role.charAt(0) + invitation.role.slice(1).toLowerCase()}
                    <Pill tone={tone[invitation.status as keyof typeof tone] ?? "slate"}>{invitation.status.charAt(0) + invitation.status.slice(1).toLowerCase()}</Pill>
                    <span>Expires {new Date(invitation.expiresAt).toLocaleDateString()}</span>
                  </p>
                </div>
                {invitation.status === "PENDING" ? (
                  <div className="flex gap-2">
                    <button type="button" onClick={() => void changeInvitation(invitation.id, "POST")} className={ui.secondary} aria-label={`Resend invitation to ${invitation.email}`}>Resend</button>
                    <button type="button" onClick={() => void changeInvitation(invitation.id, "DELETE")} className={ui.danger} aria-label={`Revoke invitation to ${invitation.email}`}>Revoke</button>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
