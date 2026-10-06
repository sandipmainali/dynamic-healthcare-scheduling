import Link from "next/link";
import { requirePatientContext } from "@/src/server/auth/require-user";
import { prisma } from "@/src/server/db";
import { AppointmentsBrowser } from "@/src/components/appointments-browser";
import { PageHeader, ui } from "@/src/components/ui";
import { listPatientAppointments } from "@/src/server/services/patient-appointment-list";

export const dynamic = "force-dynamic";

export default async function AppointmentsPage() {
  const patient = await requirePatientContext();
  const upcoming = await listPatientAppointments(prisma, { patientId: patient.patientId, scope: "upcoming" });

  return (
    <div className="space-y-6">
      <PageHeader
        title="My appointments"
        description="Your upcoming visits appear first. Past appointments load when you ask for them."
        actions={<Link href="/book" className={ui.primary}>New booking</Link>}
      />
      <AppointmentsBrowser initialUpcoming={upcoming.appointments} initialCursor={upcoming.nextCursor} />
    </div>
  );
}
