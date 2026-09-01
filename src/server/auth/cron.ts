import { ApiAuthError } from "@/src/server/errors";

export function requireCronSecret(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return;
  if (request.headers.get("x-cron-secret") !== secret) {
    throw new ApiAuthError("Unauthorized", 401);
  }
}
