import { BookingWizard } from "@/src/components/booking-wizard";

export default function BookPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Book an appointment</h1>
      <p className="text-slate-600">Choose a department. The engine ranks the next open slots; you pick the time.</p>
      <BookingWizard />
    </div>
  );
}
