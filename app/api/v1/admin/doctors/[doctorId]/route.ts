import { NextResponse } from "next/server";
import { prisma } from "@/src/server/db";
import { requireRole } from "@/src/server/auth/require-user";
import { jsonError, jsonOk } from "@/src/server/http";
import { AdminDoctorService } from "@/src/server/services/admin-doctor-service";
import { doctorAccessSchema } from "@/src/server/validation/admin-and-notes";
import { createAdminSupabase } from "@/src/lib/supabase/admin";

export const runtime = "nodejs";

/** Revoke (DEACTIVATE) or restore (REACTIVATE) a doctor's access to the system. */
export async function PATCH(request: Request, context: { params: Promise<{ doctorId: string }> }) {
  try {
    const actor = await requireRole(["ADMIN", "SUPERADMIN"]);
    const { doctorId } = await context.params;
    const parsed = doctorAccessSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid request" }, { status: 400 });
    }
    const service = new AdminDoctorService(prisma);
    const actorRef = { userId: actor.user.id, roleCodes: actor.roleCodes };
    const supabase = createAdminSupabase();

    if (parsed.data.action === "DEACTIVATE") {
      const result = await service.deactivate({ doctorId, actor: actorRef, reason: parsed.data.reason, cancelUpcoming: parsed.data.cancelUpcoming });
      // Ban blocks new sign-ins at the identity provider; global sign-out revokes live sessions.
      await supabase.auth.admin.updateUserById(result.authSubject, { ban_duration: "876000h" });
      await prisma.trustedDevice.updateMany({ where: { user: { authSubject: result.authSubject }, revokedAt: null }, data: { revokedAt: new Date() } });
      await supabase.auth.admin.signOut(result.authSubject, "global").catch(() => undefined);
      return jsonOk({ doctorId, status: "DISABLED", cancelledAppointments: result.cancelledAppointments, refundsRequired: result.refundsRequired });
    }

    const result = await service.reactivate({ doctorId, actor: actorRef });
    await supabase.auth.admin.updateUserById(result.authSubject, { ban_duration: "none" });
    return jsonOk({ doctorId, status: "ACTIVE" });
  } catch (error) {
    return jsonError(error);
  }
}
