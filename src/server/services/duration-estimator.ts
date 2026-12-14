import type { AppointmentPriority, Prisma, PrismaClient, VisitType } from "@/src/generated/prisma/client";

export type DurationFeatures = {
  visitType: VisitType;
  defaultDurationMinutes: number;
  patientDateOfBirth?: Date | null;
  appointmentDate: Date | string;
};

export type VisitDurationBounds = {
  minMinutes: number;
  maxMinutes: number;
  defaultMinutes: number;
};

export const SCHEDULING_POLICY = {
  ageBasedRules: [{ minimumAge: 65, additionalMinutes: 15 }],
  maximumAppointmentMinutes: 240,
} as const;

/**
 * Clinic-wide reserved-slot durations per visit type, used whenever a doctor has not configured
 * their own `VisitTypeDuration` override. These limits apply to the base duration; policy
 * adjustments are added afterward and bounded only by the system-wide safety maximum.
 */
export const DEFAULT_VISIT_DURATIONS: Record<VisitType, VisitDurationBounds> = {
  NEW: { minMinutes: 15, maxMinutes: 120, defaultMinutes: 30 },
  FOLLOW_UP: { minMinutes: 15, maxMinutes: 20, defaultMinutes: 15 },
  TELEHEALTH: { minMinutes: 15, maxMinutes: 20, defaultMinutes: 15 },
  PROCEDURE: { minMinutes: 30, maxMinutes: 60, defaultMinutes: 45 },
  ROUTINE_CHECKUP: { minMinutes: 20, maxMinutes: 20, defaultMinutes: 20 },
  WALK_IN: { minMinutes: 15, maxMinutes: 20, defaultMinutes: 15 },
};

export function patientAgeInYears(dateOfBirth: Date | null | undefined, appointmentDate: Date | string) {
  if (!dateOfBirth) return null;
  const appointmentDay =
    typeof appointmentDate === "string" ? appointmentDate : appointmentDate.toISOString().slice(0, 10);
  const [year, month, day] = appointmentDay.split("-").map(Number);
  let age = year - dateOfBirth.getUTCFullYear();
  const monthDifference = month - (dateOfBirth.getUTCMonth() + 1);
  if (monthDifference < 0 || (monthDifference === 0 && day < dateOfBirth.getUTCDate())) age -= 1;
  return age;
}

/** Deterministic, rules-based duration estimator; no trained model is used. */
export class DurationEstimator {
  /**
   * Clamps the base duration to the visit-type range, applies the age adjustment, then enforces
   * the system-wide maximum. Triage priority is deliberately independent of reserved duration.
   */
  estimate(features: DurationFeatures, configuredBounds?: VisitDurationBounds) {
    const defaults = DEFAULT_VISIT_DURATIONS[features.visitType];
    const bounds =
      configuredBounds ??
      (features.visitType === "NEW"
        ? { ...defaults, defaultMinutes: features.defaultDurationMinutes }
        : defaults);
    let minutes = Math.min(bounds.maxMinutes, Math.max(bounds.minMinutes, bounds.defaultMinutes));
    const age = patientAgeInYears(features.patientDateOfBirth, features.appointmentDate);
    const ageRule = SCHEDULING_POLICY.ageBasedRules.find((rule) => age !== null && age >= rule.minimumAge);
    minutes += ageRule?.additionalMinutes ?? 0;
    return Math.min(SCHEDULING_POLICY.maximumAppointmentMinutes, minutes);
  }
}

export async function resolveAppointmentDuration(
  db: PrismaClient | Prisma.TransactionClient,
  input: DurationFeatures & { doctorId: string },
  estimator = new DurationEstimator(),
) {
  const configuredBounds = await db.visitTypeDuration.findUnique({
    where: { doctorId_visitType: { doctorId: input.doctorId, visitType: input.visitType } },
  });
  return estimator.estimate(input, configuredBounds ?? undefined);
}

export function priorityScore(priority: AppointmentPriority, startsAt: Date, now: Date) {
  const base = priority === "EMERGENCY" ? 1000 : priority === "URGENT" ? 500 : 100;
  const waitMinutes = Math.max(0, (now.getTime() - startsAt.getTime()) / 60_000);
  return Math.round(base + waitMinutes);
}
