import type { AppointmentPriority, VisitType } from "@/src/generated/prisma/client";

export type DurationFeatures = {
  visitType: VisitType;
  priority: AppointmentPriority;
  defaultDurationMinutes: number;
  patientAgeYears?: number | null;
};

/** Deterministic estimator until the Python ML service is wired. */
export class DurationEstimator {
  estimate(features: DurationFeatures) {
    const multipliers: Record<VisitType, number> = {
      NEW: 1.25,
      FOLLOW_UP: 1,
      TELEHEALTH: 0.85,
      PROCEDURE: 1.6,
      ROUTINE_CHECKUP: 0.9,
      WALK_IN: 1.1,
    };
    let minutes = Math.round(features.defaultDurationMinutes * multipliers[features.visitType]);
    if ((features.patientAgeYears ?? 0) >= 65) minutes += 5;
    if (features.priority === "URGENT") minutes += 5;
    if (features.priority === "EMERGENCY") minutes += 10;
    return Math.min(240, Math.max(10, minutes));
  }
}

export function priorityScore(priority: AppointmentPriority, startsAt: Date, now: Date) {
  const base = priority === "EMERGENCY" ? 1000 : priority === "URGENT" ? 500 : 100;
  const waitMinutes = Math.max(0, (now.getTime() - startsAt.getTime()) / 60_000);
  return Math.round(base + waitMinutes);
}
