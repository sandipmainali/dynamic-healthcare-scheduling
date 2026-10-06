import { requirePatientContext } from "@/src/server/auth/require-user";
import { prisma } from "@/src/server/db";
import { jsonError, jsonOk } from "@/src/server/http";
import { MedicalDocumentService } from "@/src/server/services/medical-document-service";

export const runtime = "nodejs";

export async function DELETE(_request: Request, context: { params: Promise<{ documentId: string }> }) {
  try {
    const ctx = await requirePatientContext();
    const { documentId } = await context.params;
    await new MedicalDocumentService(prisma).removePending(documentId, ctx.patientId);
    return jsonOk({ ok: true });
  } catch (error) {
    return jsonError(error);
  }
}
