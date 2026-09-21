import { describe, expect, it } from "vitest";
import { copyDaySchema, dayTemplateSchema, dayToggleSchema, scheduleBlockSchema } from "@/src/server/validation/availability";

describe("dayTemplateSchema", () => {
  const valid = {
    grossStart: "09:00",
    grossEnd: "17:00",
    slotIntervalMinutes: 20,
    breaks: [{ start: "13:00", end: "14:00" }],
    effectiveFrom: "2030-01-01",
  };

  it("accepts a valid day template with a lunch break", () => {
    expect(dayTemplateSchema.safeParse(valid).success).toBe(true);
  });

  it("rejects an end time before the start time", () => {
    expect(dayTemplateSchema.safeParse({ ...valid, grossStart: "17:00", grossEnd: "09:00" }).success).toBe(false);
  });

  it("rejects an inverted break window", () => {
    expect(dayTemplateSchema.safeParse({ ...valid, breaks: [{ start: "14:00", end: "13:00" }] }).success).toBe(false);
  });

  it("rejects a slot interval outside the allowed range", () => {
    expect(dayTemplateSchema.safeParse({ ...valid, slotIntervalMinutes: 3 }).success).toBe(false);
    expect(dayTemplateSchema.safeParse({ ...valid, slotIntervalMinutes: 90 }).success).toBe(false);
  });

  it("defaults to no breaks when omitted", () => {
    const withoutBreaks = { grossStart: valid.grossStart, grossEnd: valid.grossEnd, slotIntervalMinutes: valid.slotIntervalMinutes, effectiveFrom: valid.effectiveFrom };
    const parsed = dayTemplateSchema.safeParse(withoutBreaks);
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.breaks).toEqual([]);
  });
});

describe("dayToggleSchema", () => {
  it("requires a boolean active flag", () => {
    expect(dayToggleSchema.safeParse({ active: true }).success).toBe(true);
    expect(dayToggleSchema.safeParse({ active: "yes" }).success).toBe(false);
  });
});

describe("copyDaySchema", () => {
  it("requires at least one target day between 0 and 6", () => {
    expect(copyDaySchema.safeParse({ targetDays: [1, 2, 3] }).success).toBe(true);
    expect(copyDaySchema.safeParse({ targetDays: [] }).success).toBe(false);
    expect(copyDaySchema.safeParse({ targetDays: [7] }).success).toBe(false);
  });
});

describe("scheduleBlockSchema", () => {
  it("accepts a valid one-off leave block", () => {
    expect(
      scheduleBlockSchema.safeParse({
        startsAt: "2030-01-20T00:00:00.000Z",
        endsAt: "2030-01-24T23:59:59.000Z",
        kind: "LEAVE",
        reason: "Family vacation",
      }).success,
    ).toBe(true);
  });

  it("rejects an end time on or before the start time", () => {
    expect(
      scheduleBlockSchema.safeParse({
        startsAt: "2030-01-20T00:00:00.000Z",
        endsAt: "2030-01-19T00:00:00.000Z",
        kind: "LEAVE",
      }).success,
    ).toBe(false);
  });

  it("rejects an unknown block kind", () => {
    expect(
      scheduleBlockSchema.safeParse({
        startsAt: "2030-01-20T00:00:00.000Z",
        endsAt: "2030-01-21T00:00:00.000Z",
        kind: "VACATION",
      }).success,
    ).toBe(false);
  });
});
