import { describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@/src/generated/prisma/client";
import { BookingService } from "@/src/server/services/booking-service";

const requestId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const ownerPatientId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const otherPatientId = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";

function setupReplay(findFirstResult: unknown, ownerResult: unknown) {
  const transactionClient = {
    appointment: {
      findFirst: vi.fn().mockResolvedValue(findFirstResult),
      findUnique: vi.fn().mockResolvedValue(ownerResult),
    },
    auditLog: { findFirst: vi.fn().mockResolvedValue({ after: { requestHash: "stable-request-fingerprint" } }) },
  };
  const db = {
    appointment: { findMany: vi.fn().mockResolvedValue([]) },
    $transaction: vi.fn((callback: (tx: typeof transactionClient) => Promise<unknown>) => callback(transactionClient)),
  } as unknown as PrismaClient;
  const service = new BookingService(db, () => new Date("2029-12-01T00:00:00.000Z"));
  return { service, transactionClient };
}

const bookingInput = {
  requestId,
  patientId: ownerPatientId,
  doctorId: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
  departmentId: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
  startsAt: new Date("2030-01-14T05:40:00.000Z"),
  visitType: "NEW" as const,
  requestHash: "stable-request-fingerprint",
};

describe("booking idempotency ownership", () => {
  it("replays an existing booking to its owning patient", async () => {
    const appointment = { id: "appointment-owned-by-patient", patientId: ownerPatientId };
    const { service, transactionClient } = setupReplay(appointment, { patientId: ownerPatientId });

    await expect(service.create(bookingInput)).resolves.toBe(appointment);
    expect(transactionClient.appointment.findFirst).toHaveBeenCalledWith({
      where: { requestId, patientId: ownerPatientId },
    });
    expect(transactionClient.appointment.findUnique).not.toHaveBeenCalled();
  });

  it("rejects another patient's key without returning the appointment", async () => {
    const { service, transactionClient } = setupReplay(null, { patientId: ownerPatientId });

    await expect(service.create({ ...bookingInput, patientId: otherPatientId })).rejects.toMatchObject({
      status: 409,
      code: "IDEMPOTENCY_KEY_REUSED",
    });
    expect(transactionClient.appointment.findFirst).toHaveBeenCalledWith({
      where: { requestId, patientId: otherPatientId },
    });
    expect(transactionClient.appointment.findUnique).toHaveBeenCalledWith({
      where: { requestId },
      select: { patientId: true },
    });
  });
});
