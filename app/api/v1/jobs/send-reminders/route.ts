import { requireCronSecret } from "@/src/server/auth/cron";
import { prisma } from "@/src/server/db";
import { jsonError, jsonOk } from "@/src/server/http";
import { OutboxService } from "@/src/server/services/outbox-service";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    requireCronSecret(request);
    const result = await new OutboxService(prisma).enqueueReminders();
    return jsonOk(result);
  } catch (error) {
    return jsonError(error);
  }
}

export const GET = POST;
