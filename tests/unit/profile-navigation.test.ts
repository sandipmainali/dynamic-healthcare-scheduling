import { describe, expect, it } from "vitest";
import { dashboardHrefForRoles } from "@/src/lib/profile-navigation";

describe("profile dashboard navigation", () => {
  it("returns receptionists to their reception dashboard", () => {
    expect(dashboardHrefForRoles(["RECEPTIONIST"])).toBe("/reception");
  });

  it("prefers admin workspace for accounts that also have a reception role", () => {
    expect(dashboardHrefForRoles(["RECEPTIONIST", "ADMIN"])).toBe("/admin");
  });

  it("returns doctors to the doctor dashboard", () => {
    expect(dashboardHrefForRoles(["DOCTOR"])).toBe("/doctor");
  });

  it("uses the patient dashboard when no staff role is present", () => {
    expect(dashboardHrefForRoles(["PATIENT"])).toBe("/dashboard");
  });
});
