import { getDay } from "date-fns";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import type { Prisma, PrismaClient, VisitType } from "@/src/generated/prisma/client";
import { AvailabilityNotFoundError } from "@/src/server/errors";
import { dateToWallTime } from "@/src/server/lib/wall-time";
import { activeStatusWindow, isOpenEndedlyOffline } from "@/src/server/lib/doctor-status";
import { DEFAULT_VISIT_DURATIONS, DurationEstimator } from "@/src/server/services/duration-estimator";

export type AvailableSlot = {
  startsAt: Date;
  endsAt: Date;
  estimatedMinutes: number;
  doctorId: string;
};

export class AvailabilityService {
  constructor(
    private readonly db: PrismaClient | Prisma.TransactionClient,
    private readonly estimator = new DurationEstimator(),
    private readonly clock: () => Date = () => new Date(),
  ) {}

  /**
   * `ignoreOfferForEntryId` lets a waitlisted patient see the slot reserved for them; every other
   * caller sees an actively offered slot as taken, so the offer really is held for its time box.
   */
  async listSlots(
    doctorId: string,
    localDate: string,
    visitType: VisitType = "NEW",
    options: { ignoreOfferForEntryId?: string } = {},
  ): Promise<AvailableSlot[]> {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(localDate)) throw new Error("date must be YYYY-MM-DD");
    const date = new Date(`${localDate}T00:00:00.000Z`);
    const doctor = await this.db.doctor.findFirst({
      where: { id: doctorId, active: true },
      include: { user: true },
    });
    if (!doctor) throw new AvailabilityNotFoundError("Doctor was not found");
    if (isOpenEndedlyOffline(doctor, this.clock())) return [];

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
    const now = this.clock();
    const todayInDoctorTimezone = formatInTimeZone(now, doctor.consultationTimezone, "yyyy-MM-dd");
    const [appointments, blocks, offers] = await Promise.all([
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
      this.db.waitlistEntry.findMany({
        where: {
          doctorId,
          status: "NOTIFIED",
          notifyExpiresAt: { gt: now },
          offeredStartsAt: { lt: rangeEnd },
          offeredEndsAt: { gt: rangeStart },
          ...(options.ignoreOfferForEntryId ? { id: { not: options.ignoreOfferForEntryId } } : {}),
        },
        select: { offeredStartsAt: true, offeredEndsAt: true },
      }),
    ]);
    const reserved = offers.flatMap((offer) =>
      offer.offeredStartsAt && offer.offeredEndsAt ? [{ startsAt: offer.offeredStartsAt, endsAt: offer.offeredEndsAt }] : [],
    );
    const statusWindow = activeStatusWindow(doctor, now);
    const unavailable = [...appointments, ...blocks, ...reserved, ...(statusWindow ? [statusWindow] : [])];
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
      const start = dateToWallTime(rule.startLocalTime);
      const end = dateToWallTime(rule.endLocalTime);
      const ruleEnd = fromZonedTime(`${localDate}T${end}:00`, doctor.consultationTimezone);
      for (
        let cursor = fromZonedTime(`${localDate}T${start}:00`, doctor.consultationTimezone);
        cursor < ruleEnd;
        cursor = new Date(cursor.getTime() + rule.slotIntervalMinutes * 60_000)
      ) {
        const slotEnd = new Date(cursor.getTime() + estimatedMinutes * 60_000);
        if (slotEnd > ruleEnd) break;
        if (
          (localDate !== todayInDoctorTimezone || cursor > now) &&
          !unavailable.some((period) => period.startsAt < slotEnd && period.endsAt > cursor)
        ) {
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
    return Promise.all(
      Array.from({ length: days }, async (_, offset) => {
        const localDate = new Date(start.getTime() + offset * 86_400_000).toISOString().slice(0, 10);
        const slots = await this.listSlots(doctorId, localDate, visitType);
        return { date: localDate, available: slots.length > 0, slotCount: slots.length };
      }),
    );
  }
}
