import type { Metadata } from "next";
import { AuthShell } from "@/src/components/auth/auth-shell";
import { ForgotPasswordForm } from "@/src/components/auth/forgot-password-form";
import { getLoginBranding } from "@/src/server/services/branding-service";

export const metadata: Metadata = { title: "Reset password | Himalayan Care Hospital" };
export const dynamic = "force-dynamic";

export default async function ForgotPasswordPage() {
  const branding = await getLoginBranding();
  return (
    <AuthShell branding={branding}>
      <ForgotPasswordForm />
    </AuthShell>
  );
}
