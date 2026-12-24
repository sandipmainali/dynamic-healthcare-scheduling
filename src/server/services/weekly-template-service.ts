import type { PrismaClient } from "@/src/generated/prisma/client";
import { DomainError } from "@/src/server/errors";
import { dateToWallTime, wallTimeToDate } from "@/src/server/lib/wall-time";
import { WaitlistService } from "@/src/server/services/waitlist-service";

export type TimeRange = { start: string; end: string };

export type DayTemplateInput = {
  grossStart: string;
  grossEnd: string;
  slotIntervalMinutes: number;
  breaks: TimeRange[];
  effectiveFrom: string;
};

export type DayTemplate = {
  dayOfWeek: number;
  active: boolean;
  grossStart: string | null;
  grossEnd: string | null;
  slotIntervalMinutes: number;
  breaks: TimeRange[];
  effectiveFrom: string | null;
  slotCount: number;
  slots: string[];
};

const DEFAULT_SLOT_INTERVAL_MINUTES = 15;
const DEFAULT_GROSS_START = "09:00";
const DEFAULT_GROSS_END = "17:00";

function toMinutes(value: string): number {
  const [hours, minutes] = value.split(":").map(Number);
  return hours * 60 + minutes;
}

function minutesToWallTime(total: number): string {
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

/**
 * Subtracts non-overlapping break windows (e.g. a lunch break) from a gross working range,
 * returning the remaining bookable sub-windows in chronological order. This is how a doctor's
 * "9 AM–5 PM, lunch 1–2 PM" description becomes two stored availability rows: 9–1 and 2–5.
 */
export function computeSegments(grossStart: string, grossEnd: string, breaks: TimeRange[]): TimeRange[] {
  const start = toMinutes(grossStart);
  const end = toMinutes(grossEnd);
  if (start >= end) throw new DomainError("End time must be after start time", 400, "INVALID_RANGE");

  const sortedBreaks = [...breaks]
    .map((brk) => ({ start: toMinutes(brk.start), end: toMinutes(brk.end) }))
    .sort((a, b) => a.start - b.start);

  let cursor = start;
  const segments: { start: number; end: number }[] = [];
  for (const brk of sortedBreaks) {
    if (brk.start >= brk.end) throw new DomainError("Break end must be after break start", 400, "INVALID_BREAK");
    if (brk.start < cursor || brk.end > end) {
      throw new DomainError("Break windows must fall within the day's start and end time", 400, "BREAK_OUT_OF_RANGE");
    }
    if (brk.start > cursor) segments.push({ start: cursor, end: brk.start });
    cursor = Math.max(cursor, brk.end);
  }
  if (cursor < end) segments.push({ start: cursor, end });

  return segments.map((segment) => ({ start: minutesToWallTime(segment.start), end: minutesToWallTime(segment.end) }));
}

/**
 * Inverse of `computeSegments`: given the doctor's stored, non-overlapping availability windows
 * for a day (sorted ascending by start time), reconstructs the gross start/end and the gaps
 * between them as "breaks" so the editor UI can render the day the way it was configured.
 */
export function reconstructDay(rows: TimeRange[]): { grossStart: string; grossEnd: string; breaks: TimeRange[] } | null {
  if (!rows.length) return null;
  const sorted = [...rows].sort((a, b) => toMinutes(a.start) - toMinutes(b.start));
  const breaks: TimeRange[] = [];
  for (let i = 0; i < sorted.length - 1; i += 1) {
    if (toMinutes(sorted[i].end) < toMinutes(sorted[i + 1].start)) {
      breaks.push({ start: sorted[i].end, end: sorted[i + 1].start });
    }
  }
  return { grossStart: sorted[0].start, grossEnd: sorted[sorted.length - 1].end, breaks };
}

/** Raw slot start times across a set of bookable segments, ignoring bookings/holidays — a
 * structural preview of the template, not the live patient-facing calendar. */
export function generateTemplateSlots(segments: TimeRange[], slotIntervalMinutes: number): string[] {
  const slots: string[] = [];
  for (const segment of segments) {
    const end = toMinutes(segment.end);
    for (let cursor = toMinutes(segment.start); cursor + slotIntervalMinutes <= end; cursor += slotIntervalMinutes) {
      slots.push(minutesToWallTime(cursor));
    }
  }
  return slots;
}

export class WeeklyTemplateService {
  constructor(private readonly db: PrismaClient) {}

  async getWeek(doctorId: string): Promise<DayTemplate[]> {
    const rules = await this.db.availabilityRule.findMany({
      where: { doctorId },
      orderBy: [{ dayOfWeek: "asc" }, { startLocalTime: "asc" }],
    });
    const byDay = new Map<number, typeof rules>();
    for (const rule of rules) {
      const list = byDay.get(rule.dayOfWeek) ?? [];
      list.push(rule);
      byDay.set(rule.dayOfWeek, list);
    }

    const days: DayTemplate[] = [];
    for (let dayOfWeek = 0; dayOfWeek < 7; dayOfWeek += 1) {
      const dayRules = byDay.get(dayOfWeek) ?? [];
      const activeRules = dayRules.filter((rule) => rule.active);
      const rowsToShow = (activeRules.length ? activeRules : dayRules).map((rule) => ({
        start: dateToWallTime(rule.startLocalTime),
        end: dateToWallTime(rule.endLocalTime),
      }));
      const reconstructed = reconstructDay(rowsToShow);
      const referenceRule = activeRules[0] ?? dayRules[0] ?? null;
      const segments = activeRules.map((rule) => ({ start: dateToWallTime(rule.startLocalTime), end: dateToWallTime(rule.endLocalTime) }));
      const slotIntervalMinutes = referenceRule?.slotIntervalMinutes ?? DEFAULT_SLOT_INTERVAL_MINUTES;
      const slots = generateTemplateSlots(segments, slotIntervalMinutes);
      days.push({
        dayOfWeek,
        active: activeRules.length > 0,
        grossStart: reconstructed?.grossStart ?? null,
        grossEnd: reconstructed?.grossEnd ?? null,
        slotIntervalMinutes,
        breaks: reconstructed?.breaks ?? [],
        effectiveFrom: referenceRule ? referenceRule.effectiveFrom.toISOString().slice(0, 10) : null,
        slotCount: slots.length,
        slots,
      });
    }
    return days;
  }

  /** Replaces a single day's stored windows with the segments derived from the given gross
   * start/end and break windows. Editing hours always leaves the day switched on — use
   * `toggleDay` to take a day fully offline without discarding its configured hours. */
  async saveDay(doctorId: string, dayOfWeek: number, input: DayTemplateInput): Promise<DayTemplate> {
    const segments = computeSegments(input.grossStart, input.grossEnd, input.breaks);
    if (!segments.length) {
      throw new DomainError("Break windows cover the entire day; there would be no bookable time left", 400, "NO_AVAILABILITY_LEFT");
    }
    await this.db.$transaction([
      this.db.availabilityRule.deleteMany({ where: { doctorId, dayOfWeek } }),
      this.db.availabilityRule.createMany({
        data: segments.map((segment) => ({
          doctorId,
          dayOfWeek,
          startLocalTime: wallTimeToDate(segment.start),
          endLocalTime: wallTimeToDate(segment.end),
          effectiveFrom: new Date(input.effectiveFrom),
          slotIntervalMinutes: input.slotIntervalMinutes,
          active: true,
        })),
      }),
    ]);
    const activeRules = await this.db.availabilityRule.findMany({
      where: { doctorId, dayOfWeek, active: true },
      select: { dayOfWeek: true, effectiveFrom: true, effectiveTo: true },
    });
    await new WaitlistService(this.db).notifyForAvailabilityRules(doctorId, activeRules);
    const week = await this.getWeek(doctorId);
    return week[dayOfWeek];
  }

  /** Non-destructive on/off switch: flips `active` on the day's existing rows without touching
   * their configured hours, so turning a day back on restores exactly what was there before. A
   * day with no rows yet gets a sensible 9 AM–5 PM default when switched on. */
  async toggleDay(doctorId: string, dayOfWeek: number, active: boolean): Promise<DayTemplate> {
    const existing = await this.db.availabilityRule.findMany({ where: { doctorId, dayOfWeek } });
    if (!existing.length && active) {
      await this.db.availabilityRule.create({
        data: {
          doctorId,
          dayOfWeek,
          startLocalTime: wallTimeToDate(DEFAULT_GROSS_START),
          endLocalTime: wallTimeToDate(DEFAULT_GROSS_END),
          effectiveFrom: new Date(),
          slotIntervalMinutes: DEFAULT_SLOT_INTERVAL_MINUTES,
          active: true,
        },
      });
    } else if (existing.length) {
      await this.db.availabilityRule.updateMany({ where: { doctorId, dayOfWeek }, data: { active } });
    }
    if (active) {
      const activeRules = await this.db.availabilityRule.findMany({
        where: { doctorId, dayOfWeek, active: true },
        select: { dayOfWeek: true, effectiveFrom: true, effectiveTo: true },
      });
      await new WaitlistService(this.db).notifyForAvailabilityRules(doctorId, activeRules);
    }
    const week = await this.getWeek(doctorId);
    return week[dayOfWeek];
  }

  /** Copies one day's full template (hours, breaks, slot interval) onto other days, replacing
   * whatever those target days had configured — the "same as Monday" shortcut. */
  async copyDay(doctorId: string, fromDay: number, toDays: number[]): Promise<DayTemplate[]> {
    const week = await this.getWeek(doctorId);
    const source = week[fromDay];
    if (!source.active || !source.grossStart || !source.grossEnd || !source.effectiveFrom) {
      throw new DomainError("Source day has no availability configured to copy", 400, "NO_SOURCE_AVAILABILITY");
    }
    const results: DayTemplate[] = [];
    for (const target of toDays) {
      if (target === fromDay) continue;
      results.push(
        await this.saveDay(doctorId, target, {
          grossStart: source.grossStart,
          grossEnd: source.grossEnd,
          slotIntervalMinutes: source.slotIntervalMinutes,
          breaks: source.breaks,
          effectiveFrom: source.effectiveFrom,
        }),
      );
    }
    return results;
  }
}
