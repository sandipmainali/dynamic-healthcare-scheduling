import { randomUUID } from "node:crypto";
import type { PrismaClient } from "@/src/generated/prisma/client";
import { createAdminSupabase } from "@/src/lib/supabase/admin";
import { DomainError } from "@/src/server/errors";

export const MEDICAL_DOCUMENT_BUCKET = "medical-documents";
export const MAX_DOCUMENT_BYTES = 3 * 1024 * 1024;
export const MAX_PDFS = 1;
export const MAX_IMAGES = 2;
const SIGNED_URL_SECONDS = 60;
const ALLOWED_MIME_TYPES = ["application/pdf", "image/jpeg", "image/png"];
const MAX_IMAGE_PIXELS = 20_000_000;

type Detected = { kind: "PDF" | "IMAGE"; mimeType: string; extension: string };

function matches(bytes: Uint8Array, offset: number, signature: string) {
  return [...signature].every((character, index) => bytes[offset + index] === character.charCodeAt(0));
}

function validPdf(bytes: Uint8Array) {
  if (!matches(bytes, 0, "%PDF-") || bytes.byteLength < 10) return false;
  const trailerStart = Math.max(0, bytes.byteLength - 1024);
  return Buffer.from(bytes.subarray(trailerStart)).includes(Buffer.from("%%EOF"));
}

function validPng(bytes: Uint8Array) {
  if (bytes.byteLength < 45 || !matches(bytes, 0, "\x89PNG\r\n\x1a\n")) return false;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const checksum = (start: number, end: number) => {
    let crc = 0xffffffff;
    for (let index = start; index < end; index += 1) {
      crc ^= bytes[index];
      for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ ((crc & 1) === 1 ? 0xedb88320 : 0);
    }
    return (crc ^ 0xffffffff) >>> 0;
  };

  let offset = 8;
  let firstChunk = true;
  let hasImageData = false;
  while (offset + 12 <= bytes.byteLength) {
    const length = view.getUint32(offset);
    const end = offset + length + 12;
    if (end > bytes.byteLength) return false;
    const type = Buffer.from(bytes.subarray(offset + 4, offset + 8)).toString("ascii");
    if (view.getUint32(offset + 8 + length) !== checksum(offset + 4, offset + 8 + length)) return false;
    if (firstChunk) {
      const width = view.getUint32(offset + 8);
      const height = view.getUint32(offset + 12);
      if (type !== "IHDR" || length !== 13 || width === 0 || height === 0 || width * height > MAX_IMAGE_PIXELS) return false;
      firstChunk = false;
    } else if (type === "IHDR") {
      return false;
    }
    if (type === "IDAT" && length > 0) hasImageData = true;
    if (type === "IEND") return length === 0 && end === bytes.byteLength && hasImageData;
    offset = end;
  }
  return false;
}

function validJpeg(bytes: Uint8Array) {
  if (bytes.byteLength < 12 || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[bytes.byteLength - 2] !== 0xff || bytes[bytes.byteLength - 1] !== 0xd9) {
    return false;
  }

  let offset = 2;
  let hasFrame = false;
  let hasScan = false;
  while (offset < bytes.byteLength - 2) {
    if (bytes[offset] !== 0xff) return false;
    while (bytes[offset] === 0xff) offset += 1;
    const marker = bytes[offset];
    offset += 1;
    if (marker === undefined) return false;
    if (marker === 0xd9) return hasFrame && hasScan && offset === bytes.byteLength - 1;
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    if (offset + 2 > bytes.byteLength - 2) return false;
    const segmentLength = (bytes[offset] << 8) | bytes[offset + 1];
    if (segmentLength < 2 || offset + segmentLength > bytes.byteLength) return false;

    const isFrame = [0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(marker);
    if (isFrame) {
      if (segmentLength < 11) return false;
      const height = (bytes[offset + 3] << 8) | bytes[offset + 4];
      const width = (bytes[offset + 5] << 8) | bytes[offset + 6];
      const components = bytes[offset + 7];
      if (components === 0 || components > 4 || segmentLength !== 8 + components * 3) return false;
      if (height === 0 || width === 0 || width * height > MAX_IMAGE_PIXELS) return false;
      hasFrame = true;
    }
    if (marker === 0xda) {
      const components = bytes[offset + 2];
      if (!hasFrame || components === 0 || segmentLength !== 6 + components * 2 || offset + segmentLength > bytes.byteLength - 2) return false;
      hasScan = true;
      break;
    }
    offset += segmentLength;
  }
  return hasFrame && hasScan && bytes[bytes.byteLength - 2] === 0xff && bytes[bytes.byteLength - 1] === 0xd9;
}

/** Client-provided MIME types and names are ignored; signatures and basic structure decide. */
export function detectDocumentType(bytes: Uint8Array): Detected | null {
  if (validPdf(bytes)) return { kind: "PDF", mimeType: "application/pdf", extension: "pdf" };
  if (validJpeg(bytes)) return { kind: "IMAGE", mimeType: "image/jpeg", extension: "jpg" };
  if (validPng(bytes)) return { kind: "IMAGE", mimeType: "image/png", extension: "png" };
  return null;
}

function cleanName(name: string) {
  return name.replace(/[\u0000-\u001f\\/]/g, "").replace(/\s+/g, " ").trim().slice(0, 150) || "document";
}

async function ensurePrivateBucket() {
  const storage = createAdminSupabase().storage;
  let { data, error } = await storage.getBucket(MEDICAL_DOCUMENT_BUCKET);
  if (error || !data) {
    const created = await storage.createBucket(MEDICAL_DOCUMENT_BUCKET, {
      public: false,
      fileSizeLimit: MAX_DOCUMENT_BYTES,
      allowedMimeTypes: ALLOWED_MIME_TYPES,
    });
    if (created.error && !/already exists|duplicate/i.test(created.error.message)) throw created.error;
    ({ data, error } = await storage.getBucket(MEDICAL_DOCUMENT_BUCKET));
  }

  if (error || !data) throw new Error("Unable to verify the medical document bucket");
  if (data.public || !ALLOWED_MIME_TYPES.every((mimeType) => data.allowed_mime_types?.includes(mimeType))) {
    throw new Error("The medical document bucket must be private and restrict uploads to approved document types");
  }
}

export const documentSelect = {
  id: true,
  kind: true,
  originalName: true,
  mimeType: true,
  sizeBytes: true,
  scanStatus: true,
  createdAt: true,
  appointmentId: true,
} as const;

export class MedicalDocumentService {
  constructor(private readonly db: PrismaClient) {}

  async upload(input: { patientId: string; userId: string; fileName: string; bytes: Uint8Array }) {
    if (input.bytes.byteLength === 0) throw new DomainError("The file is empty", 400, "DOCUMENT_EMPTY");
    if (input.bytes.byteLength > MAX_DOCUMENT_BYTES) throw new DomainError("Each file must be smaller than 3 MB", 413, "DOCUMENT_TOO_LARGE");
    const detected = detectDocumentType(input.bytes);
    if (!detected) throw new DomainError("Only valid PDF, JPG and PNG files are accepted", 415, "DOCUMENT_TYPE");

    const pending = await this.db.medicalDocument.count({
      where: { patientId: input.patientId, appointmentId: null, deletedAt: null, kind: detected.kind, scanStatus: { in: ["APPROVED", "NOT_SCANNED"] } },
    });
    const limit = detected.kind === "PDF" ? MAX_PDFS : MAX_IMAGES;
    if (pending >= limit) {
      throw new DomainError(detected.kind === "PDF" ? "You can attach one PDF per appointment" : "You can attach up to two images per appointment", 409, "DOCUMENT_LIMIT");
    }

    try {
      await ensurePrivateBucket();
    } catch (error) {
      console.error("documents.bucket_unavailable", error);
      throw new DomainError("The document could not be safely stored. Please retry later.", 503, "DOCUMENT_STORAGE_UNAVAILABLE");
    }

    const storagePath = `${input.patientId}/${randomUUID()}.${detected.extension}`;
    const storage = createAdminSupabase().storage.from(MEDICAL_DOCUMENT_BUCKET);
    const { error } = await storage.upload(storagePath, input.bytes, {
      contentType: detected.mimeType,
      cacheControl: "0",
      upsert: false,
    });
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
          scanStatus: "NOT_SCANNED",
        },
        select: documentSelect,
      });
    } catch (error) {
      const { error: removalError } = await storage.remove([storagePath]);
      if (removalError) console.error("documents.cleanup_failed", { storagePath, error: removalError });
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
      where: { appointmentId, deletedAt: null, scanStatus: { in: ["APPROVED", "NOT_SCANNED"] } },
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

  /** Throws unless the ids are the patient's own available files, unattached or already on this replayed appointment. */
  async assertAttachable(patientId: string, documentIds: string[], existingAppointmentId?: string) {
    if (documentIds.length === 0) return;
    const unique = [...new Set(documentIds)];
    const documents = await this.db.medicalDocument.findMany({
      where: {
        id: { in: unique },
        patientId,
        deletedAt: null,
        scanStatus: { in: ["APPROVED", "NOT_SCANNED"] },
        OR: [
          { appointmentId: null },
          ...(existingAppointmentId ? [{ appointmentId: existingAppointmentId }] : []),
        ],
      },
      select: { id: true, kind: true },
    });
    if (documents.length !== unique.length) throw new DomainError("One or more documents are not available. Remove and upload them again.", 409, "DOCUMENT_UNAVAILABLE");
    if (documents.filter((doc) => doc.kind === "PDF").length > MAX_PDFS || documents.filter((doc) => doc.kind === "IMAGE").length > MAX_IMAGES) {
      throw new DomainError("Attach at most one PDF and two images", 400, "DOCUMENT_LIMIT");
    }
  }

  async attach(appointmentId: string, patientId: string, documentIds: string[]) {
    if (documentIds.length === 0) return;
    await this.db.medicalDocument.updateMany({
      where: { id: { in: [...new Set(documentIds)] }, patientId, appointmentId: null, deletedAt: null, scanStatus: { in: ["APPROVED", "NOT_SCANNED"] } },
      data: { appointmentId },
    });
  }

  /** Authorises the owner or treating doctor and returns a short-lived inline or download URL. */
  async signedUrlFor(
    documentId: string,
    viewer: { userId: string; patientId?: string | null; doctorId?: string | null },
    options: { download?: boolean } = {},
  ) {
    const document = await this.db.medicalDocument.findFirst({
      where: { id: documentId, deletedAt: null, scanStatus: { in: ["APPROVED", "NOT_SCANNED"] } },
      include: { appointment: { select: { doctorId: true } } },
    });
    const isOwner = !!viewer.patientId && document?.patientId === viewer.patientId;
    const isTreatingDoctor = !!viewer.doctorId && !!document?.appointment && document.appointment.doctorId === viewer.doctorId;
    if (!document || (!isOwner && !isTreatingDoctor)) throw new DomainError("Document not found", 404);

    await ensurePrivateBucket();
    const { data, error } = await createAdminSupabase()
      .storage.from(MEDICAL_DOCUMENT_BUCKET)
      .createSignedUrl(document.storagePath, SIGNED_URL_SECONDS, options.download ? { download: true } : {});
    if (error || !data) throw new DomainError("Unable to open the file", 502, "STORAGE_FAILED");

    if (!isOwner) {
      await this.db.auditLog.create({
        data: {
          action: options.download ? "medical_document.downloaded" : "medical_document.viewed",
          entityType: "medical_document",
          entityId: document.id,
          actorUserId: viewer.userId,
          after: { appointmentId: document.appointmentId },
        },
      });
    }
    return data.signedUrl;
  }
}
