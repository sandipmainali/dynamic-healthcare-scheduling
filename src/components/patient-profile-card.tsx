type PatientProfileSummary = {
  medicalRecordNo: string;
  givenName: string;
  familyName: string;
  dateOfBirth: string | null;
  gender: string;
  bloodGroup: string | null;
  phoneE164: string | null;
  addressLine1: string | null;
  addressLine2: string | null;
  city: string | null;
  stateProvince: string | null;
  postalCode: string | null;
  country: string | null;
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
  emergencyContactRelation: string | null;
  allergies: string | null;
  chronicConditions: string | null;
  currentMedications: string | null;
  insuranceProvider: string | null;
  insurancePolicyNo: string | null;
};

function age(dateOfBirth: string | null): number | null {
  if (!dateOfBirth) return null;
  const ms = Date.now() - new Date(dateOfBirth).getTime();
  return Math.max(0, Math.floor(ms / (365.25 * 24 * 3600_000)));
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  if (!value) return null;
  return (
    <div>
      <dt className="text-slate-500">{label}</dt>
      <dd className="font-medium text-slate-900">{value}</dd>
    </div>
  );
}

/**
 * Read-only clinical snapshot of the patient shown to the doctor treating them (and to reception
 * staff) on the appointment detail page. Never rendered for other patients or unauthenticated
 * visitors — the caller is responsible for that access check, since only the treating clinician
 * needs this protected health information for this specific visit.
 */
export function PatientProfileCard({ patient }: { patient: PatientProfileSummary }) {
  const patientAge = age(patient.dateOfBirth);
  const address = [patient.addressLine1, patient.addressLine2, patient.city, patient.stateProvince, patient.postalCode, patient.country]
    .filter(Boolean)
    .join(", ");

  return (
    <div className="rounded-2xl border border-(--line) bg-white p-6">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">Patient profile</h2>
        <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-600">{patient.medicalRecordNo}</span>
      </div>
      <p className="mt-1 text-xs text-slate-500">
        Visible to you because you are treating this patient. Protected health information — do not share.
      </p>

      <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
        <Row label="Name" value={`${patient.givenName} ${patient.familyName}`} />
        <Row label="Age / gender" value={[patientAge !== null ? `${patientAge} yrs` : null, patient.gender].filter(Boolean).join(" · ")} />
        <Row label="Blood group" value={patient.bloodGroup} />
        <Row label="Phone" value={patient.phoneE164} />
        <Row label="Address" value={address || null} />
        <Row
          label="Emergency contact"
          value={
            patient.emergencyContactName
              ? `${patient.emergencyContactName}${patient.emergencyContactRelation ? ` (${patient.emergencyContactRelation})` : ""}${patient.emergencyContactPhone ? ` · ${patient.emergencyContactPhone}` : ""}`
              : null
          }
        />
        <Row label="Insurance" value={patient.insuranceProvider ? `${patient.insuranceProvider}${patient.insurancePolicyNo ? ` · ${patient.insurancePolicyNo}` : ""}` : null} />
      </dl>

      {patient.allergies || patient.chronicConditions || patient.currentMedications ? (
        <div className="mt-5 space-y-3 border-t border-(--line) pt-4 text-sm">
          {patient.allergies ? (
            <div className="rounded-lg bg-rose-50 p-3">
              <span className="font-semibold text-rose-800">Allergies:</span> <span className="text-rose-900">{patient.allergies}</span>
            </div>
          ) : null}
          {patient.chronicConditions ? (
            <Row label="Chronic conditions" value={patient.chronicConditions} />
          ) : null}
          {patient.currentMedications ? <Row label="Current medications" value={patient.currentMedications} /> : null}
        </div>
      ) : (
        <p className="mt-4 border-t border-(--line) pt-4 text-xs text-slate-500">
          No allergies, chronic conditions, or medications on file yet.
        </p>
      )}
    </div>
  );
}
