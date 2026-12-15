import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { prisma } from "@/src/server/db";
import { checkRequestRateLimit } from "@/src/server/services/request-rate-limit";

describe.runIf(Boolean(process.env.DATABASE_URL) && process.env.RUN_BOOKING_INTEGRATION_TESTS === "1")(
  "PostgreSQL request rate limits",
  () => {
    it("enforces the request limit with a shared database bucket", async () => {
      const request = new Request("https://app.example/api", {
        headers: { "x-real-ip": "198.51.100.12" },
      });
      const policy = { key: `integration-${randomUUID()}`, limit: 2 };

      const results = await Promise.all([
        checkRequestRateLimit(prisma, request, policy),
        checkRequestRateLimit(prisma, request, policy),
        checkRequestRateLimit(prisma, request, policy),
      ]);

      expect(results.filter((result) => result.allowed)).toHaveLength(2);
      expect(results.filter((result) => !result.allowed)).toHaveLength(1);
    });

    it("isolates buckets by client address", async () => {
      const policy = { key: `integration-${randomUUID()}`, limit: 1 };
      const first = new Request("https://app.example/api", {
        headers: { "x-real-ip": "198.51.100.13" },
      });
      const second = new Request("https://app.example/api", {
        headers: { "x-real-ip": "198.51.100.14" },
      });

      const firstResult = await checkRequestRateLimit(prisma, first, policy);
      const secondResult = await checkRequestRateLimit(prisma, second, policy);

      expect(firstResult.allowed).toBe(true);
      expect(secondResult.allowed).toBe(true);
    });
  },
);
