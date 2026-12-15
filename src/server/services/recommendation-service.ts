import type { PrismaClient } from "@/src/generated/prisma/client";
import { AvailabilityService } from "@/src/server/services/availability-service";
import { isOpenEndedlyOffline } from "@/src/server/lib/doctor-status";

export class RecommendationService {
  constructor(private readonly db: PrismaClient) {}

  async recommend(input: {
    departmentId?: string;
    date: string;
    visitType?: "NEW" | "FOLLOW_UP" | "TELEHEALTH" | "PROCEDURE" | "ROUTINE_CHECKUP" | "WALK_IN";
    limit?: number;
    patientDateOfBirth?: Date | null;
  }) {
    const doctors = (
      await this.db.doctor.findMany({
        where: {
          active: true,
          ...(input.departmentId ? { departments: { some: { departmentId: input.departmentId } } } : {}),
        },
        include: { user: true, departments: { include: { department: true } } },
      })
    ).filter((doctor) => !isOpenEndedlyOffline(doctor, new Date()));
    const availability = new AvailabilityService(this.db);
    const visitType = input.visitType ?? "NEW";
    const recommendations = [];
    for (const doctor of doctors) {
      const slots = await availability.listSlots(doctor.id, input.date, visitType, {
        patientDateOfBirth: input.patientDateOfBirth,
      });
      const primary = doctor.departments.find((row) => row.isPrimary)?.department ?? doctor.departments[0]?.department;
      for (const slot of slots.slice(0, 3)) {
        recommendations.push({
          doctorId: doctor.id,
          doctorName: doctor.user.displayName,
          departmentId: primary?.id,
          departmentName: primary?.name,
          startsAt: slot.startsAt,
          endsAt: slot.endsAt,
          estimatedMinutes: slot.estimatedMinutes,
        });
      }
    }
    recommendations.sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
    return recommendations.slice(0, input.limit ?? 12);
  }
}
