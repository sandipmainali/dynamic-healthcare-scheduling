import { describe, expect, it } from "vitest";
import { isPatientProfileComplete } from "@/src/server/lib/patient-profile";

describe("isPatientProfileComplete", () => {
  const today = new Date("2030-01-01T00:00:00.000Z");
  const completeProfile = {
    givenName: "Asha",
    familyName: "Rai",
    dateOfBirth: new Date("1990-05-01T00:00:00.000Z"),
    phoneE164: "+9779800000000",
  };

  it("accepts the minimum booking profile", () => {
    expect(isPatientProfileComplete(completeProfile, today)).toBe(true);
  });

  it.each([
    { ...completeProfile, givenName: " " },
    { ...completeProfile, dateOfBirth: null },
    { ...completeProfile, dateOfBirth: new Date("2030-01-02T00:00:00.000Z") },
    { ...completeProfile, phoneE164: "9800000000" },
  ])("rejects an incomplete or invalid booking profile", (profile) => {
    expect(isPatientProfileComplete(profile, today)).toBe(false);
  });
});
