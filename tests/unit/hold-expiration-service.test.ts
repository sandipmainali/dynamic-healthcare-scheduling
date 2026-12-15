import { describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@/src/generated/prisma/client";
import { expireStaleHolds } from "@/src/server/services/hold-expiration-service";

const expiredAt = new Date("2030-01-07T10:00:00.000Z");
const staleAppointment = {
  id: "11111111-1111-4111-8111-111111111111",
  status: "PENDING_PAYMENT",
  doctorId: "44444444-4444-4444-8444-444444444444",
  startsAt: new Date("2030-01-08T05:00:00.000Z"),
  doctor: { consultationTimezone: "Asia/Kathmandu" },
};

function expirationDb(updateCount: number) {
  const tx = {
    appointment: { updateMany: vi.fn().mockResolvedValue({ count: updateCount }) },
    appointmentStatusHistory: { create: vi.fn().mockResolvedValue({}) },
  };
  const db = {
    appointment: { findMany: vi.fn().mockResolvedValue([staleAppointment]) },
    $transaction: vi.fn((callback: (transaction: typeof tx) => Promise<unknown>) => callback(tx)),
  };
  return { db, tx };
}

describe("expired booking hold release", () => {
  it("conditionally expires the hold and records status history", async () => {
    const { db, tx } = expirationDb(1);

    await expect(
      expireStaleHolds(db as unknown as PrismaClient, expiredAt, staleAppointment.doctorId, false),
    ).resolves.toBe(1);

    expect(db.appointment.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        doctorId: staleAppointment.doctorId,
        status: { in: ["HELD", "PENDING_PAYMENT"] },
        holdExpiresAt: { lte: expiredAt },
      }),
      take: 100,
    }));
    expect(tx.appointment.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ id: staleAppointment.id, holdExpiresAt: { lte: expiredAt } }),
      data: expect.objectContaining({ status: "EXPIRED" }),
    }));
    expect(tx.appointmentStatusHistory.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        appointmentId: staleAppointment.id,
        fromStatus: "PENDING_PAYMENT",
        toStatus: "EXPIRED",
        actorType: "SYSTEM",
      }),
    });
  });

  it("does not rewrite a hold changed concurrently", async () => {
    const { db, tx } = expirationDb(0);

    await expect(
      expireStaleHolds(db as unknown as PrismaClient, expiredAt, staleAppointment.doctorId, false),
    ).resolves.toBe(0);
    expect(tx.appointmentStatusHistory.create).not.toHaveBeenCalled();
  });
});
