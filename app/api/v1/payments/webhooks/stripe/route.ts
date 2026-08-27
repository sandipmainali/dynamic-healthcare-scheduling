import { NextResponse } from "next/server";
import { prisma } from "@/src/server/db";
import { jsonError, jsonOk } from "@/src/server/http";
import { PaymentService } from "@/src/server/services/payment-service";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const signature = request.headers.get("stripe-signature");
    if (!signature) return NextResponse.json({ error: "Missing stripe-signature" }, { status: 400 });
    const rawBody = await request.text();
    const result = await new PaymentService(prisma).handleStripeWebhook(rawBody, signature);
    return jsonOk(result);
  } catch (error) {
    return jsonError(error);
  }
}
