import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/src/server/db";
import { ApiAuthError } from "@/src/server/errors";
import { hasFreshTotp } from "./mfa-policy";
import { isTrustedDevice } from "./trusted-device";

async function supabaseForRequest() {
  const cookieStore = await cookies();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("Supabase environment variables are not configured");
  return createServerClient(url, key, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (items) => items.forEach(({ name, value, options }) => cookieStore.set(name, value, options)),
    },
  });
}

export type MfaState = {
  authSubject: string;
  userId: string | null;
  /** The session itself proved the second factor within the last 24 hours. */
  freshAal2: boolean;
  /** This browser holds a valid 24h trusted-device token for the user. */
  trustedDevice: boolean;
};

export async function getMfaState(): Promise<MfaState> {
  const supabase = await supabaseForRequest();
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) throw new ApiAuthError("Authentication is required", 401);
  const { data, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  const freshAal2 = !error && data?.currentLevel === "aal2" && hasFreshTotp(data.currentAuthenticationMethods);
  const appUser = await prisma.user.findUnique({ where: { authSubject: user.id }, select: { id: true } });
  return {
    authSubject: user.id,
    userId: appUser?.id ?? null,
    freshAal2,
    trustedDevice: appUser ? await isTrustedDevice(appUser.id) : false,
  };
}

export function isMfaSatisfied(state: MfaState) {
  return state.freshAal2 || state.trustedDevice;
}

/**
 * Staff access gate. MFA is satisfied by a fresh aal2 session or by a trusted device that completed
 * MFA within 24h. Otherwise page renders are redirected to the MFA screen; API handlers surface this
 * as a 403 `MFA_REQUIRED` through `jsonError`.
 */
export async function requireStaffMfa() {
  if (!isMfaSatisfied(await getMfaState())) redirect("/security/mfa");
}
