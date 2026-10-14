import { NextResponse } from "next/server";
import { prisma } from "@/src/server/db";
import { jsonError, jsonOk } from "@/src/server/http";
import { PaymentService } from "@/src/server/services/payment-service";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const payload = (await request.json()) as Record<string, string>;
    const result = await new PaymentService(prisma).handleEsewaWebhook(payload);
    return jsonOk(result);
  } catch (error) {
    return jsonError(error);
  }
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  // Tolerate the legacy malformed return "?redirect=1?data=..." produced by an older success_url.
  const data = url.searchParams.get("data") ?? url.searchParams.get("redirect")?.split("?data=")[1] ?? null;
  if (!data) return NextResponse.redirect(new URL("/appointments?payment=failed", request.url));
  try {
    const decoded = JSON.parse(Buffer.from(data, "base64").toString("utf8")) as Record<string, string>;
    const result = await new PaymentService(prisma).handleEsewaWebhook(decoded);
    const destination = result.status === "CONFIRMED" ? "success" : "failed";
    return NextResponse.redirect(new URL(`/appointments/${result.appointmentId}?payment=${destination}`, request.url));
  } catch {
    return NextResponse.redirect(new URL("/appointments?payment=failed", request.url));
  }
}
