import type { PrismaClient } from "@/src/generated/prisma/client";
import { getEnv } from "@/src/server/env";
import { sendNotificationEmail } from "@/src/server/services/notification-email";

const OUTBOX_MAX_ATTEMPTS = 8;
const OUTBOX_LOCK_TTL_MS = 5 * 60_000;

function retryDelayMs(attemptCount: number) {
  return Math.min(60 * 60_000, 30_000 * 2 ** Math.max(0, attemptCount - 1));
}

export class OutboxService {
  constructor(
    private readonly db: PrismaClient,
    private readonly clock: () => Date = () => new Date(),
  ) {}

  async processPending(limit = 50) {
    const now = this.clock();
    const messages = await this.db.$transaction(async (tx) => {
      const staleBefore = new Date(now.getTime() - OUTBOX_LOCK_TTL_MS);
      const stale = await tx.outboxMessage.findMany({
        where: { status: "PROCESSING", lockedAt: { lt: staleBefore } },
        select: { id: true, notificationId: true },
        take: limit,
      });
      for (const message of stale) {
        const recovered = await tx.outboxMessage.updateMany({
          where: { id: message.id, status: "PROCESSING", lockedAt: { lt: staleBefore } },
          data: { status: "PENDING", availableAt: now, lockedAt: null },
        });
        if (recovered.count) {
          await tx.notification.update({
            where: { id: message.notificationId },
            data: { status: "PENDING" },
          });
        }
      }

      const due = await tx.$queryRaw<{ id: string }[]>`
        SELECT id
        FROM outbox_messages
        WHERE status = 'PENDING' AND available_at <= ${now}
        ORDER BY available_at ASC
        LIMIT ${limit}
        FOR UPDATE SKIP LOCKED
      `;
      const ids = due.map((row) => row.id);
      if (!ids.length) return [];

      await tx.outboxMessage.updateMany({
        where: { id: { in: ids }, status: "PENDING" },
        data: { status: "PROCESSING", attemptCount: { increment: 1 }, lockedAt: now },
      });
      await tx.notification.updateMany({
        where: { outbox: { id: { in: ids } } },
        data: { status: "PROCESSING" },
      });
      return tx.outboxMessage.findMany({
        where: { id: { in: ids }, status: "PROCESSING", lockedAt: now },
        include: { notification: { include: { user: true } } },
      });
    });
    let processed = 0;
    let failed = 0;
    for (const message of messages) {
      try {
        await sendNotificationEmail({
          email: message.notification.user.email,
          displayName: message.notification.user.displayName,
          templateKey: message.notification.templateKey,
          payload: message.notification.payload as Record<string, unknown>,
        });
      } catch (error) {
        const attemptCount = message.attemptCount;
        const deadLetter = attemptCount >= OUTBOX_MAX_ATTEMPTS;
        const nextAttemptAt = new Date(now.getTime() + retryDelayMs(attemptCount));
        const lastError = error instanceof Error ? error.message.slice(0, 1000) : "Unknown email delivery error";
        await this.db.$transaction(async (tx) => {
          const updated = await tx.outboxMessage.updateMany({
            where: { id: message.id, status: "PROCESSING", lockedAt: now },
            data: {
              status: deadLetter ? "DEAD_LETTER" : "PENDING",
              availableAt: nextAttemptAt,
              lockedAt: null,
              lastError,
            },
          });
          if (updated.count) {
            await tx.notification.update({
              where: { id: message.notificationId },
              data: { status: deadLetter ? "DEAD_LETTER" : "PENDING" },
            });
          }
        });
        failed += 1;
        continue;
      }

      await this.db.$transaction(async (tx) => {
        const updated = await tx.outboxMessage.updateMany({
          where: { id: message.id, status: "PROCESSING", lockedAt: now },
          data: { status: "SENT", lockedAt: null, lastError: null },
        });
        if (updated.count) {
          await tx.notification.update({
            where: { id: message.notificationId },
            data: { status: "SENT", sentAt: now },
          });
          processed += 1;
        }
      });
    }
    return { processed, failed };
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
