import { BookingWizard } from "@/src/components/booking-wizard";
import { requirePatientContext } from "@/src/server/auth/require-user";
import { isPatientProfileComplete } from "@/src/server/lib/patient-profile";
import { redirect } from "next/navigation";

export default async function BookPage() {
  const patient = await requirePatientContext();
  if (!isPatientProfileComplete(patient.user.patient)) redirect("/profile?booking=required");

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Book an appointment</h1>
      <p className="text-slate-600">Choose a department. The engine ranks the next open slots; you pick the time.</p>
      <BookingWizard />
    </div>
  );
}
