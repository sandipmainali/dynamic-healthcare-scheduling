import { describe, expect, it } from "vitest";
import { computeSegments, generateTemplateSlots, reconstructDay } from "@/src/server/services/weekly-template-service";

describe("computeSegments", () => {
  it("splits a gross window around a lunch break (9-1 avail, 1-2 break, 2-5 avail)", () => {
    const segments = computeSegments("09:00", "17:00", [{ start: "13:00", end: "14:00" }]);
    expect(segments).toEqual([
      { start: "09:00", end: "13:00" },
      { start: "14:00", end: "17:00" },
    ]);
  });

  it("returns a single segment when there are no breaks", () => {
    expect(computeSegments("09:00", "17:00", [])).toEqual([{ start: "09:00", end: "17:00" }]);
  });

  it("supports multiple non-overlapping breaks", () => {
    const segments = computeSegments("08:00", "18:00", [
      { start: "10:00", end: "10:15" },
      { start: "13:00", end: "14:00" },
    ]);
    expect(segments).toEqual([
      { start: "08:00", end: "10:00" },
      { start: "10:15", end: "13:00" },
      { start: "14:00", end: "18:00" },
    ]);
  });

  it("rejects a start time on or after the end time", () => {
    expect(() => computeSegments("17:00", "09:00", [])).toThrow();
  });

  it("rejects a break outside the gross window", () => {
    expect(() => computeSegments("09:00", "17:00", [{ start: "08:00", end: "09:30" }])).toThrow();
    expect(() => computeSegments("09:00", "17:00", [{ start: "16:30", end: "18:00" }])).toThrow();
  });

  it("rejects an inverted break", () => {
    expect(() => computeSegments("09:00", "17:00", [{ start: "14:00", end: "13:00" }])).toThrow();
  });

  it("returns no segments when a break covers the whole day", () => {
    expect(computeSegments("09:00", "17:00", [{ start: "09:00", end: "17:00" }])).toEqual([]);
  });
});

describe("reconstructDay", () => {
  it("is the inverse of computeSegments for a lunch break", () => {
    const segments = computeSegments("09:00", "17:00", [{ start: "13:00", end: "14:00" }]);
    expect(reconstructDay(segments)).toEqual({
      grossStart: "09:00",
      grossEnd: "17:00",
      breaks: [{ start: "13:00", end: "14:00" }],
    });
  });

  it("reports no breaks for a single contiguous window", () => {
    expect(reconstructDay([{ start: "09:00", end: "17:00" }])).toEqual({ grossStart: "09:00", grossEnd: "17:00", breaks: [] });
  });

  it("returns null for an empty (day off) set of rows", () => {
    expect(reconstructDay([])).toBeNull();
  });
});

describe("generateTemplateSlots", () => {
  it("produces 12 twenty-minute slots for a 9-1 window and skips the break entirely", () => {
    const segments = computeSegments("09:00", "17:00", [{ start: "13:00", end: "14:00" }]);
    const slots = generateTemplateSlots(segments, 20);
    expect(slots).not.toContain("13:00");
    expect(slots).not.toContain("13:40");
    expect(slots[0]).toBe("09:00");
    expect(slots.filter((s) => s < "13:00")).toHaveLength(12);
    expect(slots.filter((s) => s >= "14:00")).toHaveLength(9);
  });
});
