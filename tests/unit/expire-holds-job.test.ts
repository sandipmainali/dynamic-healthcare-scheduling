import { afterEach, describe, expect, it, vi } from "vitest";

const calls = vi.hoisted(() => ({
  order: [] as string[],
  expired: vi.fn(),
  closedCheckouts: vi.fn(),
  prunedRateLimitBuckets: vi.fn(),
}));

vi.mock("@/src/server/db", () => ({ prisma: {} }));
vi.mock("@/src/server/services/booking-service", () => ({
  BookingService: class {
    expireHolds = async () => {
      calls.order.push("holds");
      return calls.expired();
    };
  },
}));
vi.mock("@/src/server/services/payment-service", () => ({
  PaymentService: class {
    expireStaleStripeCheckouts = async () => {
      calls.order.push("checkouts");
      return { expired: calls.closedCheckouts() };
    };
  },
}));
vi.mock("@/src/server/services/request-rate-limit", () => ({
  pruneRequestRateLimitBuckets: async () => {
    calls.order.push("rate-limits");
    return calls.prunedRateLimitBuckets();
  },
}));

import { POST } from "@/app/api/v1/jobs/expire-holds/route";

const originalCronSecret = process.env.CRON_SECRET;

afterEach(() => {
  calls.order.length = 0;
  calls.expired.mockReset();
  calls.closedCheckouts.mockReset();
  calls.prunedRateLimitBuckets.mockReset();
  if (originalCronSecret === undefined) delete process.env.CRON_SECRET;
  else process.env.CRON_SECRET = originalCronSecret;
});

describe("expire-holds job", () => {
  it("authenticates, closes stale checkouts, and releases expired holds", async () => {
    process.env.CRON_SECRET = "test-secret";
    calls.expired.mockResolvedValue(2);
    calls.closedCheckouts.mockReturnValue(1);
    calls.prunedRateLimitBuckets.mockResolvedValue(3);

    const response = await POST(
      new Request("https://app.example/api/v1/jobs/expire-holds", {
        method: "POST",
        headers: { authorization: "Bearer test-secret" },
      }),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ expired: 2, closedCheckouts: 1, prunedRateLimitBuckets: 3 });
    expect(calls.order).toEqual(["checkouts", "holds", "rate-limits"]);
  });

  it("does not run without the configured cron secret", async () => {
    process.env.CRON_SECRET = "test-secret";

    const response = await POST(new Request("https://app.example/api/v1/jobs/expire-holds", { method: "POST" }));

    expect(response.status).toBe(401);
    expect(calls.order).toEqual([]);
  });
});
