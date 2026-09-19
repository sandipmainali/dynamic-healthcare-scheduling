import type { AppointmentPriority, VisitType } from "@/src/generated/prisma/client";

export type DurationFeatures = {
  visitType: VisitType;
  priority: AppointmentPriority;
  defaultDurationMinutes: number;
  patientAgeYears?: number | null;
};

export type VisitDurationBounds = {
  minMinutes: number;
  maxMinutes: number;
  defaultMinutes: number;
};

/**
 * Clinic-wide reserved-slot durations per visit type, used whenever a doctor has not configured
 * their own `VisitTypeDuration` override. These match the standard reserved-slot policy: new
 * consultation 30-35 min, follow-up 15-20 min, telehealth 15-20 min, procedure 30-60 min, routine
 * checkup 20 min, walk-in 15-20 min.
 */
export const DEFAULT_VISIT_DURATIONS: Record<VisitType, VisitDurationBounds> = {
  NEW: { minMinutes: 30, maxMinutes: 35, defaultMinutes: 30 },
  FOLLOW_UP: { minMinutes: 15, maxMinutes: 20, defaultMinutes: 15 },
  TELEHEALTH: { minMinutes: 15, maxMinutes: 20, defaultMinutes: 15 },
  PROCEDURE: { minMinutes: 30, maxMinutes: 60, defaultMinutes: 45 },
  ROUTINE_CHECKUP: { minMinutes: 20, maxMinutes: 20, defaultMinutes: 20 },
  WALK_IN: { minMinutes: 15, maxMinutes: 20, defaultMinutes: 15 },
};

/** Deterministic estimator until the Python ML service is wired. */
export class DurationEstimator {
  /**
   * Resolves the reserved-slot duration for a visit: starts from the doctor's configured
   * duration (or the clinic-wide default for the visit type), applies small acuity adjustments,
   * then clamps to the configured min/max so the reserved slot policy is always honoured.
   */
  estimate(features: DurationFeatures, bounds: VisitDurationBounds = DEFAULT_VISIT_DURATIONS[features.visitType]) {
    let minutes = bounds.defaultMinutes;
    if ((features.patientAgeYears ?? 0) >= 65) minutes += 5;
    if (features.priority === "URGENT") minutes += 5;
    if (features.priority === "EMERGENCY") minutes += 10;
    return Math.min(bounds.maxMinutes, Math.max(bounds.minMinutes, minutes));
  }
}

export function priorityScore(priority: AppointmentPriority, startsAt: Date, now: Date) {
  const base = priority === "EMERGENCY" ? 1000 : priority === "URGENT" ? 500 : 100;
  const waitMinutes = Math.max(0, (now.getTime() - startsAt.getTime()) / 60_000);
  return Math.round(base + waitMinutes);
}
