import { requireDoctorContext } from "@/src/server/auth/require-user";
import { AvailabilityTabs } from "@/src/components/availability-tabs";

export default async function DoctorAvailabilityPage() {
  const ctx = await requireDoctorContext();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Availability</h1>
        <p className="text-sm text-slate-600">
          Set your recurring weekly hours, add one-off leave, and control exactly how patients can book with you.
        </p>
      </div>
      <AvailabilityTabs doctorId={ctx.doctorId} />
    </div>
  );
}


