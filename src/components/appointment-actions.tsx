"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, formatWhen } from "@/src/lib/api";
import { PaymentMethodPicker } from "@/src/components/payment-method-picker";
import { Modal } from "@/src/components/modal";
import { quotePatientRefund, REFUND_POLICY_LINES } from "@/src/lib/refund-policy";

const CANCEL_REASONS = [
  { id: "SCHEDULE_CONFLICT", label: "I have a schedule conflict" },
  { id: "FEELING_BETTER", label: "I'm feeling better" },
  { id: "OTHER_PROVIDER", label: "I'm seeing another provider" },
  { id: "COST", label: "Cost" },
  { id: "BOOKED_BY_MISTAKE", label: "I booked by mistake" },
  { id: "OTHER", label: "Other" },
] as const;

export function AppointmentActions({
  appointmentId,
  status,
  offers,
  doctorName,
  departmentName,
  startsAt,
  paidMinor,
  consultationFeeMinor,
  feeCurrency,
}: {
  appointmentId: string;
  status: string;
  offers: Array<{ id: string; proposedStartsAt: string }>;
  doctorName: string;
  departmentName: string;
  startsAt: string;
  paidMinor: number;
  consultationFeeMinor: number;
  feeCurrency: string;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [reasonCode, setReasonCode] = useState("");
  const [note, setNote] = useState("");
  const [acknowledged, setAcknowledged] = useState(false);
  const [quoteNow, setQuoteNow] = useState(0);
  const needsNote = reasonCode === "OTHER" && !note.trim();
  const quote = paidMinor > 0 && quoteNow ? quotePatientRefund(new Date(startsAt), new Date(quoteNow), paidMinor) : null;
  const money = (minor: number) => `${feeCurrency} ${(minor / 100).toLocaleString("en-NP")}`;
  // Losing money needs an explicit acknowledgement so a stray tap can't do it.
  const needsAck = Boolean(quote && quote.retainedMinor > 0 && !acknowledged);

  async function cancel() {
    setError(null);
    setCancelling(true);
    try {
      await api(`/api/v1/appointments/${appointmentId}/cancel`, {
        method: "POST",
        body: JSON.stringify({ reasonCode: reasonCode || undefined, note: note.trim() || undefined }),
      });
      setCancelOpen(false);
      router.refresh();
    } catch (cause) {
      setCancelError(cause instanceof Error ? cause.message : "Cancel failed");
    } finally {
      setCancelling(false);
    }
  }

  function openCancel() {
    setReasonCode("");
    setNote("");
    setAcknowledged(false);
    setCancelError(null);
    setQuoteNow(Date.now());
    setCancelOpen(true);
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
          <button type="button" onClick={openCancel} className="min-h-11 rounded-lg border border-rose-300 px-4 py-2 text-sm font-semibold text-rose-800 hover:bg-rose-50">
            Cancel appointment
          </button>
        ) : null}
        <Modal
          open={cancelOpen}
          onClose={() => !cancelling && setCancelOpen(false)}
          title={`Cancel your appointment with ${doctorName}?`}
          description="Cancelling frees the slot for other patients."
        >
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void cancel();
            }}
            className="space-y-4"
          >
            <div className="rounded-xl border border-(--line) bg-slate-50 p-3 text-sm">
              <p className="font-semibold text-slate-900">{doctorName}</p>
              <p className="text-slate-700">{departmentName}</p>
              <p className="mt-1 text-slate-700">{formatWhen(startsAt)}</p>
            </div>
            {quote ? (
              <div role="status" className={`rounded-xl border p-3 text-sm ${quote.tier === "FULL" ? "border-emerald-300 bg-emerald-50 text-emerald-900" : quote.tier === "PARTIAL" ? "border-amber-300 bg-amber-50 text-amber-900" : "border-rose-300 bg-rose-50 text-rose-900"}`}>
                <p className="font-semibold">
                  {quote.tier === "FULL" ? `Full refund: ${money(quote.refundMinor)}` : quote.tier === "PARTIAL" ? `Partial refund: ${money(quote.refundMinor)} of ${money(paidMinor)}` : "No refund for this cancellation"}
                </p>
                <p className="mt-1">
                  {quote.tier === "FULL"
                    ? "You are cancelling more than 24 hours ahead."
                    : quote.tier === "PARTIAL"
                      ? `You are cancelling less than 24 hours ahead, so ${quote.percent}% is refunded.`
                      : "Visits cancelled less than 2 hours ahead are not refundable. You can reschedule instead by contacting the clinic."}{" "}
                  Refunds go back to your original payment method and can take 5–7 business days.
                </p>
              </div>
            ) : (
              <p className="rounded-lg bg-slate-50 p-3 text-xs text-slate-700">No online payment has been taken, so nothing will be charged or refunded.</p>
            )}
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium text-slate-800">Reason (optional)</legend>
              {CANCEL_REASONS.map((option) => (
                <label key={option.id} className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border px-3 text-sm ${reasonCode === option.id ? "border-teal-700 bg-teal-50" : "border-(--line)"}`}>
                  <input type="radio" name="cancel-reason" value={option.id} checked={reasonCode === option.id} onChange={() => setReasonCode(option.id)} className="h-4 w-4 accent-teal-800" />
                  {option.label}
                </label>
              ))}
            </fieldset>
            <label className="block text-sm font-medium text-slate-800">
              {reasonCode === "OTHER" ? "Please tell us more" : "Additional details (optional)"}
              <textarea
                value={note}
                onChange={(event) => setNote(event.target.value)}
                maxLength={300}
                rows={3}
                required={reasonCode === "OTHER"}
                className="mt-1 block w-full rounded-lg border border-slate-400 px-3 py-2 text-sm"
                placeholder="Do not include medical details here."
              />
              <span className="mt-1 block text-right text-xs font-normal text-slate-500">{note.length}/300</span>
            </label>
            {quote && quote.retainedMinor > 0 ? (
              <label className="flex cursor-pointer items-start gap-3 text-sm text-slate-900">
                <input type="checkbox" checked={acknowledged} onChange={(event) => setAcknowledged(event.target.checked)} className="mt-0.5 h-5 w-5 accent-rose-700" />
                <span>I understand {money(quote.retainedMinor)} will not be refunded.</span>
              </label>
            ) : null}
            <details className="text-xs text-slate-600">
              <summary className="min-h-8 cursor-pointer font-semibold text-teal-800">Refund policy</summary>
              <ul className="mt-1 list-disc space-y-1 pl-5">
                {REFUND_POLICY_LINES.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </details>
            {cancelError ? <p role="alert" className="text-sm text-rose-700">{cancelError}</p> : null}
            <div className="flex flex-col gap-2 sm:flex-row-reverse sm:justify-start">
              <button type="button" autoFocus disabled={cancelling} onClick={() => setCancelOpen(false)} className="min-h-12 rounded-lg bg-teal-800 px-5 py-2 text-sm font-semibold text-white hover:bg-teal-900">
                Keep appointment
              </button>
              <button type="submit" disabled={cancelling || needsNote || needsAck} className="min-h-12 rounded-lg border border-rose-400 px-5 py-2 text-sm font-semibold text-rose-800 hover:bg-rose-50 disabled:opacity-50">
                {cancelling ? "Cancelling…" : "Yes, cancel appointment"}
              </button>
            </div>
          </form>
        </Modal>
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
