import { revalidatePath } from "next/cache";
import { requireRole } from "@/src/server/auth/require-user";
import { DomainError } from "@/src/server/errors";
import { jsonError, jsonOk } from "@/src/server/http";
import { getLoginBranding, MAX_BRANDING_IMAGE_BYTES, resetLoginImage, updateLoginText, uploadLoginImage } from "@/src/server/services/branding-service";
import { loginBrandingTextSchema } from "@/src/server/validation/admin-and-notes";

export const runtime = "nodejs";

const ADMINS = ["ADMIN", "SUPERADMIN"];

function refreshAuthPages() {
  revalidatePath("/login");
  revalidatePath("/signup");
}

export async function GET() {
  try {
    await requireRole(ADMINS);
    return jsonOk({ branding: await getLoginBranding() });
  } catch (error) {
    return jsonError(error);
  }
}

/** Updates the headline and description shown over the sign-in image. */
export async function PUT(request: Request) {
  try {
    const actor = await requireRole(ADMINS);
    const parsed = loginBrandingTextSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) throw new DomainError(parsed.error.issues[0]?.message ?? "Invalid request", 400, "VALIDATION");
    const branding = await updateLoginText(parsed.data, actor.user.id);
    refreshAuthPages();
    return jsonOk({ branding });
  } catch (error) {
    return jsonError(error);
  }
}

/** Replaces the sign-in image (multipart `file`). */
export async function POST(request: Request) {
  try {
    const actor = await requireRole(ADMINS);
    const declared = Number(request.headers.get("content-length") ?? 0);
    if (declared > MAX_BRANDING_IMAGE_BYTES + 64 * 1024) throw new DomainError("The image must be smaller than 3 MB", 413, "IMAGE_TOO_LARGE");
    const file = (await request.formData().catch(() => null))?.get("file");
    if (!(file instanceof File)) throw new DomainError("Choose an image to upload", 400);
    const branding = await uploadLoginImage(new Uint8Array(await file.arrayBuffer()), actor.user.id);
    refreshAuthPages();
    return jsonOk({ branding }, 201);
  } catch (error) {
    return jsonError(error);
  }
}

/** Restores the bundled default artwork. */
export async function DELETE() {
  try {
    const actor = await requireRole(ADMINS);
    const branding = await resetLoginImage(actor.user.id);
    refreshAuthPages();
    return jsonOk({ branding });
  } catch (error) {
    return jsonError(error);
  }
}
