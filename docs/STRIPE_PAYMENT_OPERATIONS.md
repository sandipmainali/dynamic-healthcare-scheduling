# Stripe consultation payments — operational runbook

## Implemented payment contract

The clinic creates Stripe Checkout Sessions only on the server. For card
payments, the application mounts Stripe's Payment Element through Checkout
Sessions Elements mode; card data never reaches this application. eSewa and
counter payments retain their provider-specific flows. The browser return page
is informational only. A signed Stripe webhook records the payment and confirms
the appointment only when the Checkout Session reports `payment_status=paid`
(or `no_payment_required`) and its amount, currency, and appointment reference
match the local payment row.

The checkout endpoint requires an `Idempotency-Key` UUID. The UI retains that
key when retrying a failed network request, and the server also sends a stable
idempotency key to Stripe. This makes a lost response safe to retry without
creating a second Checkout Session or charge.

Checkout metadata carries only opaque appointment/payment identifiers. Do not
place name, email, date of birth, symptoms, diagnosis, clinical note, or other
PHI in Stripe metadata, product descriptions, logs, or support tickets.

## Required environment configuration

Set these server-side secrets in the deployment platform; never commit them or
put them in `NEXT_PUBLIC_*` variables:

```text
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_...
STRIPE_SECRET_KEY=sk_...
STRIPE_WEBHOOK_SECRET=whsec_...
NEXT_PUBLIC_APP_URL=https://<approved-clinic-domain>
```

`NEXT_PUBLIC_APP_URL` must be the public HTTPS origin in staging/production.
Local development may use `http://localhost` only. Rotate a secret immediately
if it appears in source control, browser tooling, logs, or a ticket.

## Stripe Dashboard webhook configuration

Create one endpoint per environment:

```text
POST https://<approved-clinic-domain>/api/v1/payments/webhooks/stripe
```

Subscribe to these event types:

- `checkout.session.completed`
- `checkout.session.async_payment_succeeded`
- `checkout.session.async_payment_failed`

Copy the endpoint's signing secret to `STRIPE_WEBHOOK_SECRET` for that same
environment. Test-mode and live-mode endpoints/secrets are different; do not
mix them. Keep Stripe’s event-delivery/retry monitoring enabled.

## Expected patient and appointment lifecycle

```text
HELD → PENDING_PAYMENT → Stripe Payment Element → signed paid webhook → CONFIRMED
```

The patient return screen polls the authenticated appointment API briefly and
shows “Confirming your payment securely” until the webhook updates the local
ledger. It never confirms from a query string.

The hold-expiry job must run once per minute with its existing cron secret. It
closes stale open Stripe Checkout Sessions before releasing `HELD` and
`PENDING_PAYMENT` appointments. A rare settlement race after expiration is
recorded as paid but does not reopen the clinical slot; operations must refund
or rebook it under the clinic’s approved policy.

## Staging acceptance checklist

1. Start the app with staging Stripe test keys and a migrated database.
2. Forward Stripe test events to the local endpoint, for example with the
   Stripe CLI, and set the CLI-provided `whsec_...` only for that local run.
3. Create a held appointment and pay with Stripe’s test card flow.
4. Verify the webhook endpoint returns 2xx, the `payments` row is `PAID`, the
   appointment becomes `CONFIRMED`, a status-history row and notification/outbox
   row exist, and the queue entry is created.
5. Re-deliver the same event. It must remain `PAID`/`CONFIRMED` with no duplicate
   queue entry or clinical confirmation.
6. Test cancelled Checkout, delayed/unpaid completion, mismatched metadata or
   amount rejection, repeated checkout request with the same idempotency key,
   expired hold, and webhook delivery after the patient closes the browser.
7. Before live launch, test refunds/disputes, dashboard alert routing,
   reconciliation, finance access controls, and the clinic’s patient-support
   workflow. Those operational controls still require product/compliance signoff.

