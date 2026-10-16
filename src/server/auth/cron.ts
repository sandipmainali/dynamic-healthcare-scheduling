import { ApiAuthError, ApiError } from "@/src/server/errors";

export function requireCronSecret(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === "production") {
      throw new ApiError("Cron authentication is not configured", 503, "CONFIGURATION_ERROR");
    }
    return;
  }
  const authorization = request.headers.get("authorization");
  const providedSecret =
    request.headers.get("x-cron-secret") ??
    (authorization?.startsWith("Bearer ") ? authorization.slice("Bearer ".length) : null);
  if (providedSecret !== secret) {
    throw new ApiAuthError("Unauthorized", 401);
  }
}
