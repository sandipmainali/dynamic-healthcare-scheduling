import type { Metadata } from "next";
import { AuthShell } from "@/src/components/auth/auth-shell";
import { MfaFlow } from "@/src/components/auth/mfa-flow";
import { getLoginBranding } from "@/src/server/services/branding-service";

export const metadata: Metadata = { title: "Two-step verification | Himalayan Care Hospital" };
export const dynamic = "force-dynamic";

export default async function MfaPage() {
  const branding = await getLoginBranding();
  return (
    <AuthShell branding={branding}>
      <MfaFlow />
    </AuthShell>
  );
}
