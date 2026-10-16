import { requireCronSecret } from "@/src/server/auth/cron";
import { prisma } from "@/src/server/db";
import { jsonError, jsonOk } from "@/src/server/http";
import { WaitlistService } from "@/src/server/services/waitlist-service";

export const runtime = "nodejs";

/** Call from a cron job every few minutes to expire unanswered waitlist offers and advance the queue. */
export async function POST(request: Request) {
  try {
    requireCronSecret(request);
    const expired = await new WaitlistService(prisma).expireStaleOffers();
    return jsonOk({ expired });
  } catch (error) {
    return jsonError(error);
  }
}

export const GET = POST;
