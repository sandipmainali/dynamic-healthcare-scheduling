import { afterEach, describe, expect, it, vi } from "vitest";
import { requireCronSecret } from "@/src/server/auth/cron";

const originalCronSecret = process.env.CRON_SECRET;

afterEach(() => {
  vi.unstubAllEnvs();
  if (originalCronSecret === undefined) delete process.env.CRON_SECRET;
  else process.env.CRON_SECRET = originalCronSecret;
});

describe("requireCronSecret", () => {
  it("fails closed when production has no cron secret", () => {
    vi.stubEnv("NODE_ENV", "production");
    delete process.env.CRON_SECRET;

    expect(() => requireCronSecret(new Request("http://localhost"))).toThrowError(
      expect.objectContaining({ code: "CONFIGURATION_ERROR", status: 503 }),
    );
  });

  it("accepts the configured production secret", () => {
    vi.stubEnv("NODE_ENV", "production");
    process.env.CRON_SECRET = "test-secret";

    expect(() => requireCronSecret(new Request("http://localhost", { headers: { "x-cron-secret": "test-secret" } }))).not.toThrow();
  });

  it("accepts Vercel's bearer authorization header", () => {
    vi.stubEnv("NODE_ENV", "production");
    process.env.CRON_SECRET = "test-secret";

    expect(() =>
      requireCronSecret(new Request("http://localhost", { headers: { authorization: "Bearer test-secret" } })),
    ).not.toThrow();
  });
});
