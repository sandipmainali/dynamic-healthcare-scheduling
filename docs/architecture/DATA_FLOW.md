# Data flow and transaction boundaries

## Booking

```mermaid
sequenceDiagram
  actor Patient
  participant UI as BookingWizard
  participant API as appointments POST
  participant Booking as BookingService
  participant DB as PostgreSQL
  Patient->>UI: Select doctor, time, documents
  UI->>API: JSON + optional Idempotency-Key
  API->>API: Validate, verified patient, attachable documents
  API->>Booking: create(patientId from session)
  Booking->>DB: SERIALIZABLE + doctor FOR UPDATE
  Booking->>DB: Replay / doctor / patient / block / fee checks
  Booking->>DB: HELD + prediction + history + audit
  DB-->>Booking: Reservation (overlap SQL if installed)
  Booking-->>API: Appointment
  API->>DB: Attach documents after booking transaction
  API-->>UI: 201 summary
```

Evidence: [handler](../../app/api/v1/appointments/route.ts), [service](../../src/server/services/booking-service.ts), [documents](../../src/server/services/medical-document-service.ts). Replay is not scoped to patient/payload. Working-hour/offer checks are absent at insertion. Document attachment occurs after commit without asserting affected count.

## Checkout and settlement

[Checkout](../../app/api/v1/payments/checkout/route.ts) checks patient ownership. Stripe creates a local PENDING payment and marks PENDING_PAYMENT before calling the provider. The client secret mounts Elements. Signed webhook or server return-sync checks settled amount/currency/reference and calls `confirmPaidAppointment`.

Settlement updates payment, appointment, history, queue, notification/outbox in one DB transaction. It reads prior state without a row lock or conditional claim; concurrent callback duplication remains a risk. It does not compare hold expiry against the clock before confirming a still-HELD/PENDING_PAYMENT row. Already closed appointments stay closed with a reconciliation audit event.

eSewa signs checkout, verifies callback signature and status API, then shares settlement. Its checkout endpoint is fixed to a test host. Cash is a local ledger; walk-in registration immediately settles cash. Refunds make no provider request. [Payment audit](../modules/PAYMENTS.md).

## Cancellation, transfer, waitlist

Cancellation changes appointment/history and optionally refund labels transactionally; waitlist cleanup/promotion occurs later with logged failures. Attendance rejection calls shared cancellation without the route's promotion logic. Shared cancellation has no patient notification or provider refund.

Doctor status, audit, offers, and notifications span separate writes. Transfer acceptance does not check offer expiry and can silently substitute another time. Rescheduling cancels the original before new booking succeeds. Normal waitlist acceptance books then marks the entry separately; move-up acceptance uses a doctor lock/transaction but reads offer eligibility beforehand. [Waitlist audit](../modules/WAITLIST_MANAGEMENT.md).

## Identity and clinical records

Staff provisioning crosses Supabase and Prisma with no compensating/reconciliation worker. Generic invitations write Invitation rows; direct doctor provisioning does not. MFA/profile/review UI precedes activation operationally, but activation does not verify the target user's MFA. Password-reset trusted-device revocation is a best-effort browser request.

Document upload validates signature/size, stores bytes, and inserts metadata with attempted storage cleanup on DB failure. Viewing checks owning patient/assigned doctor, issues a 60-second URL, and audits clinician access; its generic guard omits staff MFA. Notes use doctor-scoped writes and patient projections that exclude drafts/privateNotes.

Notifications render from persisted rows. The outbox processor marks SENT without delivery. Retry/dead-letter fields are schema capacity, not implemented delivery behavior.
