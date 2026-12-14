import { describe, expect, it } from "vitest";
import { fromZonedTime } from "date-fns-tz";
import { blocksAvailability, fitsAvailabilityRule } from "@/src/server/services/availability-service";
import { wallTimeToDate } from "@/src/server/lib/wall-time";
import { appointmentPrioritySchema, createAppointmentSchema } from "@/src/server/validation/appointment";
import { priorityScore } from "@/src/server/services/duration-estimator";

const validBooking = {
  doctorId: "44444444-4444-4444-8444-444444444444",
  departmentId: "55555555-5555-4555-8555-555555555555",
  startsAt: "2030-01-07T03:30:00.000Z",
  visitType: "NEW",
};

describe("patient appointment booking rules", () => {
  it("rejects client-controlled duration and clinical priority", () => {
    expect(createAppointmentSchema.safeParse({ ...validBooking, estimatedMinutes: 5 }).success).toBe(false);
    expect(createAppointmentSchema.safeParse({ ...validBooking, priority: "EMERGENCY" }).success).toBe(false);
  });

  it("rejects staff-only visit types from patient booking", () => {
    expect(createAppointmentSchema.safeParse({ ...validBooking, visitType: "PROCEDURE" }).success).toBe(false);
    expect(createAppointmentSchema.safeParse({ ...validBooking, visitType: "WALK_IN" }).success).toBe(false);
    expect(createAppointmentSchema.safeParse({ ...validBooking, visitType: "TELEHEALTH" }).success).toBe(false);
  });

  it("supports routine, urgent, and emergency priority for staff triage", () => {
    for (const priority of ["ROUTINE", "URGENT", "EMERGENCY"]) {
      expect(appointmentPrioritySchema.safeParse({ priority }).success).toBe(true);
    }
    const startsAt = new Date("2030-01-07T05:00:00.000Z");
    const now = new Date("2030-01-07T05:00:00.000Z");
    expect(priorityScore("ROUTINE", startsAt, now)).toBeLessThan(priorityScore("URGENT", startsAt, now));
    expect(priorityScore("URGENT", startsAt, now)).toBeLessThan(priorityScore("EMERGENCY", startsAt, now));
  });
});

describe("availability rules", () => {
  const rule = {
    startLocalTime: wallTimeToDate("09:00"),
    endLocalTime: wallTimeToDate("17:00"),
    slotIntervalMinutes: 15,
  };
  const timezone = "Asia/Kathmandu";

  it("requires a slot to start on the doctor's interval grid and fit within working hours", () => {
    const startsAt = fromZonedTime("2030-01-07T09:15:00", timezone);
    expect(fitsAvailabilityRule(startsAt, fromZonedTime("2030-01-07T09:45:00", timezone), "2030-01-07", timezone, rule)).toBe(true);
    expect(fitsAvailabilityRule(fromZonedTime("2030-01-07T09:10:00", timezone), fromZonedTime("2030-01-07T09:40:00", timezone), "2030-01-07", timezone, rule)).toBe(false);
    expect(fitsAvailabilityRule(fromZonedTime("2030-01-07T16:45:00", timezone), fromZonedTime("2030-01-07T17:15:00", timezone), "2030-01-07", timezone, rule)).toBe(false);
    expect(fitsAvailabilityRule(fromZonedTime("2030-01-07T02:00:00", timezone), fromZonedTime("2030-01-07T02:30:00", timezone), "2030-01-07", timezone, rule)).toBe(false);
  });

  it("does not treat an expired payment hold as an occupied slot", () => {
    const now = new Date("2030-01-07T10:00:00.000Z");
    expect(blocksAvailability({ status: "HELD", holdExpiresAt: new Date("2030-01-07T09:59:59.000Z") }, now)).toBe(false);
    expect(blocksAvailability({ status: "PENDING_PAYMENT", holdExpiresAt: new Date("2030-01-07T10:00:01.000Z") }, now)).toBe(true);
    expect(blocksAvailability({ status: "CONFIRMED", holdExpiresAt: null }, now)).toBe(true);
  });
});
