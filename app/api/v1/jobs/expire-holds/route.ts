import { requireCronSecret } from "@/src/server/auth/cron";
import { prisma } from "@/src/server/db";
import { jsonError, jsonOk } from "@/src/server/http";
import { BookingService } from "@/src/server/services/booking-service";
import { PaymentService } from "@/src/server/services/payment-service";

export const runtime = "nodejs";

/** Call from a cron job every minute to close stale Checkout Sessions and release expired holds. */
export async function POST(request: Request) {
  try {
    requireCronSecret(request);
    const closedCheckouts = await new PaymentService(prisma).expireStaleStripeCheckouts();
    const expired = await new BookingService(prisma).expireHolds();
    return jsonOk({ expired, closedCheckouts: closedCheckouts.expired });
  } catch (error) {
    return jsonError(error);
  }
}

export const GET = POST;
