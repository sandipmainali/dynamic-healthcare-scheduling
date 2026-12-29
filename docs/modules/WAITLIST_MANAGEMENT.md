# Waitlist management audit

Status: **IN PROGRESS**. [Service](../../src/server/services/waitlist-service.ts), [availability](../../src/server/services/availability-service.ts), [API](../../app/api/v1/waitlist), [UI](../../src/components/waitlist-panel.tsx), [waitlist safeguards migration](../../prisma/migrations/20261227000000_waitlist_abuse_prevention/migration.sql), and [offer-quality migration](../../prisma/migrations/20261227010000_waitlist_offer_quality/migration.sql).

## Implemented behavior

Patients can join/list/cancel and accept/decline offers through `/api/v1/waitlist`, `/[waitlistId]`, `/confirm`, and `/decline`. Session patient identity scopes operations. Every waitlist API route uses a shared 30-requests-per-minute IP rate limit. WaitlistEntry references patient/doctor/department and optionally current appointment.

Priority is clinical-priority/visit-type score, then fewer expired ignored offers, then FIFO. After two ignored earlier-slot offers, the patient moves behind other candidates with the same clinical/visit-type score and fewer ignored offers; clinical priority is never reduced. Standard offer window is 30 minutes; earlier-slot offer window 10 minutes. Active offers hide capacity from availability queries. Standard joins return 409 when the patient already has an active appointment with that doctor on the requested doctor-local date, or when the requested visit type has a directly bookable slot. Promotion rechecks the same-day appointment rule under the doctor lock and cancels ineligible standard entries instead of reserving a slot for them. If a stale offer fails confirmation with the same-day booking business rule, it is released and the next candidate is promoted.

Patients can have at most three active entries and one active entry per doctor/date; patient and doctor rows are locked while these checks and creation run. A partial unique database index backs the doctor/date rule. Earlier-time requests are exempt from the direct-booking and same-day duplicate checks because they move an existing confirmed appointment, but use the same active-entry limits. Explicitly declined slot start times are stored and never offered to that entry again. Choosing to keep the current appointment pauses future offers for 24 hours. An earlier offer on the same doctor-local date must be at least one hour earlier; any earlier local date qualifies. Cancellation, hold expiry, decline, appointment cancellation, recurring availability changes, and removal of a one-off schedule block trigger promotion. The patient-facing waitlist views refresh while a request is waiting so new offers appear without a manual reload.

Earlier requests retain the original booking and can move its timestamps in place with a doctor lock, history and audit. Join permits earlier requests only for upcoming confirmed bookings; promotion only offers earlier slots for CONFIRMED. Normal acceptance creates a HELD booking requiring payment, then separately updates resultingAppointmentId.

## Notifications and operations

Outbox rows and in-app notification rows are committed in the same database transaction as offer creation. The worker claims rows with `FOR UPDATE SKIP LOCKED`, sends email through Brevo's transactional REST API, retries failures with exponential backoff, recovers stale worker locks, and dead-letters after eight attempts. Delivery is at-least-once: a process crash after provider acceptance but before the database acknowledgment can produce a duplicate email. Configure server-only `BREVO_API_KEY`, `BREVO_SENDER_EMAIL`, and `BREVO_SENDER_NAME`; the sender address must be verified by Brevo. The key must be a Brevo API key, not the separate SMTP credential. Do not configure Supabase database webhooks for these events: application service transactions already write the outbox atomically, and DB webhooks would create a second delivery path.

The existing GitHub Actions workflow calls `expire-waitlist` and `process-outbox` on a five-minute schedule and requires repository secrets `APP_URL` and `CRON_SECRET`. GitHub scheduled workflows are best-effort, not a five-minute SLA. For tighter guarantees use Vercel Cron on a plan supporting the required frequency, or configure Supabase `pg_cron` + `pg_net` to call the authenticated application jobs using secrets stored in Supabase Vault. Do not put the cron secret in SQL migrations, source control, or a public webhook URL. Application paths already promote immediately after appointment cancellation, decline, recurring availability changes, and removal of one-off schedule blocks; the scheduled expiry job handles unattended offers.

## Gaps and risks

| Finding | Source basis | Task |
| --- | --- | --- |
| Generic booking can take an offered slot | BookingService ignores WaitlistEntry offers | APT-001 |
| Normal acceptance entry/booking not atomic or replay-safe | Random booking UUID and separate status update | WAIT-001 |
| Earlier offer expiry/status read before lock, not rechecked inside | confirm/confirmEarlier | WAIT-001 |
| Patient can choose EMERGENCY and WALK_IN | joinWaitlistSchema | APT-002 |
| Standard declined/expired offers become terminal | release returns EXPIRED/DECLINED; some copy says kept waiting | WAIT-002 |
| Mixed doctor-local and UTC day promotion | cancellation route, move-up, expiry paths | WAIT-002 |
| Maximum active-entry count is enforced by the transactional service, not a database constraint | patient row lock serializes application joins | Monitor non-application writers |

N2/N3 safeguards and N4 application-side promotion/outbox handling are implemented; the offer-quality migration must be applied before deploying this code. The current scheduler is five-minute best-effort, not a guaranteed five-minute SLA; a stricter latency objective still requires choosing and configuring a supported Vercel Cron or Supabase scheduler. Broader tests are still needed for concurrent offer fairness, starvation, accept/expiry races, and multi-day doctor-zone behavior. Schema result appointment ID is unique but has no foreign-key relation; current appointment ID has a foreign key. When an earlier offer is accepted, the service updates the appointment's `QueueEntry.queueDate` and priority score. It does not reevaluate fee policy when the appointment moves to another date. [Integrity review](../database/DATA_INTEGRITY.md).

Next: WAIT-001/002 with APT-001/002/003, SCH-003, DB-003. [Task criteria](../engineering/TASK_TRACKER.md).
