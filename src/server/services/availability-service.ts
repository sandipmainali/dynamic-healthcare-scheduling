import { getDay } from "date-fns";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import type { Prisma, PrismaClient, VisitType } from "@/src/generated/prisma/client";
import { AvailabilityNotFoundError } from "@/src/server/errors";
import { dateToWallTime } from "@/src/server/lib/wall-time";
import { activeStatusWindow, isOpenEndedlyOffline } from "@/src/server/lib/doctor-status";
import { DurationEstimator, resolveAppointmentDuration } from "@/src/server/services/duration-estimator";
import { expireStaleHolds } from "@/src/server/services/hold-expiration-service";

export type AvailableSlot = {
  startsAt: Date;
  endsAt: Date;
  estimatedMinutes: number;
  doctorId: string;
};

export function blocksAvailability(
  appointment: { status: string; holdExpiresAt: Date | null },
  now: Date,
) {
  if (["CANCELLED", "NO_SHOW", "RESCHEDULED", "EXPIRED"].includes(appointment.status)) return false;
  if (
    ["HELD", "PENDING_PAYMENT"].includes(appointment.status) &&
    appointment.holdExpiresAt !== null &&
    appointment.holdExpiresAt <= now
  ) {
    return false;
  }
  return true;
}

type AvailabilityRuleWindow = {
  startLocalTime: Date;
  endLocalTime: Date;
  slotIntervalMinutes: number;
};

export function fitsAvailabilityRule(
  startsAt: Date,
  endsAt: Date,
  localDate: string,
  timeZone: string,
  rule: AvailabilityRuleWindow,
) {
  const localStart = formatInTimeZone(startsAt, timeZone, "yyyy-MM-dd HH:mm:ss.SSS");
  if (!localStart.startsWith(`${localDate} `) || !localStart.endsWith("00.000")) return false;

  const startTime = localStart.slice(11, 16);
  const startMinutes = Number(startTime.slice(0, 2)) * 60 + Number(startTime.slice(3, 5));
  const ruleStart = dateToWallTime(rule.startLocalTime);
  const ruleEnd = dateToWallTime(rule.endLocalTime);
  const ruleStartMinutes = Number(ruleStart.slice(0, 2)) * 60 + Number(ruleStart.slice(3, 5));
  const ruleEndMinutes = Number(ruleEnd.slice(0, 2)) * 60 + Number(ruleEnd.slice(3, 5));
  if (
    startMinutes < ruleStartMinutes ||
    startMinutes >= ruleEndMinutes ||
    (startMinutes - ruleStartMinutes) % rule.slotIntervalMinutes !== 0
  ) {
    return false;
  }

  const ruleEndAt = fromZonedTime(`${localDate}T${ruleEnd}:00`, timeZone);
  return endsAt <= ruleEndAt;
}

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
    options: { ignoreOfferForEntryId?: string; patientDateOfBirth?: Date | null; skipHoldExpirySweep?: boolean } = {},
  ): Promise<AvailableSlot[]> {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(localDate)) throw new Error("date must be YYYY-MM-DD");
    const date = new Date(`${localDate}T00:00:00.000Z`);
    const doctor = await this.db.doctor.findFirst({
      where: { id: doctorId, active: true },
      include: { user: true },
    });
    if (!doctor) throw new AvailabilityNotFoundError("Doctor was not found");
    if (!options.skipHoldExpirySweep) await this.releaseExpiredHolds(doctorId);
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
        select: { startsAt: true, endsAt: true, status: true, holdExpiresAt: true },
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
    const unavailable = [
      ...appointments.filter((appointment) => blocksAvailability(appointment, now)),
      ...blocks,
      ...reserved,
      ...(statusWindow ? [statusWindow] : []),
    ];
    const estimatedMinutes = await resolveAppointmentDuration(
      this.db,
      {
        doctorId,
        visitType,
        defaultDurationMinutes: doctor.defaultDurationMinutes,
        patientDateOfBirth: options.patientDateOfBirth,
        appointmentDate: localDate,
      },
      this.estimator,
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
  async listAvailableDates(
    doctorId: string,
    fromDate: string,
    days = 14,
    visitType: VisitType = "NEW",
    options: { patientDateOfBirth?: Date | null } = {},
  ) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fromDate)) throw new Error("fromDate must be YYYY-MM-DD");
    await this.releaseExpiredHolds(doctorId);
    const start = new Date(`${fromDate}T00:00:00.000Z`);
    return Promise.all(
      Array.from({ length: days }, async (_, offset) => {
        const localDate = new Date(start.getTime() + offset * 86_400_000).toISOString().slice(0, 10);
        const slots = await this.listSlots(doctorId, localDate, visitType, { ...options, skipHoldExpirySweep: true });
        return { date: localDate, available: slots.length > 0, slotCount: slots.length };
      }),
    );
  }

  private async releaseExpiredHolds(doctorId: string) {
    const rootDb = this.db as PrismaClient;
    if (typeof rootDb.$transaction === "function") {
      await expireStaleHolds(rootDb, this.clock(), doctorId);
    }
  }
}
