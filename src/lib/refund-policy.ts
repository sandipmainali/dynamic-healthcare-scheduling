/**
 * Patient-initiated cancellation refund policy (single source of truth, used by the server when
 * cancelling and by the cancel dialog to show the exact outcome before the patient confirms).
 * Doctor/hospital-initiated cancellations are always refunded in full and do not use this.
 */
export const FULL_REFUND_HOURS = 24;
export const NO_REFUND_HOURS = 2;
const PARTIAL_PERCENT = 50;

export type RefundTier = "FULL" | "PARTIAL" | "NONE";

export type RefundQuote = {
  tier: RefundTier;
  percent: number;
  refundMinor: number;
  retainedMinor: number;
  hoursBefore: number;
};

export function quotePatientRefund(startsAt: Date, now: Date, paidMinor: number): RefundQuote {
  const hoursBefore = (startsAt.getTime() - now.getTime()) / 3_600_000;
  const tier: RefundTier = hoursBefore >= FULL_REFUND_HOURS ? "FULL" : hoursBefore >= NO_REFUND_HOURS ? "PARTIAL" : "NONE";
  const percent = tier === "FULL" ? 100 : tier === "PARTIAL" ? PARTIAL_PERCENT : 0;
  const refundMinor = Math.floor((paidMinor * percent) / 100);
  return { tier, percent, refundMinor, retainedMinor: paidMinor - refundMinor, hoursBefore };
}

export const REFUND_POLICY_LINES = [
  `Cancel ${FULL_REFUND_HOURS}+ hours before the visit: full refund`,
  `Cancel ${NO_REFUND_HOURS}–${FULL_REFUND_HOURS} hours before: ${PARTIAL_PERCENT}% refund`,
  `Cancel under ${NO_REFUND_HOURS} hours before: no refund (the slot can rarely be refilled)`,
  "If the doctor or hospital cancels, you always get a full refund",
] as const;
