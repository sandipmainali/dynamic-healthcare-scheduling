import { randomUUID } from "node:crypto";
import type { PrismaClient } from "@/src/generated/prisma/client";
import { createAdminSupabase } from "@/src/lib/supabase/admin";
import { DomainError } from "@/src/server/errors";

export const MEDICAL_DOCUMENT_BUCKET = "medical-documents";
export const MAX_DOCUMENT_BYTES = 3 * 1024 * 1024;
export const MAX_PDFS = 1;
export const MAX_IMAGES = 2;
const SIGNED_URL_SECONDS = 60;

type Detected = { kind: "PDF" | "IMAGE"; mimeType: string; extension: string };

/** The declared MIME type and file name are client-controlled, so the file signature decides. */
export function detectDocumentType(bytes: Uint8Array): Detected | null {
  const startsWith = (...sig: number[]) => sig.every((value, index) => bytes[index] === value);
  if (startsWith(0x25, 0x50, 0x44, 0x46, 0x2d)) return { kind: "PDF", mimeType: "application/pdf", extension: "pdf" };
  if (startsWith(0xff, 0xd8, 0xff)) return { kind: "IMAGE", mimeType: "image/jpeg", extension: "jpg" };
  if (startsWith(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return { kind: "IMAGE", mimeType: "image/png", extension: "png" };
  return null;
}

function cleanName(name: string) {
  return name.replace(/[\u0000-\u001f\\/]/g, "").replace(/\s+/g, " ").trim().slice(0, 150) || "document";
}

let bucketReady: Promise<void> | null = null;
function ensureBucket() {
  bucketReady ??= (async () => {
    const { error } = await createAdminSupabase().storage.createBucket(MEDICAL_DOCUMENT_BUCKET, {
      public: false,
      fileSizeLimit: MAX_DOCUMENT_BYTES,
      allowedMimeTypes: ["application/pdf", "image/jpeg", "image/png"],
    });
    if (error && !/already exists|duplicate/i.test(error.message)) throw error;
  })().catch((error) => {
    bucketReady = null;
    throw error;
  });
  return bucketReady;
}

export const documentSelect = {
  id: true,
  kind: true,
  originalName: true,
  mimeType: true,
  sizeBytes: true,
  createdAt: true,
  appointmentId: true,
} as const;

export class MedicalDocumentService {
  constructor(private readonly db: PrismaClient) {}

  async upload(input: { patientId: string; userId: string; fileName: string; bytes: Uint8Array }) {
    if (input.bytes.byteLength === 0) throw new DomainError("The file is empty", 400, "DOCUMENT_EMPTY");
    if (input.bytes.byteLength > MAX_DOCUMENT_BYTES) throw new DomainError("Each file must be smaller than 3 MB", 413, "DOCUMENT_TOO_LARGE");
    const detected = detectDocumentType(input.bytes);
    if (!detected) throw new DomainError("Only PDF, JPG and PNG files are accepted", 415, "DOCUMENT_TYPE");

    const pending = await this.db.medicalDocument.count({
      where: { patientId: input.patientId, appointmentId: null, deletedAt: null, kind: detected.kind },
    });
    const limit = detected.kind === "PDF" ? MAX_PDFS : MAX_IMAGES;
    if (pending >= limit) {
      throw new DomainError(detected.kind === "PDF" ? "You can attach one PDF per appointment" : "You can attach up to two images per appointment", 409, "DOCUMENT_LIMIT");
    }

    await ensureBucket();
    const storagePath = `${input.patientId}/${randomUUID()}.${detected.extension}`;
    const storage = createAdminSupabase().storage.from(MEDICAL_DOCUMENT_BUCKET);
    const { error } = await storage.upload(storagePath, input.bytes, { contentType: detected.mimeType, upsert: false });
    if (error) throw new DomainError("Unable to store the file, please try again", 502, "STORAGE_FAILED");

    try {
      return await this.db.medicalDocument.create({
        data: {
          patientId: input.patientId,
          uploadedByUserId: input.userId,
          kind: detected.kind,
          originalName: cleanName(input.fileName),
          mimeType: detected.mimeType,
          sizeBytes: input.bytes.byteLength,
          storagePath,
        },
        select: documentSelect,
      });
    } catch (error) {
      await storage.remove([storagePath]);
      throw error;
    }
  }

  listForPatient(patientId: string) {
    return this.db.medicalDocument.findMany({
      where: { patientId, deletedAt: null },
      orderBy: { createdAt: "desc" },
      select: { ...documentSelect, appointment: { select: { publicReference: true, startsAt: true } } },
    });
  }

  listForAppointment(appointmentId: string) {
    return this.db.medicalDocument.findMany({
      where: { appointmentId, deletedAt: null },
      orderBy: { createdAt: "asc" },
      select: documentSelect,
    });
  }

  /** Only files not yet shared with a doctor may be removed; shared files are part of the record. */
  async removePending(documentId: string, patientId: string) {
    const document = await this.db.medicalDocument.findFirst({ where: { id: documentId, patientId, deletedAt: null } });
    if (!document) throw new DomainError("Document not found", 404);
    if (document.appointmentId) throw new DomainError("This document was shared with a doctor and is kept in your medical record", 409, "DOCUMENT_ATTACHED");
    await this.db.medicalDocument.update({ where: { id: document.id }, data: { deletedAt: new Date() } });
    await createAdminSupabase().storage.from(MEDICAL_DOCUMENT_BUCKET).remove([document.storagePath]);
  }

  /** Throws unless the ids are the patient's own, unattached files within the per-appointment limits. */
  async assertAttachable(patientId: string, documentIds: string[]) {
    if (documentIds.length === 0) return;
    const unique = [...new Set(documentIds)];
    const documents = await this.db.medicalDocument.findMany({
      where: { id: { in: unique }, patientId, deletedAt: null, appointmentId: null },
      select: { id: true, kind: true },
    });
    if (documents.length !== unique.length) throw new DomainError("One or more documents are no longer available. Remove and upload them again.", 409, "DOCUMENT_UNAVAILABLE");
    if (documents.filter((doc) => doc.kind === "PDF").length > MAX_PDFS || documents.filter((doc) => doc.kind === "IMAGE").length > MAX_IMAGES) {
      throw new DomainError("Attach at most one PDF and two images", 400, "DOCUMENT_LIMIT");
    }
  }

  async attach(appointmentId: string, patientId: string, documentIds: string[]) {
    if (documentIds.length === 0) return;
    await this.db.medicalDocument.updateMany({
      where: { id: { in: [...new Set(documentIds)] }, patientId, appointmentId: null, deletedAt: null },
      data: { appointmentId },
    });
  }

  /** Authorises the owning patient or the doctor on the linked appointment, audits, and returns a short-lived URL. */
  async signedUrlFor(documentId: string, viewer: { userId: string; patientId?: string | null; doctorId?: string | null }) {
    const document = await this.db.medicalDocument.findFirst({
      where: { id: documentId, deletedAt: null },
      include: { appointment: { select: { doctorId: true } } },
    });
    const isOwner = !!viewer.patientId && document?.patientId === viewer.patientId;
    const isTreatingDoctor = !!viewer.doctorId && !!document?.appointment && document.appointment.doctorId === viewer.doctorId;
    if (!document || (!isOwner && !isTreatingDoctor)) throw new DomainError("Document not found", 404);

    const { data, error } = await createAdminSupabase().storage.from(MEDICAL_DOCUMENT_BUCKET).createSignedUrl(document.storagePath, SIGNED_URL_SECONDS);
    if (error || !data) throw new DomainError("Unable to open the file", 502, "STORAGE_FAILED");

    if (!isOwner) {
      await this.db.auditLog.create({
        data: { action: "medical_document.viewed", entityType: "medical_document", entityId: document.id, actorUserId: viewer.userId, after: { appointmentId: document.appointmentId } },
      });
    }
    return data.signedUrl;
  }
}
