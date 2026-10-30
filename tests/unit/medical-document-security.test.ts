import { afterEach, describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@/src/generated/prisma/client";
import { MedicalDocumentService, detectDocumentType, MAX_DOCUMENT_BYTES } from "@/src/server/services/medical-document-service";

const storage = vi.hoisted(() => ({
  getBucket: vi.fn(),
  createBucket: vi.fn(),
  upload: vi.fn(),
  remove: vi.fn(),
  createSignedUrl: vi.fn(),
}));

vi.mock("@/src/lib/supabase/admin", () => ({
  createAdminSupabase: () => ({
    storage: {
      getBucket: storage.getBucket,
      createBucket: storage.createBucket,
      from: () => ({
        upload: storage.upload,
        remove: storage.remove,
        createSignedUrl: storage.createSignedUrl,
      }),
    },
  }),
}));

const validPdf = new TextEncoder().encode("%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF\n");
const validJpeg = new Uint8Array([
  0xff, 0xd8, 0xff, 0xc0, 0x00, 0x0b, 0x08, 0x00, 0x01, 0x00, 0x01, 0x01, 0x01, 0x11, 0x00, 0xff, 0xda, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3f, 0x00, 0x00, 0xff, 0xd9,
]);
const validPng = new Uint8Array(
  Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg==", "base64"),
);
const allowedMimeTypes = ["application/pdf", "image/jpeg", "image/png"];

function fakeDatabase() {
  const calls: string[] = [];
  const db = {
    medicalDocument: {
      count: vi.fn(async () => 0),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        calls.push("database");
        return { id: "document-id", ...data, createdAt: new Date(), appointmentId: null };
      }),
    },
  } as unknown as PrismaClient;
  return { db, calls };
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe("medical document uploads without malware scanning", () => {
  it("accepts only structurally valid PDF, JPEG, and PNG files", () => {
    expect(detectDocumentType(validPdf)?.mimeType).toBe("application/pdf");
    expect(detectDocumentType(validJpeg)?.mimeType).toBe("image/jpeg");
    expect(detectDocumentType(validPng)?.mimeType).toBe("image/png");
    expect(detectDocumentType(new Uint8Array([0xff, 0xd8, 0xff, 0x00, 0xff, 0xd9]))).toBeNull();
    expect(detectDocumentType(new TextEncoder().encode("%PDF-1.7"))).toBeNull();
    expect(detectDocumentType(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).toBeNull();
  });

  it("stores structurally valid files privately and labels them as not malware-scanned", async () => {
    const { db, calls } = fakeDatabase();
    storage.getBucket.mockResolvedValue({
      data: { public: false, allowed_mime_types: allowedMimeTypes },
      error: null,
    });
    storage.upload.mockImplementation(async () => {
      calls.push("storage");
      return { error: null };
    });
    const service = new MedicalDocumentService(db);

    const document = await service.upload({ patientId: "patient-id", userId: "user-id", fileName: "patient.pdf", bytes: validPdf });

    expect(calls).toEqual(["storage", "database"]);
    expect(storage.upload).toHaveBeenCalledOnce();
    expect(document.scanStatus).toBe("NOT_SCANNED");
    expect(document.mimeType).toBe("application/pdf");
  });

  it("fails closed if the permanent bucket is public", async () => {
    const { db } = fakeDatabase();
    storage.getBucket.mockResolvedValue({
      data: { public: true, allowed_mime_types: allowedMimeTypes },
      error: null,
    });
    const service = new MedicalDocumentService(db);

    await expect(service.upload({ patientId: "patient-id", userId: "user-id", fileName: "patient.pdf", bytes: validPdf })).rejects.toMatchObject({
      code: "DOCUMENT_STORAGE_UNAVAILABLE",
      status: 503,
    });
    expect(storage.upload).not.toHaveBeenCalled();
    expect(db.medicalDocument.create).not.toHaveBeenCalled();
  });

  it("allows inline viewing and confirmed downloads through separate private URLs", async () => {
    const document = {
      id: "document-id",
      patientId: "patient-id",
      appointmentId: null,
      storagePath: "patient-id/document.pdf",
      scanStatus: "NOT_SCANNED",
      appointment: null,
    };
    const findFirst = vi.fn(async () => document);
    const db = { medicalDocument: { findFirst } } as unknown as PrismaClient;
    storage.getBucket.mockResolvedValue({
      data: { public: false, allowed_mime_types: allowedMimeTypes },
      error: null,
    });
    storage.createSignedUrl.mockResolvedValue({ data: { signedUrl: "https://private.example/download" }, error: null });
    const service = new MedicalDocumentService(db);

    await expect(service.signedUrlFor("document-id", { userId: "user-id", patientId: "patient-id" })).resolves.toBe(
      "https://private.example/download",
    );
    await expect(service.signedUrlFor("document-id", { userId: "user-id", patientId: "patient-id" }, { download: true })).resolves.toBe(
      "https://private.example/download",
    );
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ scanStatus: { in: ["APPROVED", "NOT_SCANNED"] } }) }),
    );
    expect(storage.createSignedUrl).toHaveBeenNthCalledWith(1, "patient-id/document.pdf", 60, {});
    expect(storage.createSignedUrl).toHaveBeenNthCalledWith(2, "patient-id/document.pdf", 60, { download: true });
  });

  it("does not issue URLs for documents that remain rejected", async () => {
    const findFirst = vi.fn(async () => null);
    const db = { medicalDocument: { findFirst } } as unknown as PrismaClient;
    const service = new MedicalDocumentService(db);

    await expect(service.signedUrlFor("legacy-document-id", { userId: "user-id", patientId: "patient-id" })).rejects.toMatchObject({ status: 404 });
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ scanStatus: { in: ["APPROVED", "NOT_SCANNED"] } }) }),
    );
    expect(storage.createSignedUrl).not.toHaveBeenCalled();
  });

  it("rejects uploads larger than the per-file limit before storage", async () => {
    const { db } = fakeDatabase();
    const service = new MedicalDocumentService(db);

    await expect(
      service.upload({ patientId: "patient-id", userId: "user-id", fileName: "large.pdf", bytes: new Uint8Array(MAX_DOCUMENT_BYTES + 1) }),
    ).rejects.toMatchObject({ code: "DOCUMENT_TOO_LARGE" });
    expect(storage.upload).not.toHaveBeenCalled();
    expect(db.medicalDocument.create).not.toHaveBeenCalled();
  });
});
