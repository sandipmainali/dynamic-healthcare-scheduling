import { revalidatePath } from "next/cache";
import { requireDoctorContext } from "@/src/server/auth/require-user";
import { requireStaffMfa } from "@/src/server/auth/mfa";
import { DomainError } from "@/src/server/errors";
import { jsonError, jsonOk } from "@/src/server/http";
import { MAX_DOCTOR_PHOTO_BYTES, removeDoctorPhoto, uploadDoctorPhoto } from "@/src/server/services/doctor-photo-service";

export const runtime = "nodejs";

/** Replaces the signed-in doctor's profile photo (multipart `file`). */
export async function POST(request: Request) {
  try {
    const doctor = await requireDoctorContext({ allowInvited: true });
    await requireStaffMfa();
    const declared = Number(request.headers.get("content-length") ?? 0);
    if (declared > MAX_DOCTOR_PHOTO_BYTES + 64 * 1024) throw new DomainError("The photo must be smaller than 3 MB", 413, "IMAGE_TOO_LARGE");
    const file = (await request.formData().catch(() => null))?.get("file");
    if (!(file instanceof File)) throw new DomainError("Choose a photo to upload", 400);
    const photoUrl = await uploadDoctorPhoto(doctor.doctorId, new Uint8Array(await file.arrayBuffer()));
    revalidatePath("/doctor", "layout");
    return jsonOk({ photoUrl }, 201);
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE() {
  try {
    const doctor = await requireDoctorContext({ allowInvited: true });
    await requireStaffMfa();
    await removeDoctorPhoto(doctor.doctorId);
    revalidatePath("/doctor", "layout");
    return jsonOk({ photoUrl: null });
  } catch (error) {
    return jsonError(error);
  }
}
