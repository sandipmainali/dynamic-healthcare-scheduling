export type BookingProfile = {
  givenName: string | null;
  familyName: string | null;
  dateOfBirth: Date | null;
  phoneE164: string | null;
};

export function isPatientProfileComplete(profile: BookingProfile, today = new Date()) {
  const dateOfBirth = profile.dateOfBirth?.getTime();
  const todayUtc = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  return (
    Boolean(profile.givenName?.trim()) &&
    Boolean(profile.familyName?.trim()) &&
    dateOfBirth !== undefined &&
    Number.isFinite(dateOfBirth) &&
    dateOfBirth <= todayUtc &&
    /^\+977\d{10}$/.test(profile.phoneE164 ?? "")
  );
}
