import { NextResponse } from "next/server";
import { ApiError } from "@/src/server/errors";

export function jsonOk<T>(data: T, status = 200) {
  return NextResponse.json(data, { status });
}

export function jsonError(error: unknown) {
  if (error instanceof ApiError) {
    return NextResponse.json({ error: error.message, code: error.code }, { status: error.status });
  }
  console.error("api.unhandled", error);
  return NextResponse.json({ error: "Internal server error", code: "INTERNAL" }, { status: 500 });
}

export const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function requireUuidHeader(request: Request, name: string) {
  const value = request.headers.get(name);
  if (!value || !UUID_RE.test(value)) {
    throw new ApiError(`${name} must be a UUID`, 400, "INVALID_IDEMPOTENCY_KEY");
  }
  return value;
}
