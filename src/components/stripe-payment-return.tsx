"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type PaymentReturnState = "success" | "cancel" | undefined;

/**
 * Stripe's redirect is a user-experience signal, not proof of payment. The
 * authenticated API state is polled briefly while the signed webhook updates the
 * appointment ledger. This avoids trusting a forgeable query string and gives a
 * patient a clear outcome if webhook delivery is slightly delayed.
 */
export function StripePaymentReturn({
  appointmentId,
  appointmentStatus,
  checkout,
}: {
  appointmentId: string;
  appointmentStatus: string;
  checkout: PaymentReturnState;
}) {
  const router = useRouter();
  const [status, setStatus] = useState(appointmentStatus);
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    if (checkout !== "success" || status === "CONFIRMED") return;
    let attempts = 0;
    const interval = window.setInterval(async () => {
      attempts += 1;
      try {
        // Ask the server to verify with Stripe directly; the webhook may be delayed or absent.
        const sync = await fetch("/api/v1/payments/stripe/sync", {
          method: "POST",
          credentials: "include",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ appointmentId }),
        });
        if (sync.ok) {
          const value = (await sync.json()) as { status: string };
          setStatus(value.status);
          if (value.status === "CONFIRMED") {
            window.clearInterval(interval);
            router.refresh();
            return;
          }
        }
        const response = await fetch(`/api/v1/appointments/${appointmentId}`, { credentials: "include", cache: "no-store" });
        if (response.ok) {
          const value = (await response.json()) as { status: string };
          setStatus(value.status);
          if (value.status === "CONFIRMED") {
            window.clearInterval(interval);
            router.refresh();
            return;
          }
        }
      } catch {
        // Keep the patient on a safe, non-confirmed state. The webhook continues independently.
      }
      if (attempts >= 12) {
        window.clearInterval(interval);
        setTimedOut(true);
      }
    }, 2_000);
    return () => window.clearInterval(interval);
  }, [appointmentId, checkout, router, status]);

  if (checkout === "cancel") {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5" role="status">
        <p className="font-semibold text-amber-900">Payment was cancelled.</p>
        <p className="mt-1 text-sm text-amber-800">No appointment confirmation was made. You may safely try payment again while the hold is active.</p>
      </div>
    );
  }

  if (checkout !== "success") return null;
  if (status === "CONFIRMED") {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5" role="status">
        <p className="font-semibold text-emerald-900">Payment received — your appointment is confirmed.</p>
        <p className="mt-1 text-sm text-emerald-800">Your confirmation was recorded by the clinic. Please arrive a few minutes early and bring valid photo ID.</p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-sky-200 bg-sky-50 p-5" role="status" aria-live="polite">
      <p className="font-semibold text-sky-950">Confirming your payment securely…</p>
      <p className="mt-1 text-sm text-sky-900">
        {timedOut
          ? "Stripe has returned you to the clinic, but confirmation is still being processed. Do not pay again; refresh this page shortly or contact reception with your appointment reference."
          : "We are waiting for the payment provider’s signed confirmation. Do not close this page or submit another payment."}
      </p>
    </div>
  );
}
