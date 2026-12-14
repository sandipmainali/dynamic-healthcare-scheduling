import { describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@/src/generated/prisma/client";
import { BookingConflictError } from "@/src/server/errors";
import { jsonError } from "@/src/server/http";
import { BookingService } from "@/src/server/services/booking-service";
import {
  isExclusionConstraintViolation,
  isTransientBookingTransactionConflict,
} from "@/src/server/services/booking-service";

describe("booking database conflict classification", () => {
  it("recognizes the PostgreSQL appointment overlap constraint", () => {
    expect(
      isExclusionConstraintViolation({
        code: "P2004",
        meta: { driverAdapterError: { cause: { code: "23P01" } } },
      }),
    ).toBe(true);
  });

  it("does not turn unrelated Prisma constraint errors into booking conflicts", () => {
    expect(isExclusionConstraintViolation({ code: "P2004", message: "check constraint failed" })).toBe(false);
  });

  it("recognizes retryable serialization and deadlock failures", () => {
    expect(isTransientBookingTransactionConflict({ code: "P2034" })).toBe(true);
    expect(isTransientBookingTransactionConflict({ meta: { code: "40001" } })).toBe(true);
    expect(isTransientBookingTransactionConflict({ code: "P2002" })).toBe(false);
  });

  it("maps a PostgreSQL overlap violation to an HTTP-409-shaped booking conflict", async () => {
    const db = {
      appointment: { findMany: vi.fn().mockResolvedValue([]) },
      $transaction: vi.fn().mockRejectedValue({
        code: "P2004",
        meta: { driverAdapterError: { cause: { code: "23P01" } } },
      }),
    } as unknown as PrismaClient;
    const service = new BookingService(db, () => new Date("2029-12-01T00:00:00.000Z"));

    await expect(
      service.create({
        requestId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        patientId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
        doctorId: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
        departmentId: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
        startsAt: new Date("2030-01-07T04:15:00.000Z"),
        visitType: "NEW",
        requestHash: "test-request-fingerprint",
      }),
    ).rejects.toMatchObject({ status: 409, code: "BOOKING_CONFLICT" });
  });

  it("serializes booking conflicts as HTTP 409 responses", async () => {
    const response = jsonError(new BookingConflictError());

    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toMatchObject({ code: "BOOKING_CONFLICT" });
  });
});
