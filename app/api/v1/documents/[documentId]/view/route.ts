import { NextResponse } from "next/server";
import { requireUserContext } from "@/src/server/auth/require-user";
import { prisma } from "@/src/server/db";
import { jsonError } from "@/src/server/http";
import { MedicalDocumentService } from "@/src/server/services/medical-document-service";

export const runtime = "nodejs";

export async function GET(request: Request, context: { params: Promise<{ documentId: string }> }) {
  try {
    const ctx = await requireUserContext();
    const { documentId } = await context.params;
    const download = new URL(request.url).searchParams.get("download") === "1";
    const url = await new MedicalDocumentService(prisma).signedUrlFor(documentId, {
      userId: ctx.user.id,
      patientId: ctx.user.patient?.id,
      doctorId: ctx.roleCodes.includes("DOCTOR") ? ctx.user.doctor?.id : null,
    }, { download });
    const response = NextResponse.redirect(url, 302);
    response.headers.set("Cache-Control", "private, no-store");
    response.headers.set("Referrer-Policy", "no-referrer");
    response.headers.set("X-Content-Type-Options", "nosniff");
    return response;
  } catch (error) {
    return jsonError(error);
  }
}
