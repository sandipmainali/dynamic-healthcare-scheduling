import { describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@/src/generated/prisma/client";
import { wallTimeToDate } from "@/src/server/lib/wall-time";
import { AvailabilityService } from "@/src/server/services/availability-service";
import { resolveAppointmentDuration } from "@/src/server/services/duration-estimator";

const doctorId = "44444444-4444-4444-8444-444444444444";
const patientDateOfBirth = new Date("1962-01-07T00:00:00.000Z");
const appointmentDate = "2030-01-07";

function schedulingDb() {
  return {
    doctor: {
      findFirst: vi.fn().mockResolvedValue({
        active: true,
        clinicalStatus: "AVAILABLE",
        statusUntil: null,
        consultationTimezone: "Asia/Kathmandu",
        defaultDurationMinutes: 15,
      }),
    },
    availabilityRule: {
      findMany: vi.fn().mockResolvedValue([
        {
          startLocalTime: wallTimeToDate("10:00"),
          endLocalTime: wallTimeToDate("11:00"),
          slotIntervalMinutes: 15,
        },
      ]),
    },
    appointment: { findMany: vi.fn().mockResolvedValue([]) },
    scheduleBlock: { findMany: vi.fn().mockResolvedValue([]) },
    waitlistEntry: { findMany: vi.fn().mockResolvedValue([]) },
    visitTypeDuration: { findUnique: vi.fn().mockResolvedValue(null) },
  };
}

describe("shared appointment duration resolution", () => {
  it("uses the same 30-minute estimate for a 68-year-old during availability and booking", async () => {
    const db = schedulingDb();
    const options = {
      doctorId,
      visitType: "FOLLOW_UP" as const,
      defaultDurationMinutes: 15,
      patientDateOfBirth,
      appointmentDate,
    };

    const bookingDuration = await resolveAppointmentDuration(
      db as unknown as PrismaClient,
      options,
    );
    const slots = await new AvailabilityService(
      db as unknown as PrismaClient,
      undefined,
      () => new Date("2030-01-06T00:00:00.000Z"),
    ).listSlots(doctorId, appointmentDate, options.visitType, {
      patientDateOfBirth,
    });

    expect(bookingDuration).toBe(30);
    expect(slots[0]).toMatchObject({
      startsAt: new Date("2030-01-07T04:15:00.000Z"),
      endsAt: new Date("2030-01-07T04:45:00.000Z"),
      estimatedMinutes: bookingDuration,
    });
  });

  it("applies the senior adjustment after the configured base-duration cap", async () => {
    const db = schedulingDb();
    vi.mocked(db.visitTypeDuration.findUnique).mockResolvedValue({
      id: "duration-id",
      doctorId,
      visitType: "FOLLOW_UP",
      minMinutes: 10,
      maxMinutes: 20,
      defaultMinutes: 15,
    });

    await expect(
      resolveAppointmentDuration(db as unknown as PrismaClient, {
        doctorId,
        visitType: "FOLLOW_UP",
        defaultDurationMinutes: 15,
        patientDateOfBirth,
        appointmentDate,
      }),
    ).resolves.toBe(30);
  });
});
