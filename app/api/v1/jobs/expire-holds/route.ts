import { prisma } from "@/src/server/db";
import { jsonError, jsonOk } from "@/src/server/http";
import { BookingService } from "@/src/server/services/booking-service";

export const runtime = "nodejs";

/** Call from a cron job every minute to release expired HELD slots. */
export async function POST(request: Request) {
  try {
    const secret = process.env.CRON_SECRET;
    if (secret && request.headers.get("x-cron-secret") !== secret) {
      return jsonError(Object.assign(new Error("Unauthorized"), { status: 401 }));
    }
    const expired = await new BookingService(prisma).expireHolds();
    return jsonOk({ expired });
  } catch (error) {
    return jsonError(error);
  }
}
