import { describe, expect, it } from "vitest";
import { hasFreshTotp, hashDeviceToken, MFA_WINDOW_MS, newDeviceToken, trustExpiry } from "@/src/server/auth/mfa-policy";
import { detectImageType } from "@/src/server/lib/image-type";
import { safeAuthRedirect } from "@/src/server/auth/redirect";

const NOW = Date.UTC(2026, 9, 7, 12, 0, 0);
const secs = (ms: number) => Math.floor(ms / 1000);

describe("hasFreshTotp", () => {
  it("accepts a TOTP verification inside 24h", () => {
    expect(hasFreshTotp([{ method: "password", timestamp: secs(NOW) }, { method: "totp", timestamp: secs(NOW - 3600_000) }], NOW)).toBe(true);
  });
  it("rejects a TOTP verification older than 24h", () => {
    expect(hasFreshTotp([{ method: "totp", timestamp: secs(NOW - MFA_WINDOW_MS - 1000) }], NOW)).toBe(false);
  });
  it("uses the most recent verification", () => {
    expect(hasFreshTotp([{ method: "totp", timestamp: secs(NOW - 48 * 3600_000) }, { method: "totp", timestamp: secs(NOW - 60_000) }], NOW)).toBe(true);
  });
  it("rejects sessions without TOTP", () => {
    expect(hasFreshTotp([{ method: "password", timestamp: secs(NOW) }], NOW)).toBe(false);
    expect(hasFreshTotp(undefined, NOW)).toBe(false);
  });
  it("defers to aal2 when only bare method names are available", () => {
    expect(hasFreshTotp(["password", "totp"], NOW)).toBe(true);
  });
});

describe("trusted device tokens", () => {
  it("generates unique high-entropy tokens and stores only a stable hash", () => {
    const a = newDeviceToken();
    expect(a).not.toBe(newDeviceToken());
    expect(a.length).toBeGreaterThanOrEqual(43);
    expect(hashDeviceToken(a)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashDeviceToken(a)).toBe(hashDeviceToken(a));
    expect(hashDeviceToken(a)).not.toContain(a);
  });
  it("expires exactly 24h after issue", () => {
    expect(trustExpiry(NOW).getTime() - NOW).toBe(24 * 3600_000);
  });
});

describe("detectImageType", () => {
  it("recognises JPEG, PNG and WebP by signature, not by name", () => {
    expect(detectImageType(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0]))?.mimeType).toBe("image/jpeg");
    expect(detectImageType(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))?.mimeType).toBe("image/png");
    expect(detectImageType(Uint8Array.from([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]))?.mimeType).toBe("image/webp");
  });
  it("rejects SVG, HTML and other content", () => {
    expect(detectImageType(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeNull();
    expect(detectImageType(new TextEncoder().encode("<html>"))).toBeNull();
  });
});

describe("safeAuthRedirect", () => {
  it("rejects backslash tricks", () => {
    expect(safeAuthRedirect("/\\evil.example")).toBe("/dashboard");
  });
});
