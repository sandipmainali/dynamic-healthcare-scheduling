# Limitations and future work

This chapter records limits of the current source and the evidence available on 14 December 2026. It is not a declaration that every feature is complete or production-ready.

## Current limitations

| Area | Current limitation |
| --- | --- |
| Duration estimation | A deterministic heuristic is implemented. There is no trained model, representative evaluation dataset, held-out test, or comparison result. |
| Booking replay | Owner and payload fingerprints are implemented in source; cross-patient, changed-payload, and document-retry regression evidence has not yet been run. |
| Payment/refund | Provider callbacks and payment-state transitions need further ordering, retry, and reconciliation evidence. Local state must not be described as an externally settled refund. |
| Messaging | Outbox records do not establish working email/SMS delivery. |
| Medical documents | Malware scanning is disabled; files remain explicitly marked unscanned. |
| Security verification | Some code-level fixes have been made, but role, concurrency, and authenticated direct-data regression checks remain. |
| Operations | No recovery rehearsal, approved retention policy, or measured capacity result is recorded here. |
| Clinical evidence | No clinician evaluation, patient study, triage validation, or outcome measurement is claimed. |

The current status and remaining engineering work are summarized in the [project report](../../docs/PROJECT_STATUS_REPORT.md), with detailed findings in the [security audit](../../docs/security/SECURITY_AUDIT.md).

## Near-term engineering work

1. Run idempotency regression cases for cross-patient replay, changed payloads, and same-payload document retries.
2. Run role and booking regression suites against a prepared disposable database, including concurrent requests and time-zone boundaries.
3. Complete provider-backed payment/refund reconciliation and test webhook reordering and retries with provider test credentials.
4. Add and verify request throttling, seed safeguards, and redacted operational events.
5. Define retention/recovery ownership and rehearse restoration using synthetic or otherwise approved data.
6. Confirm the malware scanning policy before enabling medical-document use beyond a controlled demonstration.

## Research extension: duration model

If duration prediction remains an academic objective, first define the target outcome (for example, observed consultation duration), data governance, approved de-identification, exclusions, and a time-aware train/validation/test split. Compare a candidate model with the current heuristic on the same held-out records. Report MAE and a suitable percentile or interval measure, plus booking-level effects such as unused reserved time and overrun rate. Analyze performance by visit type and relevant demographic groups only where the sample supports a responsible comparison.

Do not deploy a model or make clinical claims from an offline metric alone. Any prospective use requires clinician review, a fallback to the existing policy, monitoring, and an approved change process. Until those steps are completed, the defensible description is “rules-based duration heuristic.”

## Scope boundary

Potential future work is not a delivered feature or research result. No production readiness, predictive benefit, clinical safety, legal compliance, performance capacity, or patient outcome claim should be inferred from this codebase without separate evidence.

