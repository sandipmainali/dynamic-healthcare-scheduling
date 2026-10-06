import { NextResponse } from "next/server";
import { requireUserContext } from "@/src/server/auth/require-user";
import { prisma } from "@/src/server/db";
import { jsonError } from "@/src/server/http";
import { MedicalDocumentService } from "@/src/server/services/medical-document-service";

export const runtime = "nodejs";

export async function GET(_request: Request, context: { params: Promise<{ documentId: string }> }) {
  try {
    const ctx = await requireUserContext();
    const { documentId } = await context.params;
    const url = await new MedicalDocumentService(prisma).signedUrlFor(documentId, {
      userId: ctx.user.id,
      patientId: ctx.user.patient?.id,
      doctorId: ctx.user.doctor?.id,
    });
    const response = NextResponse.redirect(url, 302);
    response.headers.set("Cache-Control", "no-store");
    response.headers.set("Referrer-Policy", "no-referrer");
    return response;
  } catch (error) {
    return jsonError(error);
  }
}
