import { format, getDay } from "date-fns";
import { fromZonedTime } from "date-fns-tz";
import type { PrismaClient, VisitType } from "@/src/generated/prisma/client";
import { AvailabilityNotFoundError } from "@/src/server/errors";
import { DurationEstimator } from "@/src/server/services/duration-estimator";

export type AvailableSlot = {
  startsAt: Date;
  endsAt: Date;
  estimatedMinutes: number;
  doctorId: string;
};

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
    const estimatedMinutes = this.estimator.estimate({
      visitType,
      priority: "ROUTINE",
      defaultDurationMinutes: doctor.defaultDurationMinutes,
    });
    const slots: AvailableSlot[] = [];
    for (const rule of rules) {
      const start = format(rule.startLocalTime, "HH:mm");
      const end = format(rule.endLocalTime, "HH:mm");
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
}
