import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  check: vi.fn(),
  respond: vi.fn(),
  requirePatient: vi.fn(),
}));

vi.mock("@/src/server/db", () => ({ prisma: {} }));
vi.mock("@/src/server/auth/require-patient", () => ({ requirePatientContext: mocks.requirePatient }));
vi.mock("@/src/server/services/request-rate-limit", () => ({
  API_RATE_LIMITS: {
    appointmentBooking: { key: "appointment-booking", limit: 5 },
    paymentCheckout: { key: "payment-checkout", limit: 5 },
  },
  checkRequestRateLimit: mocks.check,
  rateLimitResponse: mocks.respond,
}));

import { POST as createAppointment } from "@/app/api/v1/appointments/route";
import { POST as createCheckout } from "@/app/api/v1/payments/checkout/route";

beforeEach(() => {
  mocks.check.mockResolvedValue({ allowed: false });
  mocks.respond.mockReturnValue(new Response("rate limited", { status: 429 }));
  mocks.requirePatient.mockReset();
});

describe("booking and checkout rate limits", () => {
  it("rejects repeated appointment booking requests before parsing or authentication", async () => {
    const response = await createAppointment(
      new Request("https://app.example/api/v1/appointments", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{invalid json",
      }),
    );

    expect(response.status).toBe(429);
    expect(mocks.requirePatient).not.toHaveBeenCalled();
  });

  it("rejects repeated checkout requests before parsing or authentication", async () => {
    const response = await createCheckout(
      new Request("https://app.example/api/v1/payments/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{invalid json",
      }),
    );

    expect(response.status).toBe(429);
    expect(mocks.requirePatient).not.toHaveBeenCalled();
  });
});
