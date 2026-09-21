"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, formatWhen } from "@/src/lib/api";
import { PaymentMethodPicker } from "@/src/components/payment-method-picker";

export function AppointmentActions({
  appointmentId,
  status,
  offers,
  consultationFeeMinor,
  feeCurrency,
}: {
  appointmentId: string;
  status: string;
  offers: Array<{ id: string; proposedStartsAt: string }>;
  consultationFeeMinor: number;
  feeCurrency: string;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  async function cancel() {
    setError(null);
    try {
      await api(`/api/v1/appointments/${appointmentId}/cancel`, { method: "POST" });
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Cancel failed");
    }
  }

  async function confirmAttendance(attending: boolean) {
    setError(null);
    try {
      await api(`/api/v1/appointments/${appointmentId}/confirm-attendance`, {
        method: "POST",
        body: JSON.stringify({ attending }),
      });
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not confirm attendance");
    }
  }

  async function decide(offerId: string, decision: "ACCEPT" | "REJECT") {
    setError(null);
    try {
      await api(`/api/v1/appointments/${appointmentId}/transfer`, {
        method: "POST",
        body: JSON.stringify({ offerId, decision }),
      });
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Transfer decision failed");
    }
  }

  return (
    <div className="space-y-4">
      {["HELD", "PENDING_PAYMENT"].includes(status) ? (
        <PaymentMethodPicker appointmentId={appointmentId} amountMinor={consultationFeeMinor} currency={feeCurrency} onCashConfirmed={() => router.refresh()} />
      ) : null}
      <div className="space-y-3 rounded-2xl border border-(--line) bg-white p-6">
        <h2 className="font-medium">Actions</h2>
        {error ? <p className="text-sm text-rose-700">{error}</p> : null}
        {status === "CONFIRMED" ? (
          <div className="flex gap-2">
            <button type="button" onClick={() => void confirmAttendance(true)} className="rounded-lg bg-teal-800 px-3 py-2 text-sm text-white">
              I will attend
            </button>
            <button type="button" onClick={() => void confirmAttendance(false)} className="rounded-lg border border-(--line) px-3 py-2 text-sm">
              I cannot attend
            </button>
          </div>
        ) : null}
        {["HELD", "PENDING_PAYMENT", "CONFIRMED"].includes(status) ? (
          <button type="button" onClick={() => void cancel()} className="rounded-lg border border-rose-200 px-3 py-2 text-sm text-rose-800">
            Cancel appointment
          </button>
        ) : null}
        {offers.map((offer) => (
          <div key={offer.id} className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm">
            <p>Transfer offered for {formatWhen(offer.proposedStartsAt)}</p>
            <div className="mt-2 flex gap-2">
              <button type="button" onClick={() => void decide(offer.id, "ACCEPT")} className="rounded bg-teal-800 px-3 py-1 text-white">
                Accept
              </button>
              <button type="button" onClick={() => void decide(offer.id, "REJECT")} className="rounded border px-3 py-1">
                Reject
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
