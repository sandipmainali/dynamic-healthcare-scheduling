import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import type { PrismaClient } from "@/src/generated/prisma/client";

export type RateLimitPolicy = {
  key: string;
  limit: number;
};

export type RateLimitResult = {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: Date;
};

export const API_RATE_LIMITS = {
  doctorAvailability: { key: "doctor-availability", limit: 60 },
  doctorAvailabilityCalendar: { key: "doctor-availability-calendar", limit: 12 },
  recommendations: { key: "doctor-recommendations", limit: 20 },
  appointmentBooking: { key: "appointment-booking", limit: 5 },
  paymentCheckout: { key: "payment-checkout", limit: 5 },
  waitlist: { key: "waitlist", limit: 30 },
} satisfies Record<string, RateLimitPolicy>;

const localDenials = new Map<string, number>();
const MAX_LOCAL_DENIALS = 10_000;

function clientIp(request: Request) {
  const candidates = [
    request.headers.get("x-real-ip"),
    request.headers.get("cf-connecting-ip"),
    request.headers.get("x-forwarded-for")?.split(",", 1)[0],
  ];
  return candidates.map((value) => value?.trim() ?? "").find((value) => isIP(value) !== 0) ?? "unknown";
}

function makeRateLimitKey(request: Request, policy: RateLimitPolicy) {
  const secret = process.env.RATE_LIMIT_KEY_SECRET ?? process.env.DATABASE_URL;
  if (!secret) throw new Error("RATE_LIMIT_KEY_SECRET or DATABASE_URL is required for request rate limiting");
  const clientHash = createHmac("sha256", secret).update(clientIp(request)).digest("hex");
  return `${policy.key}:${clientHash}`;
}

function rememberDenial(key: string, resetAt: Date, now: Date) {
  if (localDenials.size >= MAX_LOCAL_DENIALS) {
    for (const [cachedKey, expiresAt] of localDenials) {
      if (expiresAt <= now.getTime()) localDenials.delete(cachedKey);
    }
    if (localDenials.size >= MAX_LOCAL_DENIALS) {
      const oldestKey = localDenials.keys().next().value;
      if (oldestKey) localDenials.delete(oldestKey);
    }
  }
  localDenials.set(key, resetAt.getTime());
}

export async function checkRequestRateLimit(
  db: Pick<PrismaClient, "$queryRaw">,
  request: Request,
  policy: RateLimitPolicy,
  now = new Date(),
): Promise<RateLimitResult> {
  const key = makeRateLimitKey(request, policy);
  const cachedResetAt = localDenials.get(key);
  if (cachedResetAt !== undefined) {
    if (cachedResetAt > now.getTime()) {
      return { allowed: false, limit: policy.limit, remaining: 0, resetAt: new Date(cachedResetAt) };
    }
    localDenials.delete(key);
  }

  const rows = await db.$queryRaw<{ requestCount: number; resetAt: Date }[]>`
    INSERT INTO public.api_rate_limit_buckets ("key", window_started_at, request_count)
    VALUES (${key}, date_trunc('minute', CURRENT_TIMESTAMP), 1)
    ON CONFLICT ("key") DO UPDATE SET
      window_started_at = CASE
        WHEN api_rate_limit_buckets.window_started_at < date_trunc('minute', CURRENT_TIMESTAMP)
        THEN date_trunc('minute', CURRENT_TIMESTAMP)
        ELSE api_rate_limit_buckets.window_started_at
      END,
      request_count = CASE
        WHEN api_rate_limit_buckets.window_started_at < date_trunc('minute', CURRENT_TIMESTAMP)
        THEN 1
        ELSE api_rate_limit_buckets.request_count + 1
      END
    RETURNING request_count AS "requestCount",
      window_started_at + INTERVAL '1 minute' AS "resetAt"
  `;
  const row = rows[0];
  if (!row) throw new Error("Rate limit counter did not return a result");

  const resetAt = new Date(row.resetAt);
  if (!Number.isFinite(resetAt.getTime())) throw new Error("Rate limit counter returned an invalid reset time");
  const allowed = row.requestCount <= policy.limit;
  if (!allowed) rememberDenial(key, resetAt, now);

  return {
    allowed,
    limit: policy.limit,
    remaining: Math.max(0, policy.limit - row.requestCount),
    resetAt,
  };
}

export function rateLimitResponse(result: RateLimitResult) {
  const retryAfterSeconds = Math.max(1, Math.ceil((result.resetAt.getTime() - Date.now()) / 1000));
  return Response.json(
    { error: "Too many requests. Please try again later.", code: "RATE_LIMITED" },
    {
      status: 429,
      headers: {
        "Retry-After": String(retryAfterSeconds),
        "X-RateLimit-Limit": String(result.limit),
        "X-RateLimit-Remaining": "0",
        "X-RateLimit-Reset": String(Math.ceil(result.resetAt.getTime() / 1000)),
      },
    },
  );
}

export async function pruneRequestRateLimitBuckets(db: Pick<PrismaClient, "$executeRaw">) {
  return db.$executeRaw`
    DELETE FROM public.api_rate_limit_buckets
    WHERE window_started_at < CURRENT_TIMESTAMP - INTERVAL '1 hour'
  `;
}
