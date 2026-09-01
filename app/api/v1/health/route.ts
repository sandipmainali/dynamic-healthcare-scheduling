import { prisma } from "@/src/server/db";
import { jsonError, jsonOk } from "@/src/server/http";

export const runtime = "nodejs";

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return jsonOk({
      ok: true,
      service: "dynamic-healthcare-scheduling",
      database: "up",
      time: new Date().toISOString(),
    });
  } catch (error) {
    return jsonError(error);
  }
}
