import { describe, expect, it } from "vitest";
import { isMfaRequiredResponse } from "@/src/lib/auth/mfa-routing";

describe("isMfaRequiredResponse", () => {
  it("recognizes the explicit MFA gate response", () => {
    expect(isMfaRequiredResponse(false, "MFA_REQUIRED")).toBe(true);
  });

  it("does not redirect successful or unrelated error responses to MFA", () => {
    expect(isMfaRequiredResponse(true, "MFA_REQUIRED")).toBe(false);
    expect(isMfaRequiredResponse(false, "INTERNAL")).toBe(false);
    expect(isMfaRequiredResponse(false)).toBe(false);
  });
});
