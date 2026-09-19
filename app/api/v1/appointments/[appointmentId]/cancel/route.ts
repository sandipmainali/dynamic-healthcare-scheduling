import { prisma } from "@/src/server/db";
import { jsonError, jsonOk } from "@/src/server/http";
import { requirePatientContext } from "@/src/server/auth/require-patient";
import { BookingService } from "@/src/server/services/booking-service";
import { WaitlistService } from "@/src/server/services/waitlist-service";
import { DomainError } from "@/src/server/errors";

export const runtime = "nodejs";

export async function POST(_request: Request, context: { params: Promise<{ appointmentId: string }> }) {
  try {
    const patient = await requirePatientContext();
    const { appointmentId } = await context.params;
    const appointment = await prisma.appointment.findUnique({ where: { id: appointmentId } });
    if (!appointment || appointment.patientId !== patient.patientId) throw new DomainError("Appointment not found", 404);
    const cancelled = await new BookingService(prisma).cancel(appointmentId, patient.user.id);
    // Cancelling frees capacity: see if a waitlisted patient for the same doctor/date can be seated.
    const preferredDate = new Date(cancelled.startsAt.toISOString().slice(0, 10));
    await new WaitlistService(prisma).notifyNext(cancelled.doctorId, preferredDate).catch((error) => {
      console.error("waitlist.notifyNext.failed", error);
    });
    return jsonOk({ id: cancelled.id, status: cancelled.status });
  } catch (error) {
    return jsonError(error);
  }
}
