import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@/src/generated/prisma/client";

const mocks = vi.hoisted(() => ({ sendEmail: vi.fn() }));
vi.mock("@/src/server/services/notification-email", () => ({
  sendNotificationEmail: mocks.sendEmail,
}));

import { OutboxService } from "@/src/server/services/outbox-service";

const now = new Date("2030-01-07T00:00:00.000Z");
const message = {
  id: "11111111-1111-4111-8111-111111111111",
  notificationId: "22222222-2222-4222-8222-222222222222",
  status: "PROCESSING",
  attemptCount: 1,
  notification: {
    templateKey: "waitlist-slot-available",
    payload: { offeredStartsAt: "2030-01-08T03:00:00.000Z" },
    user: { email: "patient@example.test", displayName: "Patient" },
  },
};

function createHarness() {
  const tx = {
    $queryRaw: vi.fn().mockResolvedValue([{ id: message.id }]),
    outboxMessage: {
      findMany: vi.fn()
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([message]),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
    notification: {
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      update: vi.fn().mockResolvedValue({}),
    },
  };
  const db = {
    $transaction: vi.fn((callback: (transaction: typeof tx) => Promise<unknown>) => callback(tx)),
  };
  return { db, tx };
}

beforeEach(() => {
  mocks.sendEmail.mockReset().mockResolvedValue(undefined);
});

describe("outbox email delivery", () => {
  it("claims messages, sends email, and acknowledges only after provider success", async () => {
    const { db, tx } = createHarness();

    await expect(new OutboxService(db as unknown as PrismaClient, () => now).processPending()).resolves.toEqual({
      processed: 1,
      failed: 0,
    });

    expect(tx.$queryRaw).toHaveBeenCalledOnce();
    expect(mocks.sendEmail).toHaveBeenCalledWith({
      email: message.notification.user.email,
      displayName: message.notification.user.displayName,
      templateKey: message.notification.templateKey,
      payload: message.notification.payload,
    });
    expect(tx.outboxMessage.updateMany).toHaveBeenLastCalledWith(expect.objectContaining({
      data: { status: "SENT", lockedAt: null, lastError: null },
    }));
    expect(tx.notification.update).toHaveBeenCalledWith(expect.objectContaining({
      data: { status: "SENT", sentAt: now },
    }));
  });

  it("retries provider errors with backoff instead of marking them sent", async () => {
    const { db, tx } = createHarness();
    mocks.sendEmail.mockRejectedValue(new Error("Brevo email delivery failed with HTTP 503"));

    await expect(new OutboxService(db as unknown as PrismaClient, () => now).processPending()).resolves.toEqual({
      processed: 0,
      failed: 1,
    });

    expect(tx.outboxMessage.updateMany).toHaveBeenLastCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        status: "PENDING",
        availableAt: new Date(now.getTime() + 30_000),
        lockedAt: null,
        lastError: "Brevo email delivery failed with HTTP 503",
      }),
    }));
    expect(tx.notification.update).toHaveBeenCalledWith(expect.objectContaining({ data: { status: "PENDING" } }));
  });
});
