# Notifications audit

Overall: **IN PROGRESS**. [Outbox service](../../src/server/services/outbox-service.ts), [notification API](../../app/api/v1/notifications), [copy](../../src/lib/notification-copy.ts), [bell](../../src/components/notification-bell.tsx).

## Existing behavior

Notification rows store user/channel/template/payload/status/read/sent times. OutboxMessage is one-to-one with a notification and stores topic/payload/status/attempt/available/locked/error fields. Booking settlement, doctor status/transfers, waitlist offers, offboarding, and finalized notes create in-app events.

GET `/api/v1/notifications` returns up to 50 own rows; any truthy summary query returns unread count and five selected items. POST `/read-all` and `/[notificationId]/read` update own read timestamps. Client bell polls; no realtime subscription was found.

Reminder job selects CONFIRMED visits with no attendance confirmation within configured lead (default 60 minutes); it scans past reminder JSON payloads to avoid a duplicate appointment ID. This is a read-before-write check without a DB uniqueness guarantee.

## What is absent or misleading

`processPending(limit=50)` selects PENDING messages and marks outbox/notification SENT in a transaction. It calls no email/SMS/push/webhook adapter, does not claim before processing, and has no implemented retry/backoff/dead-letter behavior. Attempt/locked/error fields and enum values are schema provisions. An EMAIL doctor-password-reset notification can therefore be marked sent without transport.

Supabase's own signup/recovery/invitation emails are separate direct Auth provider operations. They do not establish appointment-email delivery. No SMS integration was found. Shared cancellation/reschedule paths do not consistently persist lifecycle messages. Earlier-slot changes can leave reminder semantics stale.

| Capability | Status |
| --- | --- |
| In-app list/read/polling | IMPLEMENTED — UNVERIFIED |
| Confirmation/reminder/unavailability/offer/note events | IN PROGRESS |
| External appointment email/SMS | NOT STARTED |
| Delivery tracking based on provider acknowledgments | NOT STARTED |
| Outbox reliable claims/retry/dead-letter/replay | IN PROGRESS |
| Delivery/runtime/worker tests | NOT STARTED |

No notification-specific tests were found. Tasks NOTIF-001/002, SEC-002/003, DEVOPS-001. Acceptance and recovery requirements are in the [tracker](../engineering/TASK_TRACKER.md).
