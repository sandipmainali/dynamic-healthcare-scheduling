import { describe, expect, it } from "vitest";
import { DurationEstimator, priorityScore } from "@/src/server/services/duration-estimator";

describe("DurationEstimator", () => {
  const estimator = new DurationEstimator();

  it("lengthens new visits and older patients", () => {
    const youngFollowUp = estimator.estimate({
      visitType: "FOLLOW_UP",
      defaultDurationMinutes: 20,
      patientDateOfBirth: new Date("1999-01-01T00:00:00.000Z"),
      appointmentDate: "2030-01-01",
    });
    const olderNew = estimator.estimate({
      visitType: "NEW",
      defaultDurationMinutes: 20,
      patientDateOfBirth: new Date("1959-01-01T00:00:00.000Z"),
      appointmentDate: "2030-01-01",
    });
    expect(olderNew).toBeGreaterThan(youngFollowUp);
  });

  it("uses age on the appointment date, including the birthday boundary", () => {
    const patientDateOfBirth = new Date("1965-06-15T00:00:00.000Z");
    const beforeBirthday = estimator.estimate({
      visitType: "NEW",
      defaultDurationMinutes: 30,
      patientDateOfBirth,
      appointmentDate: "2030-06-14",
    });
    const onBirthday = estimator.estimate({
      visitType: "NEW",
      defaultDurationMinutes: 30,
      patientDateOfBirth,
      appointmentDate: "2030-06-15",
    });
    expect(onBirthday).toBe(beforeBirthday + 15);
  });

  it("uses the doctor's default duration for new visits and adds 15 minutes from age 65", () => {
    const age68 = estimator.estimate({
      visitType: "NEW",
      defaultDurationMinutes: 15,
      patientDateOfBirth: new Date("1961-01-01T00:00:00.000Z"),
      appointmentDate: "2030-01-07",
    });

    expect(age68).toBe(30);
  });

  it("preserves visit-type defaults for follow-ups and applies the same senior adjustment", () => {
    const age68 = estimator.estimate({
      visitType: "FOLLOW_UP",
      defaultDurationMinutes: 60,
      patientDateOfBirth: new Date("1961-01-01T00:00:00.000Z"),
      appointmentDate: "2030-01-07",
    });

    expect(age68).toBe(30);
  });

});

describe("priorityScore", () => {
  it("ranks emergency above routine", () => {
    const now = new Date("2030-01-07T06:00:00.000Z");
    const startsAt = new Date("2030-01-07T05:40:00.000Z");
    expect(priorityScore("EMERGENCY", startsAt, now)).toBeGreaterThan(priorityScore("ROUTINE", startsAt, now));
  });
});
