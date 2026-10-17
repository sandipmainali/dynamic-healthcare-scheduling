# Payments audit

Overall: **IN PROGRESS**. [Service](../../src/server/services/payment-service.ts), [settlement/cancellation](../../src/server/services/booking-service.ts), [reception](../../src/server/services/reception-service.ts). No provider account, charge, refund, or webhook runtime was contacted.

| Area | Existing implementation | Status / limitation |
| --- | --- | --- |
| Stripe initialization | Server price snapshot, Checkout Elements, card-only, opaque metadata, UUID header replay | IMPLEMENTED — UNVERIFIED; mocked tests only |
| Stripe authenticity/verification | Raw body + constructEvent; paid status, amount/currency/client_reference_id checks | IMPLEMENTED — UNVERIFIED; real signature construction is mocked in tests |
| Stripe return sync | Owner route retrieves provider session and shares settlement | IMPLEMENTED — UNVERIFIED; six Stripe unit cases cover selected paths |
| Expired sessions/late settlement | Expire stale sessions then clinical holds; closed visit stays closed with paid audit | IN PROGRESS; provider cleanup failures swallowed; no reconciliation queue |
| eSewa | HMAC checkout/callback plus status API amount/merchant/transaction verification | IN PROGRESS; checkout hard-coded test host; no tests |
| Cash | Patient pending hold, staff confirm, walk-in cash ledger | IN PROGRESS; walk-in immediately marks paid, no separate receipt evidence |
| Refunds | Full/half/none quote, local refund status updates | IN PROGRESS; no provider refund request |
| Insurance | Enum value only | NOT STARTED; approved scope unresolved |

## Observed endpoints and contracts

- POST `/api/v1/payments/checkout`: verified owning patient; UUID Idempotency-Key required, body appointmentId/provider. Stripe returns clientSecret/provider; eSewa returns form/checkout URL/payment/session IDs; cash returns pending instructions. eSewa/cash ignore the caller's key and generate new keys.
- POST `/api/v1/payments/webhooks/stripe`: no session, requires Stripe signature/raw body.
- GET/POST `/api/v1/payments/webhooks/esewa`: provider callback; GET decodes base64 data then redirects, POST accepts JSON.
- POST `/api/v1/payments/stripe/sync`: verified owner with appointmentId.
- POST `/api/v1/reception/cash`: reception/admin/superadmin plus staff MFA.

## Financial integrity findings

Payment and appointment updates are transactional at settlement, but lack an atomic prior-state claim. Sequential PAID replay does not prove concurrent idempotency. Several payment attempts/sessions can exist per appointment. Failed/interrupted Stripe session creation can leave a local placeholder or failed attempt that same-key replay cannot recover.

Settlement does not reject an unswept hold whose timestamp has expired. Already-PAID fast paths in eSewa/sync report CONFIRMED even when the appointment has since closed. Signed webhook checks are useful controls, but no event-ID ledger, concurrent callback test, or full reconciliation process was found.

eSewa invalid signatures mutate matching payment status to FAILED before authenticity is established, and provider type is not checked. An attacker knowing a provider reference can poison a pending row; actual exposure/recovery was not runtime-tested.

Cancellation marks REFUNDED/PARTIALLY_REFUNDED with processed:false metadata; transfer refunds mark PAID rows REFUNDED directly. Neither calls a provider. Offboarding returns a refundsRequired count. These are accounting intentions, not money returned.

Fee policy and card currency/account compatibility require provider test evidence. Retained [Stripe runbook](../STRIPE_PAYMENT_OPERATIONS.md) is operational intent, not audit execution evidence. Tests: [payment-service.test.ts](../../tests/unit/payment-service.test.ts), 6 passed; all provider/settlement-concurrency/refund cases absent. Tasks PAY-001/002/003/004, APT-004, SCH-003. [Tracker](../engineering/TASK_TRACKER.md).
