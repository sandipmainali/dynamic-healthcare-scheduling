import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthForm } from "@/src/components/auth-form";
import { AuthShell } from "@/src/components/auth/auth-shell";
import { getLoginBranding } from "@/src/server/services/branding-service";

export const metadata: Metadata = { title: "Create account | Himalayan Care Hospital" };
export const dynamic = "force-dynamic";

export default async function SignupPage() {
  const branding = await getLoginBranding();
  return (
    <AuthShell branding={branding}>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-slate-100" />}>
        <AuthForm mode="signup" />
      </Suspense>
    </AuthShell>
  );
}
