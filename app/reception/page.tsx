import Link from "next/link";
import { requireRole } from "@/src/server/auth/require-user";

export default async function ReceptionPage() {
  const ctx = await requireRole(["RECEPTIONIST", "ADMIN", "SUPERADMIN"]);
  return (
    <main className="space-y-6">
      <div>
        <p className="text-sm font-medium text-teal-800">Reception workspace</p>
        <h1 className="mt-2 text-2xl font-semibold">Clinic operations</h1>
        <p className="mt-2 text-slate-600">Signed in as {ctx.user.displayName ?? ctx.user.email}.</p>
      </div>
      <Link href="/workspace" className="text-sm text-teal-800">Back to workspace</Link>
    </main>
  );
}
