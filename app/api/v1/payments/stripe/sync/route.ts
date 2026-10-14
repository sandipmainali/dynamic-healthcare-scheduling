import { z } from "zod";
import { prisma } from "@/src/server/db";
import { jsonError, jsonOk } from "@/src/server/http";
import { requirePatientContext } from "@/src/server/auth/require-patient";
import { PaymentService } from "@/src/server/services/payment-service";
import { DomainError } from "@/src/server/errors";

export const runtime = "nodejs";

const bodySchema = z.object({ appointmentId: z.string().uuid() });

export async function POST(request: Request) {
  try {
    const parsed = bodySchema.safeParse(await request.json());
    if (!parsed.success) throw new DomainError("Invalid request", 400);
    const patient = await requirePatientContext();
    const appointment = await prisma.appointment.findUnique({ where: { id: parsed.data.appointmentId } });
    if (!appointment || appointment.patientId !== patient.patientId) throw new DomainError("Appointment not found", 404);
    return jsonOk(await new PaymentService(prisma).syncStripePayment(appointment.id));
  } catch (error) {
    return jsonError(error);
  }
}
