import { getMfaState, isMfaSatisfied } from "@/src/server/auth/mfa";
import { jsonError, jsonOk } from "@/src/server/http";

export const runtime = "nodejs";

/** Tells the sign-in screen whether this session + device already satisfies staff MFA. */
export async function GET() {
  try {
    const state = await getMfaState();
    return jsonOk({ satisfied: isMfaSatisfied(state), trustedDevice: state.trustedDevice });
  } catch (error) {
    return jsonError(error);
  }
}
