# Notifications audit

Overall: **IN PROGRESS**. [Outbox service](../../src/server/services/outbox-service.ts), [notification API](../../app/api/v1/notifications), [copy](../../src/lib/notification-copy.ts), [bell](../../src/components/notification-bell.tsx).

## Existing behavior

Notification rows store user/channel/template/payload/status/read/sent times. OutboxMessage is one-to-one with a notification and stores topic/payload/status/attempt/available/locked/error fields. Booking settlement, doctor status/transfers, waitlist offers, offboarding, and finalized notes create in-app events.

GET `/api/v1/notifications` returns cursor-paginated pages of up to 50 own inbox or archived rows; any truthy summary query returns the active inbox unread count and five active items. POST `/read-all` and `/[notificationId]/read` update own read timestamps. The notification center supports per-item archive/restore and bulk archive of read items; the Archived folder keeps a soft-archived view and can load older entries. Archive actions only set `archived_at`; they do not delete notification rows or alter appointments, payments, or outbox/email delivery. The client bell polls active inbox items only; no realtime subscription was found.

Reminder job selects CONFIRMED visits with no attendance confirmation within configured lead (default 60 minutes); it scans past reminder JSON payloads to avoid a duplicate appointment ID. This is a read-before-write check without a DB uniqueness guarantee.

## What is absent or misleading

`processPending(limit=50)` claims due outbox messages transactionally with `FOR UPDATE SKIP LOCKED` before calling the external provider. It sends email through Brevo's transactional REST API, records provider failures, retries with exponential backoff, recovers locks older than five minutes, and dead-letters after eight attempts. In-app notifications and email delivery share the existing outbox record; no SMS, push, or generic webhook transport is implemented. Email is only operational after valid server-only Brevo API key and verified sender settings are deployed.

Supabase's own signup/recovery/invitation emails are separate direct Auth provider operations. They do not establish appointment-email delivery. No SMS integration was found. Shared cancellation/reschedule paths do not consistently persist lifecycle messages. Earlier-slot changes can leave reminder semantics stale.

| Capability | Status |
| --- | --- |
| In-app list/read/polling | IMPLEMENTED — UNVERIFIED |
| Confirmation/reminder/unavailability/offer/note events | IN PROGRESS |
| External appointment email | IMPLEMENTED — configure and verify Brevo credentials before production |
| SMS/push delivery | NOT STARTED |
| Delivery tracking based on provider acknowledgments | IMPLEMENTED — provider HTTP acceptance is recorded as SENT |
| Outbox claims/retry/dead-letter/stale-lock recovery | IMPLEMENTED — delivery is at-least-once, not exactly-once |
| Delivery/runtime/worker tests | UNIT TESTED; provider delivery requires a controlled deployment check |

Do not create Supabase Database Webhooks for app-generated notifications: the application already persists the notification and outbox atomically. Use a webhook only if a separate trusted system writes notification-worthy state directly to the database. The repository's GitHub Actions worker schedule runs every five minutes best-effort; use an appropriately licensed Vercel Cron or authenticated Supabase `pg_cron` + `pg_net` if a stricter latency objective is required. Acceptance and recovery requirements are in the [tracker](../engineering/TASK_TRACKER.md).
