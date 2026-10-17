import { prisma } from "@/src/server/db";
import { z } from "zod";
import { jsonError, jsonOk } from "@/src/server/http";
import { requirePatientContext } from "@/src/server/auth/require-patient";
import { BookingService } from "@/src/server/services/booking-service";
import { WaitlistService } from "@/src/server/services/waitlist-service";
import { DomainError } from "@/src/server/errors";

export const runtime = "nodejs";

const cancelBodySchema = z.object({
  reasonCode: z.enum(["SCHEDULE_CONFLICT", "FEELING_BETTER", "OTHER_PROVIDER", "COST", "BOOKED_BY_MISTAKE", "OTHER"]).optional(),
  note: z.string().trim().max(300).optional(),
});

const REASON_LABEL = {
  SCHEDULE_CONFLICT: "Schedule conflict",
  FEELING_BETTER: "Feeling better",
  OTHER_PROVIDER: "Seeing another provider",
  COST: "Cost",
  BOOKED_BY_MISTAKE: "Booked by mistake",
  OTHER: "Other",
} as const;

export async function POST(request: Request, context: { params: Promise<{ appointmentId: string }> }) {
  try {
    const patient = await requirePatientContext();
    const { appointmentId } = await context.params;
    const body = cancelBodySchema.safeParse(await request.json().catch(() => ({})));
    if (!body.success) throw new DomainError("Please shorten your reason to 300 characters", 400, "VALIDATION");
    if (body.data.reasonCode === "OTHER" && !body.data.note) throw new DomainError("Please tell us a little more", 400, "VALIDATION");
    const reason = [
      "Cancelled by patient",
      body.data.reasonCode ? REASON_LABEL[body.data.reasonCode] : null,
      body.data.note || null,
    ]
      .filter(Boolean)
      .join(": ");
    const appointment = await prisma.appointment.findUnique({ where: { id: appointmentId } });
    if (!appointment || appointment.patientId !== patient.patientId) throw new DomainError("Appointment not found", 404);
    const cancelled = await new BookingService(prisma).cancel(appointmentId, patient.user.id, reason, { applyPatientRefundPolicy: true });
    const waitlist = new WaitlistService(prisma);
    await waitlist.cancelForAppointment(appointmentId).catch((error) => {
      console.error("waitlist.cancelForAppointment.failed", error);
    });
    // Cancelling frees capacity: see if a waitlisted patient for the same doctor/date can be seated.
    const preferredDate = new Date(cancelled.startsAt.toISOString().slice(0, 10));
    await waitlist.notifyNext(cancelled.doctorId, preferredDate).catch((error) => {
      console.error("waitlist.notifyNext.failed", error);
    });
    return jsonOk({ id: cancelled.id, status: cancelled.status });
  } catch (error) {
    return jsonError(error);
  }
}
