"use client";
import { useEffect, useState } from "react";

export default function AdminInvitationsPage() {
  const [email, setEmail] = useState(""); const [role, setRole] = useState("RECEPTIONIST"); const [message, setMessage] = useState("");
  const [invitations, setInvitations] = useState<Array<{ id: string; email: string; role: string; status: string; expiresAt: string; lastSentAt: string | null }>>([]);
  async function load() {
    const response = await fetch("/api/v1/admin/invitations");
    const body = await response.json();
    if (response.ok) setInvitations(body.invitations);
  }
  useEffect(() => {
    let active = true;
    void fetch("/api/v1/admin/invitations").then(async (response) => {
      const body = await response.json();
      if (active && response.ok) setInvitations(body.invitations);
    });
    return () => { active = false; };
  }, []);
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const response = await fetch("/api/v1/admin/invitations", { method: "POST", headers: { "content-type": "application/json", "Idempotency-Key": crypto.randomUUID() }, body: JSON.stringify({ email, role }) });
    const body = await response.json(); setMessage(response.ok ? "Invitation sent." : body.error ?? "Unable to send invitation"); if (response.ok) { setEmail(""); await load(); }
  }
  async function changeInvitation(id: string, method: "POST" | "DELETE") {
    const response = await fetch(`/api/v1/admin/invitations/${id}`, { method });
    const body = await response.json();
    setMessage(response.ok ? (method === "POST" ? "Invitation resent." : "Invitation revoked.") : body.error ?? "Unable to update invitation");
    if (response.ok) await load();
  }
  return <main className="min-h-full bg-slate-50 px-6 py-12"><div className="mx-auto max-w-5xl space-y-6"><form onSubmit={submit} className="max-w-md space-y-4 rounded-2xl bg-white p-8 shadow-sm"><h1 className="text-xl font-semibold">Invite staff</h1><p className="text-sm text-slate-600">The recipient creates a password from the email link, enrolls MFA, completes their profile, and remains pending activation until reviewed.</p><input className="w-full rounded-lg border p-2" type="email" required placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} /><select className="w-full rounded-lg border p-2" value={role} onChange={(e) => setRole(e.target.value)}><option>RECEPTIONIST</option><option>ADMIN</option><option>DOCTOR</option></select><button className="w-full rounded-lg bg-teal-800 p-2 text-white">Send invitation</button>{message && <p role="status">{message}</p>}</form><section className="overflow-x-auto rounded-2xl bg-white p-6 shadow-sm"><h2 className="text-lg font-semibold">Invitation history</h2><table className="mt-4 w-full text-left text-sm"><thead><tr className="border-b"><th className="p-2">Email</th><th className="p-2">Role</th><th className="p-2">Status</th><th className="p-2">Expires</th><th className="p-2">Actions</th></tr></thead><tbody>{invitations.map((invitation) => <tr key={invitation.id} className="border-b"><td className="p-2">{invitation.email}</td><td className="p-2">{invitation.role}</td><td className="p-2">{invitation.status}</td><td className="p-2">{new Date(invitation.expiresAt).toLocaleDateString()}</td><td className="space-x-2 p-2">{invitation.status === "PENDING" && <><button type="button" onClick={() => void changeInvitation(invitation.id, "POST")} className="text-teal-800 underline">Resend</button><button type="button" onClick={() => void changeInvitation(invitation.id, "DELETE")} className="text-red-700 underline">Revoke</button></>}</td></tr>)}</tbody></table></section></div></main>;
}
