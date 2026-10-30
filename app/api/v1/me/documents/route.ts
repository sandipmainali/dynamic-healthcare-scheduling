import { requirePatientContext } from "@/src/server/auth/require-user";
import { prisma } from "@/src/server/db";
import { DomainError } from "@/src/server/errors";
import { jsonError, jsonOk } from "@/src/server/http";
import { MAX_DOCUMENT_BYTES, MedicalDocumentService } from "@/src/server/services/medical-document-service";

export const runtime = "nodejs";
const MAX_MULTIPART_OVERHEAD_BYTES = 64 * 1024;
const MAX_REQUEST_BYTES = MAX_DOCUMENT_BYTES + MAX_MULTIPART_OVERHEAD_BYTES;

async function readBoundedBody(request: Request) {
  if (!request.body) throw new DomainError("Choose a file to upload", 400, "DOCUMENT_MISSING");
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_REQUEST_BYTES) {
        await reader.cancel();
        throw new DomainError("Each file must be smaller than 3 MB", 413, "DOCUMENT_TOO_LARGE");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const body = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body;
}

function noStore<T extends Response>(response: T) {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export async function GET() {
  try {
    const ctx = await requirePatientContext();
    return noStore(jsonOk({ documents: await new MedicalDocumentService(prisma).listForPatient(ctx.patientId) }));
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requirePatientContext();
    const contentLength = request.headers.get("content-length");
    if (contentLength !== null && !/^\d+$/.test(contentLength)) throw new DomainError("Invalid upload size header", 400, "DOCUMENT_MULTIPART_INVALID");
    if (contentLength !== null && Number(contentLength) > MAX_REQUEST_BYTES) {
      throw new DomainError("Each file must be smaller than 3 MB", 413, "DOCUMENT_TOO_LARGE");
    }
    if (!request.headers.get("content-type")?.toLowerCase().startsWith("multipart/form-data;")) {
      throw new DomainError("Upload a file using multipart form data", 415, "DOCUMENT_MULTIPART_REQUIRED");
    }
    const body = await readBoundedBody(request);
    let form: FormData;
    try {
      form = await new Request(request.url, { method: "POST", headers: request.headers, body }).formData();
    } catch {
      throw new DomainError("The upload form is invalid. Please select the file again.", 400, "DOCUMENT_MULTIPART_INVALID");
    }
    const files = form.getAll("file");
    if (files.length !== 1 || [...form.keys()].some((key) => key !== "file")) {
      throw new DomainError("Upload exactly one file at a time", 400, "DOCUMENT_MULTIPART_INVALID");
    }
    const file = files[0];
    if (!(file instanceof File)) throw new DomainError("Choose a file to upload", 400);
    const document = await new MedicalDocumentService(prisma).upload({
      patientId: ctx.patientId,
      userId: ctx.user.id,
      fileName: file.name,
      bytes: new Uint8Array(await file.arrayBuffer()),
    });
    return noStore(jsonOk({ document }, 201));
  } catch (error) {
    return jsonError(error);
  }
}
