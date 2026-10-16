import { prisma } from "@/src/server/db";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({
      ok: true,
      service: "dynamic-healthcare-scheduling",
      database: "up",
      time: new Date().toISOString(),
    });
  } catch (error) {
    console.error("health.database_unavailable", error);
    return NextResponse.json(
      {
        ok: false,
        service: "dynamic-healthcare-scheduling",
        database: "down",
        time: new Date().toISOString(),
      },
      { status: 503 },
    );
  }
}
