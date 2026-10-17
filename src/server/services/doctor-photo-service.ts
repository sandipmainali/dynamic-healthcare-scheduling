import { randomUUID } from "node:crypto";
import { createAdminSupabase } from "@/src/lib/supabase/admin";
import { prisma } from "@/src/server/db";
import { DomainError } from "@/src/server/errors";
import { detectImageType } from "@/src/server/lib/image-type";

export const DOCTOR_PHOTO_BUCKET = "doctor-photos";
export const MAX_DOCTOR_PHOTO_BYTES = 3 * 1024 * 1024;

let bucketReady: Promise<void> | null = null;
function ensureBucket() {
  bucketReady ??= (async () => {
    const { error } = await createAdminSupabase().storage.createBucket(DOCTOR_PHOTO_BUCKET, {
      // Doctors' portraits are shown to patients while booking, like a hospital's "find a doctor" page.
      public: true,
      fileSizeLimit: MAX_DOCTOR_PHOTO_BYTES,
      allowedMimeTypes: ["image/jpeg", "image/png", "image/webp"],
    });
    if (error && !/already exists|duplicate/i.test(error.message)) throw error;
  })().catch((error) => {
    bucketReady = null;
    throw error;
  });
  return bucketReady;
}

function pathFromUrl(url: string | null) {
  const marker = `/${DOCTOR_PHOTO_BUCKET}/`;
  const index = url?.indexOf(marker) ?? -1;
  return url && index >= 0 ? url.slice(index + marker.length).split("?")[0] : null;
}

async function removeObject(url: string | null) {
  const path = pathFromUrl(url);
  if (path) await createAdminSupabase().storage.from(DOCTOR_PHOTO_BUCKET).remove([path]).catch(() => undefined);
}

export async function uploadDoctorPhoto(doctorId: string, bytes: Uint8Array) {
  if (bytes.byteLength === 0) throw new DomainError("The file is empty", 400, "IMAGE_EMPTY");
  if (bytes.byteLength > MAX_DOCTOR_PHOTO_BYTES) throw new DomainError("The photo must be smaller than 3 MB", 413, "IMAGE_TOO_LARGE");
  // The file signature decides the type; the declared MIME type and file name are client-controlled.
  const detected = detectImageType(bytes);
  if (!detected) throw new DomainError("Only JPG, PNG and WebP photos are accepted", 415, "IMAGE_TYPE");

  await ensureBucket();
  const path = `${doctorId}/${randomUUID()}.${detected.extension}`;
  const storage = createAdminSupabase().storage.from(DOCTOR_PHOTO_BUCKET);
  const { error } = await storage.upload(path, bytes, { contentType: detected.mimeType, upsert: false });
  if (error) throw new DomainError("Unable to store the photo, please try again", 502, "STORAGE_FAILED");

  const previous = await prisma.doctor.findUnique({ where: { id: doctorId }, select: { photoUrl: true } });
  const photoUrl = storage.getPublicUrl(path).data.publicUrl;
  try {
    await prisma.doctor.update({ where: { id: doctorId }, data: { photoUrl } });
  } catch (cause) {
    await storage.remove([path]);
    throw cause;
  }
  await removeObject(previous?.photoUrl ?? null);
  return photoUrl;
}

export async function removeDoctorPhoto(doctorId: string) {
  const previous = await prisma.doctor.findUnique({ where: { id: doctorId }, select: { photoUrl: true } });
  await prisma.doctor.update({ where: { id: doctorId }, data: { photoUrl: null } });
  await removeObject(previous?.photoUrl ?? null);
}
