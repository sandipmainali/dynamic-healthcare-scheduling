import { prisma } from "@/src/server/db";
import { jsonError, jsonOk } from "@/src/server/http";
import { requireDoctorContext } from "@/src/server/auth/require-user";
import { WeeklyTemplateService } from "@/src/server/services/weekly-template-service";

export const runtime = "nodejs";

/**
 * Returns the doctor's full Sunday–Saturday weekly template in one call: for each day, whether
 * it's switched on, the gross working hours, configured breaks, slot interval, and a raw slot
 * preview — everything the "Weekly Template" dashboard needs to render without per-day fetches.
 */
export async function GET() {
  try {
    const doctor = await requireDoctorContext();
    const service = new WeeklyTemplateService(prisma);
    const days = await service.getWeek(doctor.doctorId);
    return jsonOk({ days });
  } catch (error) {
    return jsonError(error);
  }
}
