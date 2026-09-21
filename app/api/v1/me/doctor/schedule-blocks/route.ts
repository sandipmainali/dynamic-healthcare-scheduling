import { NextResponse } from "next/server";
import { prisma } from "@/src/server/db";
import { jsonError, jsonOk } from "@/src/server/http";
import { requireDoctorContext } from "@/src/server/auth/require-user";
import { scheduleBlockSchema } from "@/src/server/validation/availability";

export const runtime = "nodejs";

const CONFLICTING_STATUSES = ["CANCELLED", "NO_SHOW", "RESCHEDULED", "EXPIRED"] as const;

async function countAffectedAppointments(doctorId: string, startsAt: Date, endsAt: Date) {
  return prisma.appointment.count({
    where: {
      doctorId,
      startsAt: { lt: endsAt },
      endsAt: { gt: startsAt },
      status: { notIn: [...CONFLICTING_STATUSES] },
    },
  });
}

/**
 * One-off schedule exceptions (leave, a conference day, an admin meeting) that override the
 * recurring weekly template for specific date/time ranges. Every block reports how many already
 * booked appointments fall inside it so the doctor can see the real-world impact before — and
 * after — creating it, and reschedule/cancel those visits accordingly.
 */
export async function GET() {
  try {
    const doctor = await requireDoctorContext();
    const blocks = await prisma.scheduleBlock.findMany({
      where: { doctorId: doctor.doctorId },
      orderBy: { startsAt: "desc" },
    });
    const now = new Date();
    const results = await Promise.all(
      blocks.map(async (block) => ({
        ...block,
        affectedAppointments: await countAffectedAppointments(doctor.doctorId, block.startsAt, block.endsAt),
        isPast: block.endsAt < now,
      })),
    );
    return jsonOk({ blocks: results });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  try {
    const doctor = await requireDoctorContext();
    const parsed = scheduleBlockSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Invalid request", issues: parsed.error.flatten() }, { status: 400 });

    const block = await prisma.scheduleBlock.create({
      data: {
        doctorId: doctor.doctorId,
        startsAt: parsed.data.startsAt,
        endsAt: parsed.data.endsAt,
        kind: parsed.data.kind,
        reason: parsed.data.reason,
        createdById: doctor.user.id,
      },
    });
    const affectedAppointments = await countAffectedAppointments(doctor.doctorId, block.startsAt, block.endsAt);
    return jsonOk({ block: { ...block, affectedAppointments, isPast: false } }, 201);
  } catch (error) {
    return jsonError(error);
  }
}
