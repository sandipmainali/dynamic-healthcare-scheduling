import { afterEach, describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@/src/generated/prisma/client";
import { AvailabilityService, type AvailableSlot } from "@/src/server/services/availability-service";
import { BookingService } from "@/src/server/services/booking-service";
import { DomainError } from "@/src/server/errors";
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
      doctor: { findUnique: vi.fn().mockResolvedValue({ consultationTimezone: "Asia/Kathmandu" }) },
      waitlistEntry: {
        findFirst: vi.fn().mockResolvedValue(null),
        count: vi.fn().mockResolvedValue(0),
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
    const tx = {
      $queryRaw: vi.fn(),
      doctor: {
        findUnique: vi.fn().mockResolvedValue({ consultationTimezone: "Asia/Kathmandu" }),
      },
      waitlistEntry: { findMany: vi.fn().mockResolvedValue(candidates) },
      patient: { findUnique: vi.fn().mockResolvedValue(null) },
      appointment: { findFirst: vi.fn().mockResolvedValue(null) },
    };
    const db = {
      $transaction: vi.fn((callback: (transaction: typeof tx) => Promise<unknown>) => callback(tx)),
      doctor: {
        findUnique: vi.fn().mockResolvedValue({ consultationTimezone: "Asia/Kathmandu" }),
      },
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

  it("rechecks every doctor-local date when a one-off schedule block is removed", async () => {
    const db = {
      doctor: { findUnique: vi.fn().mockResolvedValue({ consultationTimezone: "Asia/Kathmandu" }) },
    };
    const notifyNext = vi.spyOn(WaitlistService.prototype, "notifyNext").mockResolvedValue(null);
    const service = new WaitlistService(db as unknown as PrismaClient, () => now);

    await service.notifyForOpenPeriod(
      doctorId,
      new Date("2030-01-07T17:45:00.000Z"),
      new Date("2030-01-07T18:45:00.000Z"),
    );

    expect(notifyNext.mock.calls.map(([, date]) => date.toISOString())).toEqual([
      "2030-01-07T00:00:00.000Z",
      "2030-01-08T00:00:00.000Z",
    ]);
  });
});

describe("waitlist join safeguards", () => {
  function createJoinHarness(options: {
    activeCount?: number;
    existingSameRequest?: object | null;
    existingForDate?: object | null;
    slots?: AvailableSlot[];
  } = {}) {
    const createdEntry = {
      id: "99999999-9999-4999-8999-999999999999",
      status: "WAITING",
      currentAppointmentId: null,
      doctorId,
      preferredDate: new Date("2030-01-07T00:00:00.000Z"),
    };
    const tx = {
      $queryRaw: vi.fn().mockResolvedValue([]),
      appointment: { findFirst: vi.fn().mockResolvedValue(null) },
      doctor: { findFirst: vi.fn().mockResolvedValue({ id: doctorId, consultationTimezone: "Asia/Kathmandu" }) },
      waitlistEntry: {
        findFirst: vi.fn()
          .mockResolvedValueOnce(options.existingSameRequest ?? null)
          .mockResolvedValueOnce(options.existingForDate ?? null),
        count: vi.fn().mockResolvedValue(options.activeCount ?? 0),
        create: vi.fn().mockResolvedValue(createdEntry),
      },
    };
    const db = {
      $transaction: vi.fn((callback: (transaction: typeof tx) => Promise<unknown>) => callback(tx)),
      waitlistEntry: { findUniqueOrThrow: vi.fn().mockResolvedValue(createdEntry) },
    };
    const listSlots = vi.spyOn(AvailabilityService.prototype, "listSlots").mockResolvedValue(options.slots ?? []);
    const notifyNext = vi.spyOn(WaitlistService.prototype, "notifyNext").mockResolvedValue(null);
    return { db, tx, listSlots, notifyNext, createdEntry };
  }

  const input = {
    patientId,
    doctorId,
    departmentId: "55555555-5555-4555-8555-555555555555",
    visitType: "NEW" as const,
    preferredDate: "2030-01-07",
  };

  it("rejects joining when a regular appointment slot is available", async () => {
    const slot = {
      doctorId,
      startsAt: new Date("2030-01-07T08:00:00.000Z"),
      endsAt: new Date("2030-01-07T08:25:00.000Z"),
      estimatedMinutes: 25,
    };
    const { db, tx, listSlots } = createJoinHarness({ slots: [slot] });

    await expect(new WaitlistService(db as unknown as PrismaClient, () => now).join(input)).rejects.toMatchObject({
      status: 409,
      code: "WAITLIST_SLOTS_AVAILABLE",
    });

    expect(listSlots).toHaveBeenCalledWith(doctorId, input.preferredDate, input.visitType);
    expect(tx.waitlistEntry.create).not.toHaveBeenCalled();
    expect(tx.$queryRaw).toHaveBeenCalledTimes(2);
  });

  it("rejects joining when the patient already has an active same-day appointment", async () => {
    const { db, tx, listSlots } = createJoinHarness();
    tx.appointment.findFirst.mockResolvedValue({ id: appointmentId });

    await expect(new WaitlistService(db as unknown as PrismaClient, () => now).join(input)).rejects.toMatchObject({
      status: 409,
      code: "DUPLICATE_SAME_DAY_BOOKING",
    });

    expect(tx.appointment.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ patientId, doctorId, status: { in: expect.any(Array) } }),
    }));
    expect(listSlots).not.toHaveBeenCalled();
    expect(tx.waitlistEntry.create).not.toHaveBeenCalled();
  });

  it("rejects another visit type for an already-active doctor/date request", async () => {
    const { db, tx, listSlots } = createJoinHarness({
      existingForDate: { id: "existing", visitType: "FOLLOW_UP", currentAppointmentId: null },
    });

    await expect(new WaitlistService(db as unknown as PrismaClient, () => now).join(input)).rejects.toMatchObject({
      status: 409,
      code: "WAITLIST_DUPLICATE",
    });

    expect(listSlots).not.toHaveBeenCalled();
    expect(tx.waitlistEntry.create).not.toHaveBeenCalled();
  });

  it("caps active requests per patient at three", async () => {
    const { db, tx, listSlots } = createJoinHarness({ activeCount: 3 });

    await expect(new WaitlistService(db as unknown as PrismaClient, () => now).join(input)).rejects.toMatchObject({
      status: 409,
      code: "WAITLIST_LIMIT_REACHED",
    });

    expect(listSlots).not.toHaveBeenCalled();
    expect(tx.waitlistEntry.create).not.toHaveBeenCalled();
  });

  it("applies the active-entry cap to earlier-appointment requests", async () => {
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
    const tx = {
      $queryRaw: vi.fn().mockResolvedValue([]),
      appointment: { findFirst: vi.fn().mockResolvedValue(appointment) },
      waitlistEntry: {
        findFirst: vi.fn().mockResolvedValue(null),
        count: vi.fn().mockResolvedValue(3),
        create: vi.fn(),
      },
    };
    const db = {
      appointment: { findFirst: vi.fn().mockResolvedValue({ doctorId }) },
      $transaction: vi.fn((callback: (transaction: typeof tx) => Promise<unknown>) => callback(tx)),
    };

    await expect(
      new WaitlistService(db as unknown as PrismaClient, () => now).join({
        ...input,
        currentAppointmentId: appointmentId,
      }),
    ).rejects.toMatchObject({ status: 409, code: "WAITLIST_LIMIT_REACHED" });

    expect(tx.waitlistEntry.create).not.toHaveBeenCalled();
  });

  it("persists a declined earlier slot and pauses that patient for 24 hours", async () => {
    const offeredStartsAt = new Date("2030-01-07T06:00:00.000Z");
    const entry = {
      id: "99999999-9999-4999-8999-999999999999",
      patientId,
      doctorId,
      preferredDate: new Date("2030-01-07T00:00:00.000Z"),
      currentAppointmentId: appointmentId,
      status: "NOTIFIED",
      offeredStartsAt,
      notifyExpiresAt: new Date(now.getTime() + 10 * 60_000),
    };
    const tx = {
      $queryRaw: vi.fn(),
      waitlistEntry: {
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        findUniqueOrThrow: vi.fn().mockResolvedValue({ ...entry, status: "WAITING" }),
      },
      waitlistDeclinedOffer: { upsert: vi.fn().mockResolvedValue({}) },
    };
    const db = {
      waitlistEntry: { findFirst: vi.fn().mockResolvedValue(entry) },
      doctor: {
        findUnique: vi.fn().mockResolvedValue({ consultationTimezone: "Asia/Kathmandu" }),
        findUniqueOrThrow: vi.fn().mockResolvedValue({ consultationTimezone: "Asia/Kathmandu" }),
      },
      $transaction: vi.fn((callback: (transaction: typeof tx) => Promise<unknown>) => callback(tx)),
    };
    const notifyNext = vi.spyOn(WaitlistService.prototype, "notifyNext").mockResolvedValue(null);

    await new WaitlistService(db as unknown as PrismaClient, () => now).decline(entry.id, patientId);

    expect(tx.waitlistEntry.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      data: {
        status: "WAITING",
        notifyExpiresAt: null,
        notifyAfter: new Date(now.getTime() + 24 * 60 * 60_000),
      },
    }));
    expect(tx.waitlistDeclinedOffer.upsert).toHaveBeenCalledWith({
      where: { waitlistEntryId_startsAt: { waitlistEntryId: entry.id, startsAt: offeredStartsAt } },
      create: { waitlistEntryId: entry.id, startsAt: offeredStartsAt },
      update: {},
    });
    expect(notifyNext).toHaveBeenCalledOnce();
  });

  it("counts an expired earlier offer as ignored and promotes the next eligible patient", async () => {
    const offeredStartsAt = new Date("2030-01-07T06:00:00.000Z");
    const entry = {
      id: "99999999-9999-4999-8999-999999999999",
      patientId,
      doctorId,
      preferredDate: new Date("2030-01-07T00:00:00.000Z"),
      currentAppointmentId: appointmentId,
      status: "NOTIFIED",
      offeredStartsAt,
      notifyExpiresAt: new Date(now.getTime() - 1),
    };
    const tx = {
      $queryRaw: vi.fn(),
      waitlistEntry: {
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        findUniqueOrThrow: vi.fn().mockResolvedValue({ ...entry, status: "WAITING", ignoredOfferCount: 1 }),
      },
    };
    const db = {
      waitlistEntry: {
        findMany: vi.fn().mockResolvedValue([entry]),
        updateMany: vi.fn().mockResolvedValue({ count: 0 }),
      },
      doctor: {
        findUnique: vi.fn().mockResolvedValue({ consultationTimezone: "Asia/Kathmandu" }),
        findUniqueOrThrow: vi.fn().mockResolvedValue({ consultationTimezone: "Asia/Kathmandu" }),
      },
      $transaction: vi.fn((callback: (transaction: typeof tx) => Promise<unknown>) => callback(tx)),
    };
    const notifyNext = vi.spyOn(WaitlistService.prototype, "notifyNext").mockResolvedValue(null);

    await expect(new WaitlistService(db as unknown as PrismaClient, () => now).expireStaleOffers()).resolves.toBe(1);

    expect(tx.waitlistEntry.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      data: {
        status: "WAITING",
        notifyExpiresAt: null,
        ignoredOfferCount: { increment: 1 },
        notifyAfter: null,
      },
    }));
    expect(notifyNext).toHaveBeenCalledWith(doctorId, entry.preferredDate);
  });

  it("releases an offer immediately and advances the queue after a same-day booking conflict", async () => {
    const offeredStartsAt = new Date("2030-01-07T06:00:00.000Z");
    const entry = {
      id: "99999999-9999-4999-8999-999999999999",
      patientId,
      doctorId,
      departmentId: input.departmentId,
      visitType: "NEW",
      priority: "ROUTINE",
      preferredDate: new Date("2030-01-07T00:00:00.000Z"),
      status: "NOTIFIED",
      offeredStartsAt,
      offeredEndsAt: new Date("2030-01-07T06:25:00.000Z"),
      notifyExpiresAt: new Date(now.getTime() + 30 * 60_000),
      currentAppointmentId: null,
    };
    const tx = {
      $queryRaw: vi.fn(),
      waitlistEntry: {
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        findUniqueOrThrow: vi.fn().mockResolvedValue({ ...entry, status: "EXPIRED" }),
      },
    };
    const db = {
      patient: {
        findUnique: vi.fn().mockResolvedValue({
          givenName: "Patient",
          familyName: "Example",
          dateOfBirth: new Date("1990-01-01T00:00:00.000Z"),
          phoneE164: "+9779861122333",
        }),
      },
      waitlistEntry: { findFirst: vi.fn().mockResolvedValue(entry) },
      doctor: {
        findUnique: vi.fn().mockResolvedValue({ consultationTimezone: "Asia/Kathmandu" }),
        findUniqueOrThrow: vi.fn().mockResolvedValue({ consultationTimezone: "Asia/Kathmandu" }),
      },
      $transaction: vi.fn((callback: (transaction: typeof tx) => Promise<unknown>) => callback(tx)),
    };
    const offeredSlot = {
      doctorId,
      startsAt: offeredStartsAt,
      endsAt: entry.offeredEndsAt,
      estimatedMinutes: 25,
    };
    vi.spyOn(AvailabilityService.prototype, "listSlots").mockResolvedValue([offeredSlot]);
    vi.spyOn(BookingService.prototype, "create").mockRejectedValue(
      new DomainError("Same-day appointment already exists", 409, "DUPLICATE_SAME_DAY_BOOKING"),
    );
    const notifyNext = vi.spyOn(WaitlistService.prototype, "notifyNext").mockResolvedValue(null);

    await expect(new WaitlistService(db as unknown as PrismaClient, () => now).confirm(entry.id, patientId))
      .rejects.toMatchObject({ code: "DUPLICATE_SAME_DAY_BOOKING" });

    expect(tx.waitlistEntry.updateMany).toHaveBeenCalledOnce();
    expect(notifyNext).toHaveBeenCalledWith(doctorId, entry.preferredDate);
  });

  it("creates a request transactionally when there are no slots and the patient is under the limit", async () => {
    const { db, tx, listSlots, notifyNext, createdEntry } = createJoinHarness();

    await expect(new WaitlistService(db as unknown as PrismaClient, () => now).join(input)).resolves.toMatchObject({
      id: createdEntry.id,
      status: "WAITING",
    });

    expect(listSlots).toHaveBeenCalledOnce();
    expect(tx.waitlistEntry.create).toHaveBeenCalledOnce();
    expect(notifyNext).toHaveBeenCalledOnce();
    expect(db.waitlistEntry.findUniqueOrThrow).toHaveBeenCalledWith({ where: { id: createdEntry.id } });
  });
});

describe("earlier appointment offer quality", () => {
  it("does not promote standard requests for patients already booked with that doctor that day", async () => {
    const entry = {
      id: "77777777-7777-4777-8777-777777777777",
      patientId,
      doctorId,
      preferredDate: new Date("2030-01-07T00:00:00.000Z"),
      currentAppointmentId: null,
      currentAppointment: null,
      declinedOffers: [],
      visitType: "NEW",
    };
    const tx = {
      $queryRaw: vi.fn(),
      doctor: { findUnique: vi.fn().mockResolvedValue({ consultationTimezone: "Asia/Kathmandu" }) },
      waitlistEntry: {
        findMany: vi.fn().mockResolvedValue([entry]),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      patient: { findUnique: vi.fn().mockResolvedValue({ dateOfBirth: null, userId: null }) },
      appointment: { findFirst: vi.fn().mockResolvedValue({ id: appointmentId }) },
    };
    const db = { $transaction: vi.fn((callback: (transaction: typeof tx) => Promise<unknown>) => callback(tx)) };
    const listSlots = vi.spyOn(AvailabilityService.prototype, "listSlots").mockResolvedValue([{
      doctorId,
      startsAt: new Date("2030-01-07T08:00:00.000Z"),
      endsAt: new Date("2030-01-07T08:25:00.000Z"),
      estimatedMinutes: 25,
    }]);

    await expect(new WaitlistService(db as unknown as PrismaClient, () => now).notifyNext(
      doctorId,
      new Date("2030-01-07T00:00:00.000Z"),
    )).resolves.toBeNull();

    expect(tx.waitlistEntry.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: entry.id, status: "WAITING" },
      data: { status: "CANCELLED" },
    }));
    expect(tx.appointment.findFirst).toHaveBeenCalledOnce();
    expect(listSlots).toHaveBeenCalledOnce();
  });

  it("requires same-day earlier offers to be at least one hour earlier and skips declined times", async () => {
    const currentStartsAt = new Date("2030-01-08T04:15:00.000Z");
    const declinedStartsAt = new Date("2030-01-08T03:15:00.000Z");
    const meaningfulStartsAt = new Date("2030-01-08T03:10:00.000Z");
    const entry = {
      id: "77777777-7777-4777-8777-777777777777",
      patientId,
      doctorId,
      preferredDate: new Date("2030-01-07T00:00:00.000Z"),
      currentAppointmentId: appointmentId,
      currentAppointment: { status: "CONFIRMED", startsAt: currentStartsAt },
      declinedOffers: [{ startsAt: declinedStartsAt }],
      visitType: "NEW",
    };
    const tx = {
      $queryRaw: vi.fn(),
      doctor: { findUnique: vi.fn().mockResolvedValue({ consultationTimezone: "Asia/Kathmandu" }) },
      waitlistEntry: {
        findMany: vi.fn().mockResolvedValue([entry]),
        update: vi.fn().mockResolvedValue({ ...entry, status: "NOTIFIED" }),
      },
      patient: { findUnique: vi.fn().mockResolvedValue({ dateOfBirth: null, userId: null }) },
      appointment: { findFirst: vi.fn() },
      notification: { create: vi.fn() },
    };
    const db = { $transaction: vi.fn((callback: (transaction: typeof tx) => Promise<unknown>) => callback(tx)) };
    vi.spyOn(AvailabilityService.prototype, "listSlots").mockResolvedValue([
      {
        doctorId,
        startsAt: declinedStartsAt,
        endsAt: new Date("2030-01-08T03:40:00.000Z"),
        estimatedMinutes: 25,
      },
      {
        doctorId,
        startsAt: new Date("2030-01-08T03:20:00.000Z"),
        endsAt: new Date("2030-01-08T03:45:00.000Z"),
        estimatedMinutes: 25,
      },
      {
        doctorId,
        startsAt: meaningfulStartsAt,
        endsAt: new Date("2030-01-08T03:35:00.000Z"),
        estimatedMinutes: 25,
      },
    ]);

    await new WaitlistService(db as unknown as PrismaClient, () => now).notifyNext(
      doctorId,
      new Date("2030-01-08T00:00:00.000Z"),
    );

    expect(tx.waitlistEntry.update).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ offeredStartsAt: meaningfulStartsAt }),
    }));
    expect(tx.waitlistEntry.findMany).toHaveBeenCalledWith(expect.objectContaining({
      orderBy: [{ priorityScore: "desc" }, { ignoredOfferCount: "asc" }, { createdAt: "asc" }],
    }));
  });
});
