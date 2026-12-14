import { afterAll, afterEach, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { BookingConflictError } from "@/src/server/errors";
import { BookingService, isExclusionConstraintViolation } from "@/src/server/services/booking-service";
import { prisma } from "@/src/server/db";

const ids = {
  patient: "33333333-3333-4333-8333-333333333333",
  doctor: "44444444-4444-4444-8444-444444444444",
  department: "55555555-5555-4555-8555-555555555555",
};

const service = new BookingService(prisma, () => new Date("2029-12-01T00:00:00.000Z"));
const requestIds: string[] = [];
const input = () => ({
  requestId: (() => {
    const id = randomUUID();
    requestIds.push(id);
    return id;
  })(),
  patientId: ids.patient,
  doctorId: ids.doctor,
  departmentId: ids.department,
  startsAt: new Date("2030-01-14T05:40:00.000Z"),
  visitType: "NEW" as const,
});

describe.runIf(Boolean(process.env.DATABASE_URL) && process.env.RUN_BOOKING_INTEGRATION_TESTS === "1")("BookingService", () => {
  afterEach(async () => {
    if (!requestIds.length) return;
    await prisma.appointment.deleteMany({ where: { requestId: { in: [...requestIds] } } });
    requestIds.length = 0;
  });
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("accepts one of two concurrent overlapping reservations with different start times", async () => {
    const first = input();
    const second = { ...input(), startsAt: new Date(first.startsAt.getTime() + 15 * 60_000) };
    const results = await Promise.allSettled([service.create(first), service.create(second)]);
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    const rejected = results.filter((result): result is PromiseRejectedResult => result.status === "rejected");
    expect(rejected).toHaveLength(1);
    expect(rejected[0].reason).toMatchObject({ status: 409, code: "BOOKING_CONFLICT" });
  });

  it("replays an idempotency key only for the patient who created the booking", async () => {
    const originalInput = { ...input(), startsAt: new Date("2030-01-16T05:40:00.000Z") };
    const created = await service.create(originalInput);
    const replay = await service.create(originalInput);

    expect(replay.id).toBe(created.id);
    await expect(
      service.create({ ...originalInput, patientId: "66666666-6666-4666-8666-666666666666" }),
    ).rejects.toMatchObject({ status: 409, code: "IDEMPOTENCY_KEY_REUSED" });

    await prisma.appointment.deleteMany({ where: { id: created.id } });
  });

  it("rejects an appointment overlapping an existing allocation", async () => {
    const original = input();
    await service.create(original);
    await expect(
      service.create({ ...input(), startsAt: new Date(original.startsAt.getTime() + 5 * 60_000) }),
    ).rejects.toBeInstanceOf(BookingConflictError);
  });

  it("enforces the PostgreSQL exclusion constraint for writes outside BookingService", async () => {
    const original = input();
    const reserved = await service.create(original);
    const rawRequestId = randomUUID();
    requestIds.push(rawRequestId);
    let overlapError: unknown;
    try {
      await prisma.appointment.create({
        data: {
          publicReference: `APT-${rawRequestId.replaceAll("-", "").slice(0, 12).toUpperCase()}`,
          requestId: rawRequestId,
          patientId: ids.patient,
          doctorId: ids.doctor,
          departmentId: ids.department,
          visitType: "NEW",
          startsAt: new Date(reserved.startsAt.getTime() + 5 * 60_000),
          endsAt: new Date(reserved.startsAt.getTime() + 35 * 60_000),
          estimatedMinutes: 30,
          status: "HELD",
          holdExpiresAt: new Date("2030-01-14T06:30:00.000Z"),
        },
      });
    } catch (error) {
      overlapError = error;
    }
    expect(isExclusionConstraintViolation(overlapError)).toBe(true);
  });

  it("rejects an appointment that does not fit the doctor's working hours", async () => {
    await expect(service.create({ ...input(), startsAt: new Date("2030-01-14T10:15:00.000Z") })).rejects.toMatchObject({
      code: "SLOT_NOT_AVAILABLE",
    });
  });

  it("rejects a second active booking for the same patient and doctor on the same calendar day", async () => {
    const existing = input();
    await service.create(existing);
    await expect(
      service.create({ ...input(), startsAt: new Date(existing.startsAt.getTime() + 3 * 60 * 60_000) }),
    ).rejects.toMatchObject({ code: "DUPLICATE_SAME_DAY_BOOKING" });
  });

  it("still allows the same patient and doctor to book a different day", async () => {
    const appointment = await service.create({ ...input(), startsAt: new Date("2030-01-15T05:40:00.000Z") });
    expect(appointment.status).toBe("HELD");
  });
});
