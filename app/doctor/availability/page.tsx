import { requireDoctorContext } from "@/src/server/auth/require-user";
import { AvailabilityCalendar } from "@/src/components/availability-calendar";
import { AvailabilityRuleEditor } from "@/src/components/availability-rule-editor";
import { VisitDurationEditor } from "@/src/components/visit-duration-editor";

export default async function DoctorAvailabilityPage() {
  const ctx = await requireDoctorContext();
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold">Availability</h1>
        <p className="text-sm text-slate-600">
          Set your recurring weekly hours below. The calendar preview shows exactly what patients will see when they
          book with you.
        </p>
      </div>
      <section aria-labelledby="calendar-preview-heading" className="rounded-2xl border border-(--line) bg-white p-6">
        <h2 id="calendar-preview-heading" className="mb-3 font-semibold">
          Patient-facing preview
        </h2>
        <AvailabilityCalendar doctorId={ctx.doctorId} />
      </section>
      <section aria-labelledby="rules-heading">
        <h2 id="rules-heading" className="mb-3 font-semibold">
          Weekly schedule rules
        </h2>
        <AvailabilityRuleEditor />
      </section>
      <section aria-labelledby="durations-heading">
        <h2 id="durations-heading" className="mb-1 font-semibold">
          Reserved slot durations
        </h2>
        <p className="mb-3 text-sm text-slate-600">
          Set how long each visit type reserves on your calendar. Bookings are always kept within these min/max bounds.
        </p>
        <VisitDurationEditor />
      </section>
    </div>
  );
}

