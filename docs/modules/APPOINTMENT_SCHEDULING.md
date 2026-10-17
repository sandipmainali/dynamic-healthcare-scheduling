# Appointment scheduling audit

Overall: **IN PROGRESS**. Dynamic availability is meaningful code; predictive ML is **NOT STARTED**.

## What exists

[AvailabilityService](../../src/server/services/availability-service.ts) uses recurring weekday/effective-date working rules, doctor timezone, doctor visit-type overrides or fixed defaults, appointments, blocks, active waitlist offers and status windows. It generates start candidates at configured intervals and fits the estimated end inside each window. Templates are configuration previews; they are not live reservations.

[DurationEstimator](../../src/server/services/duration-estimator.ts) starts with visit default, adds five minutes for age 65+/URGENT or ten for EMERGENCY, then clamps to visit min/max. NEW defaults 30–35, FOLLOW_UP/TELEHEALTH/WALK_IN 15–20, PROCEDURE 30–60 (default 45), ROUTINE_CHECKUP 20. The `defaultDurationMinutes` feature is unused. Stored confidence is a constant; no model inference/load/training exists and actualMinutes is not populated by consultation completion.

[Recommendations](../../src/server/services/recommendation-service.ts) take up to three earliest slots per doctor then sort by start. This is earliest-capacity ranking, not an ML recommendation model. With a department filter, returned department metadata still comes from the doctor's primary/first membership, potentially a different department.

## Booking controls and gaps

[BookingService](../../src/server/services/booking-service.ts) creates a HELD row with request UUID, fee snapshot, expiry (default 600 seconds), heuristic prediction, history and audit. It uses SERIALIZABLE isolation and a doctor FOR UPDATE lock, checks doctor membership/status window, patient existence, same-patient/doctor day and ScheduleBlock conflicts. Overlap exclusion comes from [supplemental SQL](../../prisma/sql/postgres_integrity.sql).

It does **not** check recurring rules/grid/end fit, active department or doctor-user status, or another patient's active waitlist offer. Caller-supplied priority, WALK_IN, and 5–240 estimatedMinutes are accepted by the patient schema. Availability uses routine/no-age estimation while create may use age/priority. Slot visibility therefore is not an enforceable booking contract.

Unique requestId replay is global and precedes actor/payload validation. Exclusion errors map to 409, but serializable conflicts and unique-key races have no bounded retry/replay normalization.

## State machine

```mermaid
stateDiagram-v2
  [*] --> HELD
  HELD --> PENDING_PAYMENT
  HELD --> CANCELLED
  HELD --> EXPIRED
  PENDING_PAYMENT --> CONFIRMED
  PENDING_PAYMENT --> CANCELLED
  PENDING_PAYMENT --> EXPIRED
  CONFIRMED --> CHECKED_IN
  CONFIRMED --> CANCELLED
  CONFIRMED --> RESCHEDULED
  CONFIRMED --> NO_SHOW
  CHECKED_IN --> IN_CONSULTATION
  CHECKED_IN --> CANCELLED
  IN_CONSULTATION --> COMPLETED
```

This diagram represents the installed SQL guard's allowed changes, **not proof of an application workflow for every arrow**. No NO_SHOW/RESCHEDULED writer was found. `confirmPaidAppointment` can attempt HELD→CONFIRMED, which the guard forbids; normal checkout first marks PENDING_PAYMENT.

## Scheduling status

| Capability | Status | Evidence / verification |
| --- | --- | --- |
| Fixed-grid/variable-duration generation | IMPLEMENTED — UNVERIFIED | AvailabilityService; pure helper tests, no DB calendar test |
| Holds/expiry | IN PROGRESS | BookingService and expire-holds; no clock/race verification |
| Double-booking prevention | IMPLEMENTED — UNVERIFIED | Row lock + optional installed SQL; four DB tests NOT EXECUTED |
| Idempotent create/settlement | IN PROGRESS | Unique keys/PAID replay; scoping and concurrent claims incomplete |
| Priority queues/fairness | IN PROGRESS | Fixed priority scores and waitlist FIFO; patient-controlled acuity, stale aging |
| Transfers/rescheduling/offline | IN PROGRESS | DoctorStatusService; missing expiry/atomicity/consent binding |
| No-show workflow/realtime delay ETA | NOT STARTED | Enums/columns/UI exist; no automatic producer found |
| Learned prediction | NOT STARTED | Heuristic only |
| Historical consultation data | IN PROGRESS | Notes/check-in/out timestamps; no validated actual-duration pipeline |

Tests: [estimator](../../tests/unit/duration-estimator.test.ts), [wall time](../../tests/unit/wall-time.test.ts), [templates](../../tests/unit/weekly-template-service.test.ts) pass; [booking DB suite](../../tests/integration/booking-service.test.ts) not run. Main tasks: APT-001/002/003/004, SCH-001/002/003/004, WAIT-001, DB-001/003. [Tracker](../engineering/TASK_TRACKER.md).
