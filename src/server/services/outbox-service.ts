import type { PrismaClient } from "@/src/generated/prisma/client";
import { getEnv } from "@/src/server/env";

export class OutboxService {
  constructor(
    private readonly db: PrismaClient,
    private readonly clock: () => Date = () => new Date(),
  ) {}

  async processPending(limit = 50) {
    const now = this.clock();
    const messages = await this.db.outboxMessage.findMany({
      where: { status: "PENDING", availableAt: { lte: now } },
      include: { notification: true },
      take: limit,
      orderBy: { availableAt: "asc" },
    });
    let processed = 0;
    for (const message of messages) {
      await this.db.$transaction(async (tx) => {
        await tx.outboxMessage.update({
          where: { id: message.id },
          data: {
            status: "SENT",
            attemptCount: { increment: 1 },
            lockedAt: now,
          },
        });
        await tx.notification.update({
          where: { id: message.notificationId },
          data: { status: "SENT", sentAt: now },
        });
      });
      processed += 1;
    }
    return { processed };
  }

  async enqueueReminders() {
    const env = getEnv();
    const now = this.clock();
    const windowEnd = new Date(now.getTime() + env.REMINDER_LEAD_MINUTES * 60_000);
    const upcoming = await this.db.appointment.findMany({
      where: {
        status: "CONFIRMED",
        attendanceConfirmedAt: null,
        startsAt: { gt: now, lte: windowEnd },
      },
      include: { patient: true, doctor: { include: { user: true } }, department: true },
    });
    let created = 0;
    for (const appointment of upcoming) {
      if (!appointment.patient.userId) continue;
      const reminders = await this.db.notification.findMany({
        where: { userId: appointment.patient.userId, templateKey: "appointment-reminder" },
        select: { payload: true },
      });
      if (
        reminders.some(
          (row) => (row.payload as { appointmentId?: string }).appointmentId === appointment.id,
        )
      ) {
        continue;
      }
      await this.db.notification.create({
        data: {
          userId: appointment.patient.userId,
          channel: "IN_APP",
          templateKey: "appointment-reminder",
          payload: {
            appointmentId: appointment.id,
            startsAt: appointment.startsAt.toISOString(),
            doctorName: appointment.doctor.user.displayName,
            departmentName: appointment.department.name,
          },
          outbox: { create: { topic: "notification.send", payload: { appointmentId: appointment.id } } },
        },
      });
      created += 1;
    }
    return { created };
  }
}
