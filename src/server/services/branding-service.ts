import { randomUUID } from "node:crypto";
import { createAdminSupabase } from "@/src/lib/supabase/admin";
import { prisma } from "@/src/server/db";
import { DomainError } from "@/src/server/errors";
import { detectImageType } from "@/src/server/lib/image-type";

export const BRANDING_BUCKET = "site-branding";
export const MAX_BRANDING_IMAGE_BYTES = 3 * 1024 * 1024;
const SETTING_KEY = "login_branding";

export type LoginBranding = {
  /** null means "use the bundled default artwork". */
  imageUrl: string | null;
  imagePath: string | null;
  headline: string;
  subheadline: string;
};

export const DEFAULT_LOGIN_BRANDING: LoginBranding = {
  imageUrl: null,
  imagePath: null,
  headline: "Compassionate care, scheduled with confidence.",
  subheadline: "Book specialists, manage visits and securely access your health records with Himalayan Care Hospital.",
};

function parse(value: unknown): LoginBranding {
  const raw = (typeof value === "object" && value !== null ? value : {}) as Partial<LoginBranding>;
  return {
    imageUrl: typeof raw.imageUrl === "string" ? raw.imageUrl : null,
    imagePath: typeof raw.imagePath === "string" ? raw.imagePath : null,
    headline: typeof raw.headline === "string" && raw.headline.trim() ? raw.headline : DEFAULT_LOGIN_BRANDING.headline,
    subheadline: typeof raw.subheadline === "string" && raw.subheadline.trim() ? raw.subheadline : DEFAULT_LOGIN_BRANDING.subheadline,
  };
}

/** Never throws: the sign-in page must render even when settings are unavailable. */
export async function getLoginBranding(): Promise<LoginBranding> {
  try {
    const row = await prisma.siteSetting.findUnique({ where: { key: SETTING_KEY } });
    return row ? parse(row.value) : DEFAULT_LOGIN_BRANDING;
  } catch (error) {
    console.error("branding.load_failed", error);
    return DEFAULT_LOGIN_BRANDING;
  }
}

async function save(next: LoginBranding, userId: string) {
  await prisma.siteSetting.upsert({
    where: { key: SETTING_KEY },
    create: { key: SETTING_KEY, value: next, updatedById: userId },
    update: { value: next, updatedById: userId },
  });
  return next;
}

async function removeObject(path: string | null) {
  if (path) await createAdminSupabase().storage.from(BRANDING_BUCKET).remove([path]).catch(() => undefined);
}

let bucketReady: Promise<void> | null = null;
function ensureBucket() {
  bucketReady ??= (async () => {
    const { error } = await createAdminSupabase().storage.createBucket(BRANDING_BUCKET, {
      public: true,
      fileSizeLimit: MAX_BRANDING_IMAGE_BYTES,
      allowedMimeTypes: ["image/jpeg", "image/png", "image/webp"],
    });
    if (error && !/already exists|duplicate/i.test(error.message)) throw error;
  })().catch((error) => {
    bucketReady = null;
    throw error;
  });
  return bucketReady;
}

export async function updateLoginText(input: { headline: string; subheadline: string }, userId: string) {
  const current = await getLoginBranding();
  return save({ ...current, ...input }, userId);
}

export async function uploadLoginImage(bytes: Uint8Array, userId: string) {
  if (bytes.byteLength === 0) throw new DomainError("The file is empty", 400, "IMAGE_EMPTY");
  if (bytes.byteLength > MAX_BRANDING_IMAGE_BYTES) throw new DomainError("The image must be smaller than 3 MB", 413, "IMAGE_TOO_LARGE");
  const detected = detectImageType(bytes);
  if (!detected) throw new DomainError("Only JPG, PNG and WebP images are accepted", 415, "IMAGE_TYPE");

  await ensureBucket();
  const path = `login/${randomUUID()}.${detected.extension}`;
  const storage = createAdminSupabase().storage.from(BRANDING_BUCKET);
  const { error } = await storage.upload(path, bytes, { contentType: detected.mimeType, upsert: false });
  if (error) throw new DomainError("Unable to store the image, please try again", 502, "STORAGE_FAILED");

  const current = await getLoginBranding();
  const saved = await save({ ...current, imagePath: path, imageUrl: storage.getPublicUrl(path).data.publicUrl }, userId);
  await removeObject(current.imagePath);
  return saved;
}

export async function resetLoginImage(userId: string) {
  const current = await getLoginBranding();
  const saved = await save({ ...current, imagePath: null, imageUrl: null }, userId);
  await removeObject(current.imagePath);
  return saved;
}
