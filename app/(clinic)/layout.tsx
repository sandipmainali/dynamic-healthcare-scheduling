import { tryUserContext } from "@/src/server/auth/require-user";
import { AppNav } from "@/src/components/app-nav";
import { redirect } from "next/navigation";

export default async function ClinicLayout({ children }: { children: React.ReactNode }) {
  const ctx = await tryUserContext();
  if (!ctx) redirect("/login");
  return (
    <div className="min-h-full">
      <AppNav email={ctx.user.email} displayName={ctx.user.displayName} roles={ctx.roleCodes} />
      <div className="mx-auto max-w-6xl px-6 py-8">{children}</div>
    </div>
  );
}
