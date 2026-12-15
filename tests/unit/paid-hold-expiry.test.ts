import { afterEach, describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@/src/generated/prisma/client";
import { BookingService } from "@/src/server/services/booking-service";
import { WaitlistService } from "@/src/server/services/waitlist-service";

const appointmentId = "11111111-1111-4111-8111-111111111111";
const doctorId = "44444444-4444-4444-8444-444444444444";
const paymentId = "22222222-2222-4222-8222-222222222222";
const now = new Date("2030-01-07T10:00:00.000Z");

function makeFixture(holdExpiresAt: Date) {
  const appointment = {
    id: appointmentId,
    doctorId,
    status: "PENDING_PAYMENT",
    holdExpiresAt,
    startsAt: new Date("2030-01-08T05:00:00.000Z"),
    priority: "ROUTINE",
    patient: { userId: "33333333-3333-4333-8333-333333333333" },
    doctor: { consultationTimezone: "Asia/Kathmandu" },
  };
  const payment = { id: paymentId, status: "PENDING", provider: "STRIPE", appointmentId, appointment };
  const tx = {
    payment: {
      findUniqueOrThrow: vi.fn()
        .mockResolvedValueOnce({ appointmentId })
        .mockResolvedValueOnce(payment),
      update: vi.fn().mockResolvedValue({ ...payment, status: "PAID", appointment }),
    },
    appointment: {
      update: vi.fn().mockResolvedValue({ ...appointment, status: "EXPIRED" }),
      findUniqueOrThrow: vi.fn().mockResolvedValue({ ...appointment, status: "EXPIRED" }),
    },
    appointmentStatusHistory: { create: vi.fn().mockResolvedValue({}) },
    auditLog: { create: vi.fn().mockResolvedValue({}) },
    queueEntry: { upsert: vi.fn() },
    notification: { create: vi.fn().mockResolvedValue({}) },
    $queryRaw: vi.fn(),
  };
  const db = {
    $transaction: vi.fn((callback: (transaction: typeof tx) => Promise<unknown>) => callback(tx)),
  };
  return { appointment, payment, tx, db };
}

afterEach(() => vi.restoreAllMocks());

describe("paid settlement after hold expiry", () => {
  it("keeps the payment record but expires the appointment instead of confirming it", async () => {
    const notifyNext = vi.spyOn(WaitlistService.prototype, "notifyNext").mockResolvedValue(null);
    const { tx, db } = makeFixture(new Date(now.getTime() - 1));
    const service = new BookingService(db as unknown as PrismaClient, () => now);

    const appointment = await service.confirmPaidAppointment(paymentId);

    expect(appointment.status).toBe("EXPIRED");
    expect(tx.appointment.update).toHaveBeenCalledWith(expect.objectContaining({
      data: { status: "EXPIRED", version: { increment: 1 } },
    }));
    expect(tx.appointmentStatusHistory.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ fromStatus: "PENDING_PAYMENT", toStatus: "EXPIRED" }),
    });
    expect(tx.auditLog.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ action: "payment.settled_after_appointment_closed" }),
    }));
    expect(tx.queueEntry.upsert).not.toHaveBeenCalled();
    expect(notifyNext).toHaveBeenCalledWith(doctorId, new Date("2030-01-08T00:00:00.000Z"));
  });
});
