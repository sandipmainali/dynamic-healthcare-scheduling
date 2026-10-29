# Implemented workflow evidence

Evidence date: 2026-10-29 (Asia/Katmandu); branch `v1`; HEAD `60a23510395aee3bc7b3c80818ea002736eab06e`, including pre-existing working-tree changes. This describes code paths, not an observed end-to-end execution. Functional behavior is **IMPLEMENTED BUT NOT TESTED** unless marked **PARTIALLY IMPLEMENTED**. Source paths and lines refer to the audited working tree.

## Discovery, calendar and hold

1. The browser selects department, doctor or recommendations, visit type and time, then supplies visit information and optional documents. The hold request occurs when review is confirmed. Sources: [booking-wizard.tsx](../src/components/booking-wizard.tsx), lines 99–139,170–200,305–407,429–485.
2. `AvailabilityService.listSlots` loads active recurring rules for the requested weekday/effective date; converts local times using the doctor's timezone; excludes overlapping bookings, blocks, current status window and unexpired waitlist offers; advances by rule interval and requires the estimated interval to fit. Calendar output calls this method for each date. Source: [availability-service.ts](../src/server/services/availability-service.ts), lines 27–140.
3. The POST handler validates input, obtains the authenticated patient, takes or generates an idempotency UUID, checks document ownership/limits, creates the hold, then attaches documents. Source: [appointments/route.ts](../app/api/v1/appointments/route.ts), lines 28–62. Document attachment occurs after the booking transaction, not in the same transaction.
4. `BookingService.create` requires a future start. In a serializable transaction it checks request replay, locks the doctor, checks doctor/department membership and status, optional waitlist offer, duration, other reserved offers, a non-overlapping same-doctor/patient visit on that local day, blocks and fee. It stores a HELD appointment, price snapshot, expiry, initial status history, heuristic prediction and audit entry. Source: [booking-service.ts](../src/server/services/booking-service.ts), lines 62–245.

**PARTIALLY IMPLEMENTED:** creation does not consult the recurring rules or slot grid. Duration and clinical priority are accepted by the request schema ([appointment.ts](../src/server/validation/appointment.ts), lines 4–14), and replay does not bind patient/payload (booking service 67–68). Linked doctor-user activation is not checked (70–80). These are separate from calendar filtering. Rejection of all forged, stale or concurrent requests is **UNVERIFIED**.

## Checkout and settlement

The checkout handler requires patient ownership and an idempotency UUID ([checkout route](../app/api/v1/payments/checkout/route.ts), lines 11–25). Actual providers accepted by this schema are STRIPE, ESEWA and CASH (`validation/appointment.ts:18–21`); the INSURANCE enum alone is not a billing integration.

| Path | Implemented behavior | Source |
| --- | --- | --- |
| Stripe | Creates a local pending payment with stored appointment price, calls Checkout Elements with provider idempotency, and returns a client secret | [payment-service.ts](../src/server/services/payment-service.ts), `createStripeCheckout`, 253–352; [stripe-card-payment.tsx](../src/components/stripe-card-payment.tsx), 25–82 |
| Stripe callback | Verifies raw-body signature; accepts supported settled events only; checks amount/currency/appointment before confirmation | `PaymentService.handleStripeWebhook`, 355–390; [Stripe route](../app/api/v1/payments/webhooks/stripe/route.ts), 8–16 |
| Stripe browser return | Calls server sync, which retrieves provider session state rather than trusting success query parameters | `PaymentService.syncStripePayment`, 430–449; [stripe-payment-return.tsx](../src/components/stripe-payment-return.tsx), 27–68 |
| eSewa | Creates signed form fields and a pending payment; uses UAT checkout; verifies callback HMAC and provider status/details | `PaymentService.createEsewaCheckout/handleEsewaWebhook`, 119–225; [eSewa route](../app/api/v1/payments/webhooks/esewa/route.ts), 8–30 |
| Cash reservation | Locks the appointment, checks its current hold, blocks unsettled online attempts, reuses or creates a pending cash row and sets a configured clinic payment deadline | `PaymentService.createCashHold`, 36–116 |
| Cash receipt | Reception records payment through shared settlement logic; an existing paid cash row can be returned | [reception-service.ts](../src/server/services/reception-service.ts), `confirmCash`, 72–99 |

For normal online checkout, `markPendingPayment` changes HELD to PENDING_PAYMENT and checks the current hold (`booking-service.ts:283–309`). Settlement locks the appointment, treats an already PAID payment idempotently, records PAID, and changes HELD/PENDING_PAYMENT to CONFIRMED; it adds history and a queue row and creates a notification if a patient account is linked (312–402). Already closed appointments remain closed; a late financial settlement is audited. Automatic refund or full financial reconciliation of that case is **NOT FOUND** in this path. Settlement does not itself compare the hold deadline before confirming a still-open status; timeout races remain **UNVERIFIED**.

**PARTIALLY IMPLEMENTED:** cash returns PENDING_PAYMENT, while the browser callback can advance to “Appointment confirmed.” Sources: payment service 109–115; [payment-method-picker.tsx](../src/components/payment-method-picker.tsx), 99–101; booking wizard 477–493.

## Expiry, attendance, check-in and consultation

| Operation | Actual code path and limitation |
| --- | --- |
| Expire holds | `BookingService.expireHolds` conditionally expires HELD/PENDING_PAYMENT rows past their deadline, records history, then attempts waitlist promotion (249–280). [expire-holds route](../app/api/v1/jobs/expire-holds/route.ts), 10–15, attempts stale Stripe-session cleanup first. Scheduler execution and timeliness are unknown. |
| Confirm attendance | `BookingService.confirmAttendance` requires CONFIRMED; acceptance records a timestamp, rejection calls cancellation with patient refund policy (465–472). |
| Check in | [check-in route](../app/api/v1/appointments/[appointmentId]/check-in/route.ts), 11–45, requires a permitted staff role/MFA, locks the appointment, accepts CONFIRMED, checks aggregate PAID amount, records CHECKED_IN/history and queue arrival. A DOCTOR role is permitted without an assignment check in this handler. |
| Start/complete | [doctor consult route](../app/api/v1/me/doctor/appointments/[appointmentId]/consult/route.ts), 13–27, checks assigned doctor. [reception-service.ts](../src/server/services/reception-service.ts), `ReceptionService.startConsultation` changes CHECKED_IN to IN_CONSULTATION; `completeConsultation` can start first, then records COMPLETED, checkout and queue completion (102–159). These are multiple writes rather than one transaction. |
| Write/share note | [consultation-note-service.ts](../src/server/services/consultation-note-service.ts), 26–107, checks doctor assignment and allowed appointment state, writes a draft/finalized note and audit, and notifies on sharing. Patients receive finalized projections without privateNotes (111–127). |

The supplemental transition trigger ([postgres_integrity.sql](../prisma/sql/postgres_integrity.sql), 77–96) has its own whitelist. Its application is **UNKNOWN**. In particular, it disallows HELD directly to CONFIRMED and IN_CONSULTATION to CANCELLED, although shared service methods can attempt those changes. Normal checkout passes through PENDING_PAYMENT. Do not equate the enum list or service guard with a verified complete state machine. No automated no-show action is established by the enum alone.

## Cancellation and refund accounting

Patient cancellation verifies ownership in [cancel route](../app/api/v1/appointments/[appointmentId]/cancel/route.ts), lines 24–40. [booking-service.ts](../src/server/services/booking-service.ts), `BookingService.cancel` reads the appointment and locks its doctor, rejects COMPLETED/CANCELLED/EXPIRED/NO_SHOW, applies optional refund accounting, writes CANCELLED/history, then attempts linked-waitlist cancellation and promotion (405–462). The read precedes the doctor lock. Concurrent state changes are **UNVERIFIED**.

For patient-initiated online payments the policy function quotes full refund at 24 or more hours before the visit, 50% at 2 to under 24 hours, and none below 2 hours; fractional minor units are rounded down. This is implemented policy arithmetic, not externally validated clinical/business policy ([refund-policy.ts](../src/lib/refund-policy.ts), 20–25).

**PARTIALLY IMPLEMENTED:** cancellation writes REFUNDED/PARTIALLY_REFUNDED and a refund payload with `processed:false`; no provider refund call is issued in this path (booking service 412–428). A status label is not proof funds returned.

## Waitlist, earlier appointments and transfer

- Standard joining validates doctor membership and deduplicates active requests under a doctor lock. Promotion ranks a fixed clinical-priority/visit-type score then creation time, reserves an available interval and creates a notification. Standard offers last 30 minutes; earlier offers last 10 minutes. Sources: [waitlist-service.ts](../src/server/services/waitlist-service.ts), 10–27,57–96,195–252.
- Standard acceptance rechecks availability and calls BookingService to create a new HELD appointment, with the active offer checked in the booking transaction (waitlist service 255–295; booking service 86–99,221–225). Waitlist CONFIRMED is therefore not proof an appointment is paid.
- Earlier requests require an upcoming CONFIRMED appointment; acceptance moves it in place and updates its queue/history/audit under a transaction, preserving its linked records (waitlist service 100–135,301–408). Earlier-slot selection enforces a 30-minute lead and skips a prior offered start ([earlier-slot.ts](../src/server/lib/earlier-slot.ts), 4–21). [waitlist-service.ts](../src/server/services/waitlist-service.ts), lines 425–459: decline/expiry of an earlier offer returns the request to WAITING; standard requests become terminal.
- Timed doctor status changes generate delay notifications or transfer offers; manual referral is also present ([doctor-status-service.ts](../src/server/services/doctor-status-service.ts), 36–190,199–302).
- **PARTIALLY IMPLEMENTED:** transfer acceptance updates booking and offer separately; the decision method does not validate expiry or match the supplied appointment ID. Rescheduling cancels before creating a replacement; REFUND changes local paid rows to REFUNDED without provider execution (304–372). Preservation of the original booking on failure is not guaranteed by this code.

## Notification semantics

In-app records and reminders are implemented. `OutboxService.processPending` marks local rows SENT without a transport call or acknowledgment ([outbox-service.ts](../src/server/services/outbox-service.ts), 10–36). It must not be described as verified email/SMS delivery. Invitation emails use a distinct Supabase administrative call ([invitation-service.ts](../src/server/services/invitation-service.ts), 24–32); actual receipt is **UNKNOWN**.
