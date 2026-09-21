import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { BookingConflictError } from "@/src/server/errors";
import { BookingService } from "@/src/server/services/booking-service";
import { prisma } from "@/src/server/db";

const ids = {
  patient: "33333333-3333-4333-8333-333333333333",
  doctor: "44444444-4444-4444-8444-444444444444",
  department: "55555555-5555-4555-8555-555555555555",
};

const service = new BookingService(prisma, () => new Date("2029-12-01T00:00:00.000Z"));
const input = () => ({
  requestId: randomUUID(),
  patientId: ids.patient,
  doctorId: ids.doctor,
  departmentId: ids.department,
  startsAt: new Date("2030-01-14T05:40:00.000Z"),
  estimatedMinutes: 25,
  visitType: "NEW" as const,
});

describe.runIf(Boolean(process.env.DATABASE_URL))("BookingService", () => {
  beforeAll(async () => {
    await prisma.appointment.deleteMany({ where: { doctorId: ids.doctor, startsAt: input().startsAt } });
  });
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("accepts exactly one concurrent reservation for the same doctor and period", async () => {
    const first = input();
    const second = { ...input(), startsAt: first.startsAt };
    const results = await Promise.allSettled([service.create(first), service.create(second)]);
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    expect(results.filter((result) => result.status === "rejected")).toHaveLength(1);
  });

  it("rejects an appointment overlapping an existing allocation", async () => {
    await expect(service.create({ ...input(), startsAt: new Date("2030-01-14T05:45:00.000Z") })).rejects.toBeInstanceOf(
      BookingConflictError,
    );
  });

  it("rejects a second active booking for the same patient and doctor on the same calendar day", async () => {
    // The first `it` above already holds an appointment for ids.patient/ids.doctor at
    // 2030-01-14T05:40Z. A different, non-overlapping time later the same local day must still
    // be rejected — one active visit per doctor per day per patient.
    await expect(
      service.create({ ...input(), startsAt: new Date("2030-01-14T10:00:00.000Z"), estimatedMinutes: 20 }),
    ).rejects.toMatchObject({ code: "DUPLICATE_SAME_DAY_BOOKING" });
  });

  it("still allows the same patient and doctor to book a different day", async () => {
    const appointment = await service.create({ ...input(), startsAt: new Date("2030-01-15T05:40:00.000Z") });
    expect(appointment.status).toBe("HELD");
    await prisma.appointment.deleteMany({ where: { id: appointment.id } });
  });
});
