import { afterEach, describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@/src/generated/prisma/client";
import { WaitlistService } from "@/src/server/services/waitlist-service";

const doctorId = "44444444-4444-4444-8444-444444444444";
const patientId = "33333333-3333-4333-8333-333333333333";
const appointmentId = "11111111-1111-4111-8111-111111111111";
const now = new Date("2030-01-07T00:00:00.000Z");

afterEach(() => vi.restoreAllMocks());

describe("waitlist promotion", () => {
  it("checks for an earlier slot immediately after a patient joins", async () => {
    const preferredDate = new Date("2030-01-07T00:00:00.000Z");
    const appointment = {
      id: appointmentId,
      patientId,
      doctorId,
      departmentId: "55555555-5555-4555-8555-555555555555",
      visitType: "NEW",
      priority: "ROUTINE",
      status: "CONFIRMED",
      startsAt: new Date("2030-01-08T08:00:00.000Z"),
      doctor: { consultationTimezone: "Asia/Kathmandu" },
    };
    const entry = {
      id: "66666666-6666-4666-8666-666666666666",
      doctorId,
      preferredDate,
      currentAppointmentId: appointmentId,
      status: "WAITING",
    };
    const tx = {
      $queryRaw: vi.fn(),
      appointment: { findFirst: vi.fn().mockResolvedValue(appointment) },
      waitlistEntry: {
        findFirst: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockResolvedValue(entry),
      },
    };
    const db = {
      doctor: { findUnique: vi.fn().mockResolvedValue({ consultationTimezone: "Asia/Kathmandu" }) },
      appointment: {
        findFirst: vi.fn().mockResolvedValue({ doctorId }),
        findUnique: vi.fn().mockResolvedValue({ status: "CONFIRMED", startsAt: appointment.startsAt }),
      },
      $transaction: vi.fn((callback: (transaction: typeof tx) => Promise<unknown>) => callback(tx)),
      waitlistEntry: { findUniqueOrThrow: vi.fn().mockResolvedValue({ ...entry, status: "NOTIFIED" }) },
    };
    const notifyNext = vi.spyOn(WaitlistService.prototype, "notifyNext").mockResolvedValue(null);
    const service = new WaitlistService(db as unknown as PrismaClient, () => now);

    const result = await service.join({
      patientId,
      doctorId,
      departmentId: appointment.departmentId,
      visitType: "NEW",
      preferredDate: "2030-01-07",
      currentAppointmentId: appointmentId,
    });

    expect(notifyNext.mock.calls.map(([, date]) => date.toISOString())).toEqual([
      preferredDate.toISOString(),
      "2030-01-08T00:00:00.000Z",
    ]);
    expect(result.status).toBe("NOTIFIED");
  });

  it("rechecks affected dates when availability is added", async () => {
    const candidates = [
      {
        id: "77777777-7777-4777-8777-777777777777",
        preferredDate: new Date("2030-01-07T00:00:00.000Z"),
        currentAppointmentId: appointmentId,
        currentAppointment: {
          status: "CONFIRMED",
          startsAt: new Date("2030-01-08T08:00:00.000Z"),
        },
      },
      {
        id: "88888888-8888-4888-8888-888888888888",
        preferredDate: new Date("2030-01-15T00:00:00.000Z"),
        currentAppointmentId: null,
        currentAppointment: null,
      },
    ];
    const db = {
      doctor: { findUnique: vi.fn().mockResolvedValue({ consultationTimezone: "Asia/Kathmandu" }) },
      waitlistEntry: { findMany: vi.fn().mockResolvedValue(candidates) },
    };
    const notifyNext = vi.spyOn(WaitlistService.prototype, "notifyNext").mockResolvedValue(null);
    const service = new WaitlistService(db as unknown as PrismaClient, () => now);

    await service.notifyForAvailabilityRules(doctorId, [
      { dayOfWeek: 2, effectiveFrom: new Date("2030-01-07T00:00:00.000Z"), effectiveTo: null },
    ]);

    expect(notifyNext.mock.calls.map(([, date]) => date.toISOString())).toEqual([
      "2030-01-08T00:00:00.000Z",
      "2030-01-15T00:00:00.000Z",
    ]);
  });
});
