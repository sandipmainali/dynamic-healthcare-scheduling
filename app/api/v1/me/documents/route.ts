import { requirePatientContext } from "@/src/server/auth/require-user";
import { prisma } from "@/src/server/db";
import { DomainError } from "@/src/server/errors";
import { jsonError, jsonOk } from "@/src/server/http";
import { MAX_DOCUMENT_BYTES, MedicalDocumentService } from "@/src/server/services/medical-document-service";

export const runtime = "nodejs";

export async function GET() {
  try {
    const ctx = await requirePatientContext();
    return jsonOk({ documents: await new MedicalDocumentService(prisma).listForPatient(ctx.patientId) });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requirePatientContext();
    const declared = Number(request.headers.get("content-length") ?? 0);
    if (declared > MAX_DOCUMENT_BYTES + 64 * 1024) throw new DomainError("Each file must be smaller than 3 MB", 413, "DOCUMENT_TOO_LARGE");
    const form = await request.formData().catch(() => null);
    const file = form?.get("file");
    if (!(file instanceof File)) throw new DomainError("Choose a file to upload", 400);
    const document = await new MedicalDocumentService(prisma).upload({
      patientId: ctx.patientId,
      userId: ctx.user.id,
      fileName: file.name,
      bytes: new Uint8Array(await file.arrayBuffer()),
    });
    return jsonOk({ document }, 201);
  } catch (error) {
    return jsonError(error);
  }
}
