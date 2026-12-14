import { describe, expect, it } from "vitest";
import {
  addDateOnlyDays,
  formatDateOnly,
  kathmanduDateString,
  kathmanduHour,
} from "@/src/lib/clinic-time";

describe("Kathmandu appointment time helpers", () => {
  it("uses the Kathmandu calendar date rather than the browser's UTC date", () => {
    expect(kathmanduDateString(new Date("2030-01-06T18:30:00.000Z"))).toBe("2030-01-07");
  });

  it("groups appointments using their Kathmandu hour", () => {
    expect(kathmanduHour(new Date("2030-01-07T04:15:00.000Z"))).toBe(10);
  });

  it("does date-only arithmetic and formatting without shifting the calendar day", () => {
    expect(addDateOnlyDays("2030-01-07", 1)).toBe("2030-01-08");
    expect(formatDateOnly("2030-01-07", { day: "numeric", month: "long" })).toBe("7 January");
  });
});
