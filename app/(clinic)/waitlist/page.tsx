import { requirePatientContext } from "@/src/server/auth/require-user";
import { WaitlistPanel } from "@/src/components/waitlist-panel";

export default async function WaitlistPage() {
  await requirePatientContext();
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">Your waiting list</h1>
        <p className="text-slate-600">
          Requests you&apos;ve made for doctors with no open slots. You&apos;ll be notified here the moment a slot opens, in
          priority order.
        </p>
      </div>
      <WaitlistPanel />
    </div>
  );
}
