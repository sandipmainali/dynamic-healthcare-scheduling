import { cookies, headers } from "next/headers";
import { prisma } from "@/src/server/db";
import { hashDeviceToken, MAX_TRUSTED_DEVICES_PER_USER, MFA_WINDOW_MS, newDeviceToken, trustExpiry } from "./mfa-policy";

const isProd = process.env.NODE_ENV === "production";
/** The __Host- prefix pins the cookie to this origin, root path, Secure and without a Domain. */
export const TRUSTED_DEVICE_COOKIE = isProd ? "__Host-hc_device" : "hc_device";

/** Issues a 24h trusted-device cookie. Callers must already have verified MFA for `userId`. */
export async function issueTrustedDevice(userId: string) {
  const token = newDeviceToken();
  const userAgent = (await headers()).get("user-agent")?.slice(0, 300) ?? null;
  const now = new Date();

  await prisma.trustedDevice.deleteMany({ where: { userId, OR: [{ expiresAt: { lt: now } }, { revokedAt: { not: null } }] } });
  const active = await prisma.trustedDevice.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, select: { id: true } });
  const surplus = active.slice(MAX_TRUSTED_DEVICES_PER_USER - 1).map((row) => row.id);
  if (surplus.length) await prisma.trustedDevice.deleteMany({ where: { id: { in: surplus } } });

  await prisma.trustedDevice.create({ data: { userId, tokenHash: hashDeviceToken(token), userAgent, expiresAt: trustExpiry(now.getTime()) } });

  (await cookies()).set(TRUSTED_DEVICE_COOKIE, token, {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax",
    path: "/",
    maxAge: MFA_WINDOW_MS / 1000,
  });
}

/** True when this browser holds an unexpired, unrevoked device token that belongs to `userId`. */
export async function isTrustedDevice(userId: string) {
  const token = (await cookies()).get(TRUSTED_DEVICE_COOKIE)?.value;
  if (!token) return false;
  try {
    const device = await prisma.trustedDevice.findUnique({ where: { tokenHash: hashDeviceToken(token) } });
    return Boolean(device && device.userId === userId && !device.revokedAt && device.expiresAt > new Date());
  } catch (error) {
    // Fail closed: without a readable device record the user simply completes MFA.
    console.error("trusted-device.lookup_failed", error);
    return false;
  }
}

/** Revokes every trusted device for a user (password reset, offboarding, "sign out everywhere"). */
export async function revokeTrustedDevices(userId: string) {
  await prisma.trustedDevice.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
}

export async function clearTrustedDeviceCookie() {
  try {
    (await cookies()).delete(TRUSTED_DEVICE_COOKIE);
  } catch {
    // Cookies are read-only while rendering a page; the server-side revoke already invalidates it.
  }
}
