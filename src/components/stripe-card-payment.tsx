"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { loadStripe } from "@stripe/stripe-js";
import { CheckoutElementsProvider, PaymentElement, useCheckoutElements } from "@stripe/react-stripe-js/checkout";

const publishableKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
const stripePromise = publishableKey ? loadStripe(publishableKey) : null;

function StripeCardForm({ appointmentId }: { appointmentId: string }) {
  const checkoutState = useCheckoutElements();
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (checkoutState.type === "loading") {
    return <p className="text-sm text-slate-600" role="status">Loading secure card form…</p>;
  }
  if (checkoutState.type === "error") {
    return <p className="text-sm text-rose-700" role="alert">{checkoutState.error.message}</p>;
  }
  const checkout = checkoutState.checkout;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    const returnUrl = `${window.location.origin}/appointments/${appointmentId}?checkout=success`;
    const result = await checkout.confirm({ returnUrl, redirect: "if_required" });
    if (result.type === "error") {
      setError(result.error.message);
      setSubmitting(false);
      return;
    }
    // For a card payment Stripe may finish in-page; redirect to the same confirmation view so
    // it can wait for the signed webhook instead of treating this client result as final proof.
    router.push(`/appointments/${appointmentId}?checkout=success`);
    router.refresh();
  }

  return (
    <form onSubmit={(event) => void submit(event)} className="space-y-4" noValidate>
      <PaymentElement options={{ layout: "accordion" }} />
      {error ? <p className="text-sm text-rose-700" role="alert">{error}</p> : null}
      <button
        type="submit"
        disabled={submitting || !checkout.canConfirm}
        className="rounded-lg bg-teal-800 px-4 py-2.5 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-60"
      >
        {submitting ? "Confirming payment…" : "Pay securely by card"}
      </button>
      <p className="text-xs text-slate-500">Card details are collected by Stripe&apos;s secure Payment Element and never pass through this clinic application.</p>
    </form>
  );
}

export function StripeCardPayment({ appointmentId, clientSecret }: { appointmentId: string; clientSecret: string }) {
  if (!stripePromise) {
    return <p className="text-sm text-rose-700" role="alert">Card payments are unavailable because the Stripe publishable key is not configured.</p>;
  }

  return (
    <CheckoutElementsProvider
      stripe={stripePromise}
      options={{
        clientSecret,
        elementsOptions: {
          appearance: {
            theme: "stripe",
            variables: { colorPrimary: "#115e59", borderRadius: "8px" },
          },
        },
      }}
    >
      <StripeCardForm appointmentId={appointmentId} />
    </CheckoutElementsProvider>
  );
}
