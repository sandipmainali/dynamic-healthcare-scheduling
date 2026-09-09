import { describe, expect, it } from "vitest";
import { safeAuthRedirect } from "@/src/server/auth/redirect";

describe("safeAuthRedirect", () => {
  it("allows internal paths", () => {
    expect(safeAuthRedirect("/appointments/123")).toBe("/appointments/123");
  });

  it("rejects external and protocol-relative URLs", () => {
    expect(safeAuthRedirect("https://evil.example")).toBe("/appointments");
    expect(safeAuthRedirect("//evil.example")).toBe("/appointments");
  });
});