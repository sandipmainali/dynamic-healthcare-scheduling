import { describe, expect, it } from "vitest";
import { localDayRangeInTimeZone } from "@/src/server/lib/wall-time";

describe("localDayRangeInTimeZone", () => {
  it("returns UTC midnight boundaries for a UTC timezone", () => {
    // `end` is the last instant of the local day (23:59:59.999), matching date-fns `endOfDay`.
    const { start, end } = localDayRangeInTimeZone(new Date("2030-01-14T15:30:00.000Z"), "UTC");
    expect(start.toISOString()).toBe("2030-01-14T00:00:00.000Z");
    expect(end.toISOString()).toBe("2030-01-14T23:59:59.999Z");
  });

  it("shifts the day boundary for a non-UTC clinic timezone (Asia/Kathmandu, UTC+5:45)", () => {
    // 05:40 UTC is 11:25 local in Kathmandu, so the local day still spans the same UTC calendar
    // day here — but 19:00 UTC is already 00:45 local the *next* day, so its range must shift.
    const { start, end } = localDayRangeInTimeZone(new Date("2030-01-14T19:00:00.000Z"), "Asia/Kathmandu");
    expect(start.toISOString()).toBe("2030-01-14T18:15:00.000Z");
    expect(end.toISOString()).toBe("2030-01-15T18:14:59.999Z");
  });

  it("places two instants on the same local day inside the same range", () => {
    const early = localDayRangeInTimeZone(new Date("2030-01-14T05:40:00.000Z"), "Asia/Kathmandu");
    const later = new Date("2030-01-14T10:00:00.000Z");
    expect(later.getTime()).toBeGreaterThanOrEqual(early.start.getTime());
    expect(later.getTime()).toBeLessThan(early.end.getTime());
  });

  it("places an instant on the next local day outside the range", () => {
    const day = localDayRangeInTimeZone(new Date("2030-01-14T05:40:00.000Z"), "Asia/Kathmandu");
    const nextDay = new Date("2030-01-15T05:40:00.000Z");
    expect(nextDay.getTime() >= day.start.getTime() && nextDay.getTime() < day.end.getTime()).toBe(false);
  });
});
