import { describe, expect, it } from "vitest";
import { createAppointmentSchema, patientProfileSchema } from "@/src/server/validation/appointment";

describe("createAppointmentSchema", () => {
  const base = {
    doctorId: "11111111-1111-4111-8111-111111111111",
    departmentId: "22222222-2222-4222-8222-222222222222",
    startsAt: "2030-01-14T05:40:00.000Z",
    visitType: "NEW" as const,
  };

  it("accepts an optional reason and symptoms", () => {
    const result = createAppointmentSchema.safeParse({ ...base, reason: "Follow-up", symptoms: "Mild headache for 2 days" });
    expect(result.success).toBe(true);
  });

  it("rejects symptoms longer than 2000 characters", () => {
    const result = createAppointmentSchema.safeParse({ ...base, symptoms: "x".repeat(2001) });
    expect(result.success).toBe(false);
  });

  it("works without symptoms or reason at all", () => {
    expect(createAppointmentSchema.safeParse(base).success).toBe(true);
  });
});

describe("patientProfileSchema", () => {
  it("accepts a fully populated profile", () => {
    const result = patientProfileSchema.safeParse({
      givenName: "Asha",
      familyName: "Rai",
      phoneE164: "+9779800000000",
      dateOfBirth: "1990-05-01",
      gender: "FEMALE",
      bloodGroup: "O+",
      addressLine1: "123 Ring Road",
      city: "Kathmandu",
      country: "Nepal",
      emergencyContactName: "Bikash Rai",
      emergencyContactPhone: "+9779811111111",
      emergencyContactRelation: "Spouse",
      allergies: "Penicillin",
      chronicConditions: "Type 2 diabetes",
      currentMedications: "Metformin 500mg",
      insuranceProvider: "Nepal Life",
      insurancePolicyNo: "NL-12345",
    });
    expect(result.success).toBe(true);
  });

  it("accepts an empty object (all fields optional)", () => {
    expect(patientProfileSchema.safeParse({}).success).toBe(true);
  });

  it("rejects an allergies field longer than 2000 characters", () => {
    expect(patientProfileSchema.safeParse({ allergies: "x".repeat(2001) }).success).toBe(false);
  });

  it("requires country code and exactly ten national digits for phone fields", () => {
    expect(patientProfileSchema.safeParse({ phoneE164: "+977-9861-122333" }).success).toBe(true);
    expect(patientProfileSchema.safeParse({ phoneE164: "9861122333" }).success).toBe(false);
    expect(patientProfileSchema.safeParse({ phoneE164: "+977986112233" }).success).toBe(false);
    expect(patientProfileSchema.safeParse({ phoneE164: "+97798AB112233" }).success).toBe(false);
    expect(patientProfileSchema.safeParse({ emergencyContactPhone: "+977-9811-111111" }).success).toBe(true);
  });
});
