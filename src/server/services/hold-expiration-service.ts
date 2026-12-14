import { AppointmentStatus, type PrismaClient } from "@/src/generated/prisma/client";
import { formatInTimeZone } from "date-fns-tz";

/** Release timed-out reservations with a conditional state transition and an audit history row. */
export async function expireStaleHolds(
  db: PrismaClient,
  now = new Date(),
  doctorId?: string,
  promoteWaitlist = true,
) {
  const stale = await db.appointment.findMany({
    where: {
      ...(doctorId ? { doctorId } : {}),
      status: { in: ["HELD", "PENDING_PAYMENT"] },
      holdExpiresAt: { lte: now },
    },
    orderBy: { holdExpiresAt: "asc" },
    take: 100,
    select: {
      id: true,
      status: true,
      doctorId: true,
      startsAt: true,
      doctor: { select: { consultationTimezone: true } },
    },
  });

  const released: typeof stale = [];
  for (const appointment of stale) {
    const didExpire = await db.$transaction(async (tx) => {
      const changed = await tx.appointment.updateMany({
        where: {
          id: appointment.id,
          status: { in: ["HELD", "PENDING_PAYMENT"] },
          holdExpiresAt: { lte: now },
        },
        data: { status: AppointmentStatus.EXPIRED, version: { increment: 1 } },
      });
      if (changed.count !== 1) return false;

      await tx.appointmentStatusHistory.create({
        data: {
          appointmentId: appointment.id,
          fromStatus: appointment.status,
          toStatus: "EXPIRED",
          actorType: "SYSTEM",
          reason: "Payment hold timeout",
        },
      });
      return true;
    });
    if (didExpire) released.push(appointment);
  }

  if (promoteWaitlist && released.length) {
    const { WaitlistService } = await import("@/src/server/services/waitlist-service");
    const waitlist = new WaitlistService(db, () => now);
    for (const appointment of released) {
      const localDate = formatInTimeZone(appointment.startsAt, appointment.doctor.consultationTimezone, "yyyy-MM-dd");
      try {
        await waitlist.notifyNext(appointment.doctorId, new Date(`${localDate}T00:00:00.000Z`));
      } catch (error) {
        // The released state is durable. Log promotion failures so the scheduled waitlist job can
        // be investigated without making an availability read fail after the slot was released.
        console.error("waitlist.notifyNext.failed_after_hold_expiry", error instanceof Error ? error.name : "unknown error");
      }
    }
  }

  return released.length;
}
