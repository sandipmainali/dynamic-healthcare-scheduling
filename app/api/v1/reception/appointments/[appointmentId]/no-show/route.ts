import { requireRole } from "@/src/server/auth/require-user";
import { prisma } from "@/src/server/db";
import { jsonError, jsonOk, UUID_RE } from "@/src/server/http";
import { DomainError } from "@/src/server/errors";
import { ReceptionService } from "@/src/server/services/reception-service";

export const runtime = "nodejs";

export async function POST(_request: Request, context: { params: Promise<{ appointmentId: string }> }) {
  try {
    const staff = await requireRole(["RECEPTIONIST", "ADMIN", "SUPERADMIN"]);
    const { appointmentId } = await context.params;
    if (!UUID_RE.test(appointmentId)) throw new DomainError("Invalid appointment id", 400, "INVALID_ID");
    const result = await new ReceptionService(prisma).markNoShow(appointmentId, staff.user.id);
    return jsonOk(result);
  } catch (error) {
    return jsonError(error);
  }
}
