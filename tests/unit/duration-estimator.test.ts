import { describe, expect, it } from "vitest";
import { DurationEstimator, priorityScore } from "@/src/server/services/duration-estimator";

describe("DurationEstimator", () => {
  const estimator = new DurationEstimator();

  it("lengthens new visits and older patients", () => {
    const youngFollowUp = estimator.estimate({
      visitType: "FOLLOW_UP",
      priority: "ROUTINE",
      defaultDurationMinutes: 20,
      patientAgeYears: 30,
    });
    const olderNew = estimator.estimate({
      visitType: "NEW",
      priority: "ROUTINE",
      defaultDurationMinutes: 20,
      patientAgeYears: 70,
    });
    expect(olderNew).toBeGreaterThan(youngFollowUp);
  });
});

describe("priorityScore", () => {
  it("ranks emergency above routine", () => {
    const now = new Date("2030-01-07T06:00:00.000Z");
    const startsAt = new Date("2030-01-07T05:40:00.000Z");
    expect(priorityScore("EMERGENCY", startsAt, now)).toBeGreaterThan(priorityScore("ROUTINE", startsAt, now));
  });
});
