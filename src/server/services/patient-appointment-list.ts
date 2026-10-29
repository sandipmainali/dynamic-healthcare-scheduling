import type { Prisma, PrismaClient } from "@/src/generated/prisma/client";

export type AppointmentScope = "upcoming" | "history";
export const APPOINTMENT_PAGE_SIZE = 10;

export type PatientAppointmentRow = {
  id: string;
  reference: string;
  status: string;
  visitType: string;
  startsAt: string;
  endsAt: string;
  estimatedMinutes: number;
  delayMinutes: number;
  consultationFeeMinor: number;
  feeCurrency: string;
  doctorName: string | null;
  departmentName: string;
};

function upcomingWhere(now: Date): Prisma.AppointmentWhereInput {
  return {
    OR: [
      { status: { in: ["CHECKED_IN", "IN_CONSULTATION"] } },
      { status: "CONFIRMED", endsAt: { gt: now } },
      {
        status: { in: ["HELD", "PENDING_PAYMENT"] },
        holdExpiresAt: { gt: now },
      },
    ],
  };
}

export function isAwaitingPayment(
  appointment: { consultationFeeMinor: number; payments: { amountMinor: number; status: string }[] },
) {
  const paidMinor = appointment.payments
    .filter((payment) => payment.status === "PAID")
    .reduce((sum, payment) => sum + payment.amountMinor, 0);
  return paidMinor < appointment.consultationFeeMinor;
}

export async function countPatientAppointmentsAwaitingPayment(db: PrismaClient, patientId: string, now: Date) {
  const appointments = await db.appointment.findMany({
    where: {
      patientId,
      status: { in: ["HELD", "PENDING_PAYMENT"] },
      holdExpiresAt: { gt: now },
    },
    select: {
      consultationFeeMinor: true,
      payments: { where: { status: "PAID" }, select: { amountMinor: true, status: true } },
    },
  });
  return appointments.filter(isAwaitingPayment).length;
}

/** Cursor-paginated appointments. "history" is deliberately only queried when the patient asks for it. */
export async function listPatientAppointments(
  db: PrismaClient,
  input: { patientId: string; scope: AppointmentScope; cursor?: string | null; limit?: number },
) {
  const now = new Date();
  const limit = Math.min(Math.max(input.limit ?? APPOINTMENT_PAGE_SIZE, 1), 25);
  const active = upcomingWhere(now);
  const rows = await db.appointment.findMany({
    where: { patientId: input.patientId, ...(input.scope === "upcoming" ? active : { NOT: active }) },
    include: { doctor: { include: { user: { select: { displayName: true } } } }, department: { select: { name: true } } },
    orderBy: [{ startsAt: input.scope === "upcoming" ? "asc" : "desc" }, { id: "asc" }],
    take: limit + 1,
    ...(input.cursor ? { cursor: { id: input.cursor }, skip: 1 } : {}),
  });
  const page = rows.slice(0, limit);
  const appointments: PatientAppointmentRow[] = page.map((row) => ({
    id: row.id,
    reference: row.publicReference,
    status: row.status,
    visitType: row.visitType,
    startsAt: row.startsAt.toISOString(),
    endsAt: row.endsAt.toISOString(),
    estimatedMinutes: row.estimatedMinutes,
    delayMinutes: row.delayMinutes,
    consultationFeeMinor: row.consultationFeeMinor,
    feeCurrency: row.feeCurrency,
    doctorName: row.doctor.user.displayName,
    departmentName: row.department.name,
  }));
  return { appointments, nextCursor: rows.length > limit ? page[page.length - 1].id : null };
}
