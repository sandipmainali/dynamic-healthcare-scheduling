import { describe, expect, it } from "vitest";
import { joinWaitlistSchema } from "@/src/server/validation/appointment";

describe("joinWaitlistSchema", () => {
  const validRequest = {
    doctorId: "44444444-4444-4444-8444-444444444444",
    departmentId: "55555555-5555-4555-8555-555555555555",
    visitType: "NEW",
    preferredDate: "2026-10-29",
  };

  it("does not allow patients to self-assign clinical urgency", () => {
    const parsed = joinWaitlistSchema.safeParse({ ...validRequest, priority: "EMERGENCY" });
    expect(parsed.success).toBe(false);
  });

  it("accepts an earlier-time request linked to an upcoming appointment", () => {
    const parsed = joinWaitlistSchema.safeParse({
      ...validRequest,
      currentAppointmentId: "66666666-6666-4666-8666-666666666666",
    });
    expect(parsed.success).toBe(true);
  });
});
