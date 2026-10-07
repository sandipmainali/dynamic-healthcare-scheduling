import { getMfaState } from "@/src/server/auth/mfa";
import { clearTrustedDeviceCookie, issueTrustedDevice, revokeTrustedDevices } from "@/src/server/auth/trusted-device";
import { ApiAuthError } from "@/src/server/errors";
import { jsonError, jsonOk } from "@/src/server/http";

export const runtime = "nodejs";

/** Called right after a successful TOTP verification to remember this browser for 24 hours. */
export async function POST() {
  try {
    const state = await getMfaState();
    // Trust can only be minted from a session that itself just proved the second factor.
    if (!state.userId || !state.freshAal2) throw new ApiAuthError("Verify your authenticator code first", 403);
    await issueTrustedDevice(state.userId);
    return jsonOk({ trusted: true });
  } catch (error) {
    return jsonError(error);
  }
}

/** Forgets every trusted device of the signed-in user. */
export async function DELETE() {
  try {
    const state = await getMfaState();
    if (state.userId) await revokeTrustedDevices(state.userId);
    await clearTrustedDeviceCookie();
    return jsonOk({ trusted: false });
  } catch (error) {
    return jsonError(error);
  }
}
