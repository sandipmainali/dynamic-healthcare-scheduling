# Waitlist management audit

Status: **IN PROGRESS**. [Service](../../src/server/services/waitlist-service.ts), [availability](../../src/server/services/availability-service.ts), [API](../../app/api/v1/waitlist), [UI](../../src/components/waitlist-panel.tsx), [earlier-slot migration](../../prisma/migrations/20261018000000_earlier_appointment_waitlist/migration.sql).

## Implemented behavior

Patients can join/list/cancel and accept/decline offers through `/api/v1/waitlist`, `/[waitlistId]`, `/confirm`, and `/decline`. Session patient identity scopes operations. WaitlistEntry references patient/doctor/department and optionally current appointment.

Priority = clinical priority weight × 10 + visit-type weight, then FIFO createdAt. There is no ongoing wait-time aging despite the schema comment. Standard offer window is 30 minutes; earlier-slot offer window 10 minutes. Active offers hide capacity from availability queries. Joining checks for already-open slots immediately; cancellation, hold expiry, and recurring availability changes can promote waiting candidates. Earlier-time requests are checked across eligible dates before the patient's confirmed appointment. The patient-facing waitlist views refresh while a request is waiting so new offers appear without a manual reload.

Earlier requests retain the original booking and can move its timestamps in place with a doctor lock, history and audit. Join permits HELD/PENDING_PAYMENT/CONFIRMED, but promotion only offers earlier slots for CONFIRMED. Normal acceptance creates a HELD booking requiring payment, then separately updates resultingAppointmentId.

## Gaps and risks

| Finding | Source basis | Task |
| --- | --- | --- |
| Promotion/notification not atomically claimed | notifyNext reads WAITING then updates independently | WAIT-001 |
| Generic booking can take an offered slot | BookingService ignores WaitlistEntry offers | APT-001 |
| Normal acceptance entry/booking not atomic or replay-safe | Random booking UUID and separate status update | WAIT-001 |
| Earlier offer expiry/status read before lock, not rechecked inside | confirm/confirmEarlier | WAIT-001 |
| Patient can choose EMERGENCY and WALK_IN | joinWaitlistSchema | APT-002 |
| No proof doctor/date is full when joining | join validates doctor/date, not slot exhaustion | WAIT-002 |
| Standard declined/expired offers become terminal | release returns EXPIRED/DECLINED; some copy says kept waiting | WAIT-002 |
| Mixed doctor-local and UTC day promotion | cancellation route, move-up, expiry paths | WAIT-002 |
| Existing active requests deduped by lookup, not unique claim | join and earlier join | WAIT-001 |

Focused unit tests now cover immediate promotion after joining and matching newly added availability dates. Broader tests are still needed for concurrent offer fairness, starvation, accept/expiry races, and multi-day doctor-zone behavior. Schema result appointment ID is unique but has no foreign-key relation; current appointment ID has a foreign key. Earlier moves do not update QueueEntry.queueDate or reevaluate fee policy across dates. [Integrity review](../database/DATA_INTEGRITY.md).

Next: WAIT-001/002 with APT-001/002/003, SCH-003, DB-003. [Task criteria](../engineering/TASK_TRACKER.md).
