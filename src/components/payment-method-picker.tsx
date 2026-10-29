"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { api, formatMoney } from "@/src/lib/api";
import { StripeCardPayment } from "@/src/components/stripe-card-payment";

type CheckoutResult = {
  checkoutUrl: string | null;
  provider?: "STRIPE" | "ESEWA" | "CASH";
  clientSecret?: string | null;
  appointmentStatus?: string;
  form?: Record<string, string>;
  instructions?: string;
};

type Provider = "STRIPE" | "ESEWA" | "CASH";

const PROVIDERS: { id: Provider; label: string; blurb: string }[] = [
  { id: "STRIPE", label: "Card (Stripe)", blurb: "Pay securely by debit or credit card." },
  { id: "ESEWA", label: "eSewa", blurb: "Redirect to eSewa to pay from your wallet." },
  { id: "CASH", label: "Pay at the clinic", blurb: "Reserve now; pay at reception on your visit day before check-in." },
];

/**
 * Submits a same-origin auto-posting HTML form to the eSewa payment gateway. eSewa's classic
 * signed-form flow requires a real browser form POST (not a fetch redirect), so we build one on
 * the fly, mirroring the payload `PaymentService.createEsewaCheckout` already signs server-side.
 */
function submitEsewaForm(actionUrl: string, fields: Record<string, string>) {
  const form = document.createElement("form");
  form.method = "POST";
  form.action = actionUrl;
  for (const [name, value] of Object.entries(fields)) {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = name;
    input.value = value;
    form.appendChild(input);
  }
  document.body.appendChild(form);
  form.submit();
}

/**
 * Payment step used both by the booking wizard (first payment for a freshly held appointment) and
 * the appointment detail page (retrying payment on a HELD/PENDING_PAYMENT appointment). Lets the
 * patient pick a provider, then hands off to the right redirect flow.
 */
export function PaymentMethodPicker({
  appointmentId,
  amountMinor,
  currency,
  onCashConfirmed,
  onBack,
}: {
  appointmentId: string;
  amountMinor: number;
  currency: string;
  onCashConfirmed?: () => void;
  onBack?: () => void;
}) {
  const [provider, setProvider] = useState<Provider>("STRIPE");
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cashInstructions, setCashInstructions] = useState<string | null>(null);
  const [stripeClientSecret, setStripeClientSecret] = useState<string | null>(null);
  const checkoutIdempotencyKey = useRef<string | null>(null);

  async function pay() {
    setPending(true);
    setError(null);
    try {
      const result = await api<CheckoutResult>("/api/v1/payments/checkout", {
        method: "POST",
        // Retain the key across a transport retry, so a lost response cannot create a second
        // Checkout Session (or charge) for the same patient action.
        headers: { "idempotency-key": (checkoutIdempotencyKey.current ??= crypto.randomUUID()) },
        body: JSON.stringify({ appointmentId, provider }),
      });
      if (result.provider === "ESEWA" && result.checkoutUrl && result.form) {
        submitEsewaForm(result.checkoutUrl, result.form);
        return;
      }
      if (result.provider === "STRIPE" && result.clientSecret) {
        setStripeClientSecret(result.clientSecret);
        return;
      }
      if (result.provider === "STRIPE" && result.appointmentStatus === "CONFIRMED") {
        router.push(`/appointments/${appointmentId}?checkout=success`);
        router.refresh();
        return;
      }
      if (result.checkoutUrl) {
        window.location.href = result.checkoutUrl;
        return;
      }
      // CASH (or a zero-fee visit already auto-confirmed server-side): nothing to redirect to.
      setCashInstructions(result.instructions ?? "Your visit is reserved. Please settle the fee at the reception desk.");
      onCashConfirmed?.();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Payment could not be started");
    } finally {
      setPending(false);
    }
  }

  if (cashInstructions) {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-900">
        <p className="font-semibold">Booking reserved</p>
        <p className="mt-1">{cashInstructions}</p>
      </div>
    );
  }

  if (stripeClientSecret) {
    return (
      <div className="space-y-4 rounded-2xl border border-(--line) bg-white p-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold">Card payment</h2>
            <p className="mt-1 text-sm text-slate-600">Enter your payment details securely below.</p>
          </div>
          <span className="text-lg font-semibold text-teal-800">{formatMoney(amountMinor, currency)}</span>
        </div>
        <StripeCardPayment appointmentId={appointmentId} clientSecret={stripeClientSecret} />
      </div>
    );
  }

  return (
    <div className="space-y-5 rounded-2xl border border-(--line) bg-white p-4 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-teal-800">Step 7 of 8</p>
          <h2 className="mt-1 text-xl font-semibold text-slate-900">Secure payment</h2>
          <p className="mt-1 text-sm text-slate-600">
            {provider === "CASH"
              ? "Your cash reservation is held until the clinic's payment deadline. Pay at reception when you arrive."
              : "Your appointment is held for 10 minutes while online payment is verified."}
          </p>
        </div>
        <span className="rounded-full bg-teal-50 px-3 py-1 text-lg font-bold text-teal-900">{formatMoney(amountMinor, currency)}</span>
      </div>
      <div className="grid gap-3">
        {PROVIDERS.map((option) => (
          <label
            key={option.id}
            className={`cursor-pointer rounded-xl border p-3 text-sm transition ${
              provider === option.id ? "border-teal-700 bg-teal-50" : "border-(--line) bg-white"
            }`}
          >
            <input
              type="radio"
              name="payment-provider"
              className="sr-only"
              checked={provider === option.id}
              onChange={() => {
                checkoutIdempotencyKey.current = null;
                setStripeClientSecret(null);
                setProvider(option.id);
              }}
            />
            <div className="font-medium text-slate-900">{option.label}</div>
            <div className="mt-1 text-xs text-slate-500">{option.blurb}</div>
          </label>
        ))}
      </div>
      <div className="rounded-xl bg-slate-50 p-4 text-sm text-slate-700">
        {provider === "STRIPE" ? (
          <><strong>Protected by Stripe.</strong> Your card details are entered into Stripe&apos;s secure, PCI-compliant checkout and are never stored by this clinic.</>
        ) : provider === "ESEWA" ? (
          <><strong>Handled by the eSewa payment gateway.</strong> You&apos;ll be redirected to eSewa&apos;s secure UAT checkout. We only receive the verified payment result.</>
        ) : (
          <><strong>Pay at the clinic.</strong> Your booking stays pending until reception records the cash payment. We recommend arriving 15-20 minutes early; first visits may need extra registration time.</>
        )}
      </div>
      {error ? <p className="text-sm text-rose-700">{error}</p> : null}
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
        <button type="button" onClick={onBack} className="min-h-11 rounded-lg border border-slate-400 px-4 py-2.5 text-sm font-semibold text-slate-900 hover:bg-slate-50">Back</button>
        <button type="button" disabled={pending} onClick={() => void pay()} className="min-h-11 rounded-lg bg-teal-800 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60 sm:min-w-64">
          {pending ? "Preparing payment…" : provider === "CASH" ? "Reserve & pay at clinic" : provider === "STRIPE" ? "Continue to secure card payment" : `Continue with eSewa · ${formatMoney(amountMinor, currency)}`}
        </button>
      </div>
    </div>
  );
}
