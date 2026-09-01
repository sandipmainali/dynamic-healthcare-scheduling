import { NextResponse } from "next/server";
import { prisma } from "@/src/server/db";
import { jsonError, jsonOk } from "@/src/server/http";
import { PaymentService } from "@/src/server/services/payment-service";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const payload = (await request.json()) as {
      transaction_uuid?: string;
      status?: string;
      signature?: string;
    };
    const result = await new PaymentService(prisma).handleEsewaWebhook(payload);
    return jsonOk(result);
  } catch (error) {
    return jsonError(error);
  }
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const data = url.searchParams.get("data");
    if (!data) return NextResponse.json({ error: "Missing data" }, { status: 400 });
    const decoded = JSON.parse(Buffer.from(data, "base64").toString("utf8")) as {
      transaction_uuid?: string;
      status?: string;
    };
    const result = await new PaymentService(prisma).handleEsewaWebhook(decoded);
    return jsonOk(result);
  } catch (error) {
    return jsonError(error);
  }
}
