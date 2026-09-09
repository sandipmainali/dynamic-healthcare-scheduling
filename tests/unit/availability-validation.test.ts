import { describe, expect, it } from "vitest";
import { availabilityRuleSchema } from "@/src/server/validation/appointment";

const validRule = {
  dayOfWeek: 1,
  startLocalTime: "09:00",
  endLocalTime: "17:00",
  effectiveFrom: "2030-01-01",
  slotIntervalMinutes: 15,
};

describe("availabilityRuleSchema", () => {
  it("accepts a valid availability rule", () => {
    expect(availabilityRuleSchema.safeParse(validRule).success).toBe(true);
  });

  it("rejects invalid times and reversed ranges", () => {
    expect(availabilityRuleSchema.safeParse({ ...validRule, startLocalTime: "25:00" }).success).toBe(false);
    expect(availabilityRuleSchema.safeParse({ ...validRule, startLocalTime: "17:00", endLocalTime: "09:00" }).success).toBe(
      false,
    );
  });

  it("rejects an effective end date before the start date", () => {
    expect(
      availabilityRuleSchema.safeParse({ ...validRule, effectiveTo: "2029-12-31" }).success,
    ).toBe(false);
  });
});
