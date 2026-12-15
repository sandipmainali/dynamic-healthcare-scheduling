import { requireCronSecret } from "@/src/server/auth/cron";
import { prisma } from "@/src/server/db";
import { jsonError, jsonOk } from "@/src/server/http";
import { BookingService } from "@/src/server/services/booking-service";
import { PaymentService } from "@/src/server/services/payment-service";
import { pruneRequestRateLimitBuckets } from "@/src/server/services/request-rate-limit";

export const runtime = "nodejs";

/** Call from the scheduled job to close stale Checkout Sessions and release expired holds. */
export async function POST(request: Request) {
  try {
    requireCronSecret(request);
    const closedCheckouts = await new PaymentService(prisma).expireStaleStripeCheckouts();
    const expired = await new BookingService(prisma).expireHolds();
    const prunedRateLimitBuckets = await pruneRequestRateLimitBuckets(prisma);
    return jsonOk({ expired, closedCheckouts: closedCheckouts.expired, prunedRateLimitBuckets });
  } catch (error) {
    return jsonError(error);
  }
}

export const GET = POST;
