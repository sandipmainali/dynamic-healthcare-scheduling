import { jsonError, jsonOk } from "@/src/server/http";

export const runtime = "nodejs";

export async function GET() {
  try {
    return jsonOk({ ok: true, service: "dynamic-healthcare-scheduling", time: new Date().toISOString() });
  } catch (error) {
    return jsonError(error);
  }
}
