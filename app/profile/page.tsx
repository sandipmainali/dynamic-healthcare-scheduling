"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { DoctorProfileForm } from "@/src/components/doctor-profile-form";
import { PatientDetailsForm } from "@/src/components/patient-details-form";
import { StaffProfileForm } from "@/src/components/staff-profile-form";
import { dashboardHrefForRoles } from "@/src/lib/profile-navigation";

type Profile = {
  displayName: string | null;
  email: string;
  status: string;
  roles: string[];
  doctor: {
    licenseNo: string;
    photoUrl: string | null;
    education: string | null;
    specialization: string | null;
    experienceYears: number | null;
    consultationTimezone: string;
    defaultDurationMinutes: number;
  } | null;
  patient: {
    medicalRecordNo: string;
    givenName: string;
    familyName: string;
    dateOfBirth: string | null;
    gender: "FEMALE" | "MALE" | "OTHER" | "UNDISCLOSED";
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
  } | null;
};

function isProfile(value: unknown): value is Profile {
  if (!value || typeof value !== "object") return false;
  const profile = value as Partial<Profile>;
  return (
    typeof profile.email === "string" &&
    typeof profile.status === "string" &&
    Array.isArray(profile.roles) &&
    (profile.patient === null || typeof profile.patient === "object") &&
    (profile.doctor === null || typeof profile.doctor === "object")
  );
}

export default function ProfilePage() {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [message, setMessage] = useState("Loading your profile…");
  const [bookingRequired] = useState(
    () => typeof window !== "undefined" && new URLSearchParams(window.location.search).get("booking") === "required",
  );
  const isDoctor = profile?.roles.includes("DOCTOR") ?? false;
  const isAdmin = profile?.roles.some((role) => ["ADMIN", "SUPERADMIN"].includes(role)) ?? false;
  const isReceptionist = profile?.roles.includes("RECEPTIONIST") ?? false;
  const isStaff = profile?.roles.some((role) => ["DOCTOR", "RECEPTIONIST", "ADMIN", "SUPERADMIN"].includes(role)) ?? false;

  useEffect(() => {
    let active = true;
    void fetch("/api/v1/me", { credentials: "include", cache: "no-store" })
      .then(async (response) => {
        const body = await response.json().catch(() => null);
        if (body?.code === "MFA_REQUIRED") {
          router.replace("/security/mfa");
          return;
        }
        if (!response.ok) throw new Error(body?.error ?? "Unable to load your profile.");
        if (!isProfile(body)) throw new Error("The profile response was invalid. Please refresh or contact support.");
        if (active) {
          setProfile(body);
          setMessage("");
        }
      })
      .catch((error: unknown) => {
        if (active) setMessage(error instanceof Error ? error.message : "Unable to load your profile.");
      });
    return () => {
      active = false;
    };
  }, [router]);

  if (!profile) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:py-10">
        <div role={message.includes("Unable") ? "alert" : "status"} className="rounded-2xl border border-(--line) bg-white p-6 text-sm text-slate-700 shadow-sm">{message}</div>
      </main>
    );
  }

  if (!isStaff && profile.patient) {
    return (
      <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:py-10">
        <Link href={dashboardHrefForRoles(profile.roles)} className="mb-5 inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-950">
          <span aria-hidden="true">←</span> Back to my dashboard
        </Link>
        <PatientDetailsForm initialPatient={profile.patient} email={profile.email} displayName={profile.displayName} bookingRequired={bookingRequired} />
      </main>
    );
  }

  if (isDoctor && !isAdmin && !isReceptionist) {
    return (
      <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:py-10">
        <Link href="/doctor" className="mb-5 inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-950">
          <span aria-hidden="true">←</span> Back to my dashboard
        </Link>
        <DoctorProfileForm profile={{ displayName: profile.displayName, email: profile.email, status: profile.status, doctor: profile.doctor }} />
      </main>
    );
  }

  if (isStaff) {
    return (
      <main className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6 lg:py-10">
        <StaffProfileForm
          displayName={profile.displayName}
          email={profile.email}
          status={profile.status}
          roles={profile.roles}
          backHref={dashboardHrefForRoles(profile.roles)}
        />
        {isDoctor && profile.doctor ? (
          <div className="mt-6">
            <DoctorProfileForm profile={{ displayName: profile.displayName, email: profile.email, status: profile.status, doctor: profile.doctor }} />
          </div>
        ) : null}
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:py-10">
      <div className="rounded-2xl border border-(--line) bg-white p-6 shadow-sm">
        <p className="text-sm text-slate-600">Signed in as</p>
        <h1 className="mt-1 text-2xl font-semibold text-slate-950">{profile.displayName ?? profile.email}</h1>
        <p className="mt-2 text-sm text-slate-600">Your account is managed by the hospital administration team.</p>
      </div>
    </main>
  );
}
