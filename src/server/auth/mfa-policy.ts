import { createHash, randomBytes } from "node:crypto";

/** Staff must re-prove their second factor at least this often, on every device. */
export const MFA_WINDOW_MS = 24 * 60 * 60 * 1000;
export const MAX_TRUSTED_DEVICES_PER_USER = 10;

export function newDeviceToken() {
  return randomBytes(32).toString("base64url");
}

/** Only the hash is stored, so a database leak cannot be replayed as a cookie. */
export function hashDeviceToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

/**
 * True when the session's most recent TOTP verification is inside the MFA window. Supabase reports
 * the verification time (seconds) per method; if only bare method names are available we cannot
 * measure age and defer to the aal2 level itself.
 */
export function hasFreshTotp(methods: unknown, now = Date.now()) {
  if (!Array.isArray(methods)) return false;
  const stamps = methods
    .filter((entry): entry is { method: string; timestamp: number } => typeof entry === "object" && entry !== null && entry.method === "totp" && typeof entry.timestamp === "number")
    .map((entry) => entry.timestamp * 1000);
  if (stamps.length === 0) return methods.some((entry) => entry === "totp");
  return now - Math.max(...stamps) < MFA_WINDOW_MS;
}

export function trustExpiry(now = Date.now()) {
  return new Date(now + MFA_WINDOW_MS);
}
