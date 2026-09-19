import { getDay } from "date-fns";
import { fromZonedTime } from "date-fns-tz";
import type { PrismaClient, VisitType } from "@/src/generated/prisma/client";
import { AvailabilityNotFoundError } from "@/src/server/errors";
import { DEFAULT_VISIT_DURATIONS, DurationEstimator } from "@/src/server/services/duration-estimator";

export type AvailableSlot = {
  startsAt: Date;
  endsAt: Date;
  estimatedMinutes: number;
  doctorId: string;
};

/**
 * Availability rules store a wall-clock time (e.g. "09:00") as a UTC epoch date
 * (1970-01-01T09:00:00.000Z) so the value is independent of any timezone. It must
 * therefore always be read back using UTC getters. Using date-fns `format()` here
 * previously read the value in the server process's local timezone, which silently
 * shifted every rule's start/end time whenever the server ran in a non-UTC timezone.
 */
function toWallTime(date: Date): string {
  return `${String(date.getUTCHours()).padStart(2, "0")}:${String(date.getUTCMinutes()).padStart(2, "0")}`;
}

export class AvailabilityService {
  constructor(
    private readonly db: PrismaClient,
    private readonly estimator = new DurationEstimator(),
  ) {}

  async listSlots(doctorId: string, localDate: string, visitType: VisitType = "NEW"): Promise<AvailableSlot[]> {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(localDate)) throw new Error("date must be YYYY-MM-DD");
    const date = new Date(`${localDate}T00:00:00.000Z`);
    const doctor = await this.db.doctor.findFirst({
      where: { id: doctorId, active: true },
      include: { user: true },
    });
    if (!doctor) throw new AvailabilityNotFoundError("Doctor was not found");
    if (doctor.clinicalStatus === "UNAVAILABLE" || doctor.clinicalStatus === "EMERGENCY") return [];

    const rules = await this.db.availabilityRule.findMany({
      where: {
        doctorId,
        active: true,
        dayOfWeek: getDay(date),
        effectiveFrom: { lte: date },
        OR: [{ effectiveTo: null }, { effectiveTo: { gte: date } }],
      },
      orderBy: { startLocalTime: "asc" },
    });
    if (!rules.length) return [];

    const rangeStart = fromZonedTime(`${localDate}T00:00:00`, doctor.consultationTimezone);
    const rangeEnd = fromZonedTime(`${localDate}T23:59:59.999`, doctor.consultationTimezone);
    const [appointments, blocks] = await Promise.all([
      this.db.appointment.findMany({
        where: {
          doctorId,
          startsAt: { lt: rangeEnd },
          endsAt: { gt: rangeStart },
          status: { notIn: ["CANCELLED", "NO_SHOW", "RESCHEDULED", "EXPIRED"] },
        },
        select: { startsAt: true, endsAt: true },
      }),
      this.db.scheduleBlock.findMany({
        where: { doctorId, startsAt: { lt: rangeEnd }, endsAt: { gt: rangeStart } },
        select: { startsAt: true, endsAt: true },
      }),
    ]);
    const unavailable = [...appointments, ...blocks];
    const visitDuration = await this.db.visitTypeDuration.findUnique({
      where: { doctorId_visitType: { doctorId, visitType } },
    });
    const estimatedMinutes = this.estimator.estimate(
      {
        visitType,
        priority: "ROUTINE",
        defaultDurationMinutes: doctor.defaultDurationMinutes,
      },
      visitDuration ?? DEFAULT_VISIT_DURATIONS[visitType],
    );
    const slots: AvailableSlot[] = [];
    for (const rule of rules) {
      const start = toWallTime(rule.startLocalTime);
      const end = toWallTime(rule.endLocalTime);
      const ruleEnd = fromZonedTime(`${localDate}T${end}:00`, doctor.consultationTimezone);
      for (
        let cursor = fromZonedTime(`${localDate}T${start}:00`, doctor.consultationTimezone);
        cursor < ruleEnd;
        cursor = new Date(cursor.getTime() + rule.slotIntervalMinutes * 60_000)
      ) {
        const slotEnd = new Date(cursor.getTime() + estimatedMinutes * 60_000);
        if (slotEnd > ruleEnd) break;
        if (!unavailable.some((period) => period.startsAt < slotEnd && period.endsAt > cursor)) {
          slots.push({ startsAt: cursor, endsAt: slotEnd, estimatedMinutes, doctorId });
        }
      }
    }
    return slots;
  }

  /**
   * Lightweight calendar summary for date-picker UIs: for each of `days` consecutive dates
   * starting at `fromDate`, reports whether the doctor has at least one open slot. Used by the
   * doctor's own schedule preview and the patient booking calendar so only real openings are
   * clickable, instead of patients guessing a date and hitting an empty list.
   */
  async listAvailableDates(doctorId: string, fromDate: string, days = 14, visitType: VisitType = "NEW") {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fromDate)) throw new Error("fromDate must be YYYY-MM-DD");
    const start = new Date(`${fromDate}T00:00:00.000Z`);
    const results: Array<{ date: string; available: boolean; slotCount: number }> = [];
    for (let offset = 0; offset < days; offset += 1) {
      const cursor = new Date(start.getTime() + offset * 86_400_000);
      const localDate = cursor.toISOString().slice(0, 10);
      const slots = await this.listSlots(doctorId, localDate, visitType);
      results.push({ date: localDate, available: slots.length > 0, slotCount: slots.length });
    }
    return results;
  }
}
