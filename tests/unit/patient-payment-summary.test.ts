import { describe, expect, it, vi } from "vitest";
import { countPatientAppointmentsAwaitingPayment, isAwaitingPayment } from "@/src/server/services/patient-appointment-list";

describe("patient payment summary", () => {
  it("does not count an appointment whose full fee is paid", () => {
    expect(
      isAwaitingPayment({
        consultationFeeMinor: 75000,
        payments: [{ amountMinor: 75000, status: "PAID" }],
      }),
    ).toBe(false);
  });

  it("counts an unpaid balance after partial payment", () => {
    expect(
      isAwaitingPayment({
        consultationFeeMinor: 75000,
        payments: [{ amountMinor: 50000, status: "PAID" }],
      }),
    ).toBe(true);
  });

  it("counts only unexpired held/pending appointments with a remaining balance", async () => {
    const now = new Date("2026-10-29T04:58:00.000Z");
    const findMany = vi.fn().mockResolvedValue([
      { consultationFeeMinor: 75000, payments: [{ amountMinor: 75000, status: "PAID" }] },
      { consultationFeeMinor: 75000, payments: [{ amountMinor: 20000, status: "PAID" }] },
      { consultationFeeMinor: 75000, payments: [] },
    ]);

    await expect(countPatientAppointmentsAwaitingPayment({ appointment: { findMany } } as never, "patient-id", now)).resolves.toBe(2);
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          patientId: "patient-id",
          status: { in: ["HELD", "PENDING_PAYMENT"] },
          holdExpiresAt: { gt: now },
        }),
      }),
    );
  });
});
