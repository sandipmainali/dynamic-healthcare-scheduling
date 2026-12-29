import { afterEach, describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@/src/generated/prisma/client";
import { ReceptionService } from "@/src/server/services/reception-service";

const appointmentId = "11111111-1111-4111-8111-111111111111";
const actorUserId = "22222222-2222-4222-8222-222222222222";
const now = new Date("2030-01-07T10:16:00.000Z");
const endsAt = new Date("2030-01-07T10:00:00.000Z");

function createHarness(overrides: { status?: string; checkedInAt?: Date | null; appointmentEndsAt?: Date } = {}) {
  const appointment = {
    id: appointmentId,
    status: overrides.status ?? "CONFIRMED",
    checkedInAt: overrides.checkedInAt ?? null,
    endsAt: overrides.appointmentEndsAt ?? endsAt,
    patient: { userId: "33333333-3333-4333-8333-333333333333" },
  };
  const tx = {
    $queryRaw: vi.fn().mockResolvedValue([{ id: appointmentId }]),
    appointment: {
      findUnique: vi.fn().mockResolvedValue(appointment),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
    appointmentStatusHistory: { create: vi.fn().mockResolvedValue({}) },
    notification: { create: vi.fn().mockResolvedValue({}) },
  };
  const db = {
    appointment: { findMany: vi.fn().mockResolvedValue([]) },
    $transaction: vi.fn((callback: (transaction: typeof tx) => Promise<unknown>) => callback(tx)),
  };
  return { appointment, db, tx };
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("reception no-show review", () => {
  it("lists only confirmed, unchecked-in appointments past the configured end-time grace", async () => {
    vi.stubEnv("DATABASE_URL", "postgresql://test:test@localhost:5432/test");
    vi.stubEnv("NO_SHOW_GRACE_MINUTES", "15");
    const { db } = createHarness();

    await new ReceptionService(db as unknown as PrismaClient, () => now).listNoShowReviews();

    expect(db.appointment.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        status: "CONFIRMED",
        checkedInAt: null,
        endsAt: { lte: new Date("2030-01-07T10:01:00.000Z") },
      },
    }));
  });

  it("records receptionist confirmation and queues a patient notification without changing payment records", async () => {
    vi.stubEnv("DATABASE_URL", "postgresql://test:test@localhost:5432/test");
    vi.stubEnv("NO_SHOW_GRACE_MINUTES", "15");
    const { db, tx } = createHarness();

    await expect(
      new ReceptionService(db as unknown as PrismaClient, () => now).markNoShow(appointmentId, actorUserId),
    ).resolves.toEqual({ id: appointmentId, status: "NO_SHOW", alreadyMarked: false });

    expect(tx.appointment.updateMany).toHaveBeenCalledWith({
      where: {
        id: appointmentId,
        status: "CONFIRMED",
        checkedInAt: null,
        endsAt: { lte: new Date("2030-01-07T10:01:00.000Z") },
      },
      data: { status: "NO_SHOW", version: { increment: 1 } },
    });
    expect(tx.appointmentStatusHistory.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        appointmentId,
        fromStatus: "CONFIRMED",
        toStatus: "NO_SHOW",
        actorUserId,
        actorType: "USER",
        occurredAt: now,
      }),
    });
    expect(tx.notification.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: "33333333-3333-4333-8333-333333333333",
        templateKey: "appointment-no-show",
        outbox: { create: { topic: "notification.send", payload: { appointmentId } } },
      }),
    });
  });

  it("rejects early review and check-in or lifecycle changes", async () => {
    vi.stubEnv("DATABASE_URL", "postgresql://test:test@localhost:5432/test");
    vi.stubEnv("NO_SHOW_GRACE_MINUTES", "15");
    const tooEarly = createHarness({ appointmentEndsAt: new Date("2030-01-07T10:02:00.000Z") });
    await expect(
      new ReceptionService(tooEarly.db as unknown as PrismaClient, () => now).markNoShow(appointmentId, actorUserId),
    ).rejects.toThrow("grace period has not elapsed");

    const checkedIn = createHarness({ checkedInAt: new Date("2030-01-07T09:55:00.000Z") });
    await expect(
      new ReceptionService(checkedIn.db as unknown as PrismaClient, () => now).markNoShow(appointmentId, actorUserId),
    ).rejects.toThrow("without a recorded check-in");
    expect(checkedIn.tx.appointment.updateMany).not.toHaveBeenCalled();
  });

  it("treats a repeated no-show confirmation as idempotent", async () => {
    vi.stubEnv("DATABASE_URL", "postgresql://test:test@localhost:5432/test");
    vi.stubEnv("NO_SHOW_GRACE_MINUTES", "15");
    const { db, tx } = createHarness({ status: "NO_SHOW" });

    await expect(
      new ReceptionService(db as unknown as PrismaClient, () => now).markNoShow(appointmentId, actorUserId),
    ).resolves.toEqual({ id: appointmentId, status: "NO_SHOW", alreadyMarked: true });

    expect(tx.appointmentStatusHistory.create).not.toHaveBeenCalled();
    expect(tx.notification.create).not.toHaveBeenCalled();
  });
});
