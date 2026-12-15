import { describe, expect, it } from "vitest";
import { createContentSecurityPolicy } from "@/src/lib/content-security-policy";

describe("createContentSecurityPolicy", () => {
  it("allows the configured Supabase, Stripe and eSewa integrations with a per-response nonce", () => {
    const policy = createContentSecurityPolicy("test-nonce", "https://clinic.supabase.co");

    expect(policy).toContain("script-src 'self' 'nonce-test-nonce' 'strict-dynamic'");
    expect(policy).toContain("https://clinic.supabase.co");
    expect(policy).toContain("https://js.stripe.com");
    expect(policy).toContain("https://hooks.stripe.com");
    expect(policy).toContain("https://rc-epay.esewa.com.np");
    expect(policy).toContain("frame-ancestors 'none'");
    expect(policy).not.toContain("'unsafe-eval'");
  });

  it("allows unsafe-eval only in development and omits insecure-upgrades there", () => {
    const policy = createContentSecurityPolicy("dev-nonce", undefined, true);

    expect(policy).toContain("'unsafe-eval'");
    expect(policy).not.toContain("upgrade-insecure-requests");
    expect(policy).not.toContain("undefined");
  });
});
