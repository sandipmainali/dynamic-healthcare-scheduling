import { endOfDay, startOfDay } from "date-fns";
import { fromZonedTime, toZonedTime } from "date-fns-tz";

/**
 * Availability rows store a wall-clock time (e.g. "09:00") as a `@db.Time` value, which Prisma
 * represents as a `Date` pinned to the 1970-01-01 UTC epoch (e.g. 1970-01-01T09:00:00.000Z). This
 * makes the value independent of any timezone, but it must always be written and read back using
 * UTC getters/setters — never local-timezone-aware helpers like `date-fns.format`, which would
 * silently shift every stored time by the server process's local offset.
 */

export function wallTimeToDate(value: string): Date {
  const [hours, minutes] = value.split(":").map(Number);
  return new Date(Date.UTC(1970, 0, 1, hours, minutes, 0));
}

export function dateToWallTime(date: Date): string {
  return `${String(date.getUTCHours()).padStart(2, "0")}:${String(date.getUTCMinutes()).padStart(2, "0")}`;
}

/**
 * Returns the UTC instants that bound the calendar day (00:00–24:00, exclusive end) which
 * `instant` falls on *in `timeZone`*. Used to answer "same day" questions (e.g. same-day
 * double-booking checks) in the doctor's local clinic timezone rather than the server's or the
 * patient's timezone, since that is the timezone the doctor's schedule and daily queue operate in.
 */
export function localDayRangeInTimeZone(instant: Date, timeZone: string): { start: Date; end: Date } {
  const zoned = toZonedTime(instant, timeZone);
  return {
    start: fromZonedTime(startOfDay(zoned), timeZone),
    end: fromZonedTime(endOfDay(zoned), timeZone),
  };
}
