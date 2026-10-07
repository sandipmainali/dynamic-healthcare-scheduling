import { requireRole } from "@/src/server/auth/require-user";
import { PageHeader } from "@/src/components/ui";
import { BrandingManager } from "@/src/components/admin/branding-manager";
import { getLoginBranding } from "@/src/server/services/branding-service";

export default async function AdminBrandingPage() {
  await requireRole(["ADMIN", "SUPERADMIN"]);
  const branding = await getLoginBranding();
  return (
    <>
      <PageHeader
        eyebrow="Administration"
        title="Sign-in page"
        description="Choose the photograph and message patients and staff see on the sign-in and registration screens."
      />
      <BrandingManager initial={branding} />
    </>
  );
}
