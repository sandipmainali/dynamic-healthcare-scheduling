# Workflows and scheduling algorithms

The descriptions below summarize current source behavior. They do not claim that each path has passed integration or deployment testing. Regression work and evidence limits are recorded in [testing and quality](08-testing-and-quality.md) and the [security findings](../../docs/security/SECURITY_AUDIT.md).

## Availability and slot selection

The availability service reads active doctor schedules, schedule blocks, existing appointments, and open waitlist offers. It converts clinic-local schedule times into instants and returns candidate slots whose estimated visit interval fits an availability window and does not overlap a protected interval. Recommendation results are sorted by appointment time.

Availability displayed in the browser is advisory. When a patient creates a hold, the booking service rechecks the doctor's status, active schedule and interval grid, schedule blocks, and waitlist-offer eligibility while holding a doctor lock in a serializable transaction. The database overlap constraint is an additional protection for same-doctor appointment intervals when installed.

## Duration heuristic

`DurationEstimator` derives duration from visit type, doctor configuration or clinic default, and the age policy, then applies the system maximum. The current age policy adds 15 minutes at age 65 or older. Triage priority does not change duration; authorized staff set priority separately and it affects queue ordering.

This is a deterministic policy. The `DurationPrediction` record stores the heuristic version and features used; that storage model does not make the estimator a trained model. No accuracy or calibration result is available. See [`duration-estimator.ts`](../../src/server/services/duration-estimator.ts).

## Appointment booking

The patient booking route validates patient-allowed visit types, requires a complete patient profile, checks attached-document eligibility, expires stale holds, and calls the booking service. The patient request does not set clinical priority or appointment duration. The service checks doctor and department eligibility, derives duration, validates the scheduled interval, checks blocks and waitlist offer reservations, resolves the fee, then writes a temporary hold, status history, prediction record, and audit event in a serializable transaction.

Idempotency replay is scoped to the patient and an HMAC fingerprint of normalized booking fields and sorted document IDs. The service records the fingerprint with the hold audit event and rejects reuse of the request ID with a different fingerprint. A retry may reuse documents already attached to the same appointment. Regression evidence is still required for cross-patient replay, changed payloads, and same-payload document retries.

## Queue and waitlist

Queue priority scores combine a base value associated with the appointment priority and elapsed wait time. This is an operational sorting rule, not a clinically validated triage model. Staff may assign routine, urgent, or emergency priority through a separate authorized route that records an audit entry and updates the queue score. Patients cannot submit priority with a booking request.

Waitlist entries can receive time-limited slot offers. The booking service checks the patient's active offer and offered time before confirming an offered slot. Offers are for scheduling convenience; the waitlist is not an emergency or clinical triage channel.

## Evidence boundaries

The implementation and tests support claims about code structure and deterministic rules. They do not establish reduced waiting time, better resource utilization, fair clinical prioritization, patient outcomes, or production reliability. Those claims require separately designed evaluation with appropriate data and approval.

