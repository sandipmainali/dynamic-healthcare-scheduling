export type ClinicalStatus = "AVAILABLE" | "BUSY" | "UNAVAILABLE" | "EMERGENCY";

type StatusFields = { clinicalStatus: ClinicalStatus; statusUntil: Date | null };

/** A timed status that has run out reads as AVAILABLE without needing a background job. */
export function effectiveStatus(doctor: StatusFields, now: Date): ClinicalStatus {
  if (doctor.clinicalStatus !== "AVAILABLE" && doctor.statusUntil && doctor.statusUntil <= now) return "AVAILABLE";
  return doctor.clinicalStatus;
}

/** The period during which new bookings must be refused, or null when there is none. */
export function activeStatusWindow(doctor: StatusFields, now: Date): { startsAt: Date; endsAt: Date } | null {
  if (effectiveStatus(doctor, now) === "AVAILABLE" || !doctor.statusUntil) return null;
  return { startsAt: now, endsAt: doctor.statusUntil };
}

/** Legacy open-ended Emergency/Unavailable: no new bookings at all until someone clears it. */
export function isOpenEndedlyOffline(doctor: StatusFields, now: Date) {
  const status = effectiveStatus(doctor, now);
  return (status === "UNAVAILABLE" || status === "EMERGENCY") && !doctor.statusUntil;
}
