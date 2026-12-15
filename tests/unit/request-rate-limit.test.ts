import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@/src/generated/prisma/client";
import {
  checkRequestRateLimit,
  pruneRequestRateLimitBuckets,
  rateLimitResponse,
} from "@/src/server/services/request-rate-limit";

beforeEach(() => {
  vi.stubEnv("RATE_LIMIT_KEY_SECRET", "test-rate-limit-key");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("request rate limiting", () => {
  it("limits a client for the minute and caches blocked requests locally", async () => {
    let requestCount = 0;
    const resetAt = new Date(Date.now() + 60_000);
    const db = {
      $queryRaw: vi.fn().mockImplementation(async () => [{ requestCount: ++requestCount, resetAt }]),
    };
    const policy = { key: `unit-${randomUUID()}`, limit: 2 };
    const request = new Request("https://app.example/api", { headers: { "x-real-ip": "192.0.2.10" } });

    const first = await checkRequestRateLimit(db as unknown as PrismaClient, request, policy);
    const second = await checkRequestRateLimit(db as unknown as PrismaClient, request, policy);
    const third = await checkRequestRateLimit(db as unknown as PrismaClient, request, policy);
    const fourth = await checkRequestRateLimit(db as unknown as PrismaClient, request, policy);

    expect([first.allowed, second.allowed, third.allowed, fourth.allowed]).toEqual([true, true, false, false]);
    expect(db.$queryRaw).toHaveBeenCalledTimes(3);

    const response = rateLimitResponse(third);
    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBeTruthy();
    expect(await response.json()).toMatchObject({ code: "RATE_LIMITED" });
  });

  it("removes old database buckets from the scheduled cleanup", async () => {
    const db = { $executeRaw: vi.fn().mockResolvedValue(3) };

    await expect(pruneRequestRateLimitBuckets(db as unknown as PrismaClient)).resolves.toBe(3);
    expect(db.$executeRaw).toHaveBeenCalledTimes(1);
  });
});
