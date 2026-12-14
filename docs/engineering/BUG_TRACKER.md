# Bug tracker

Entries record source findings and their current disposition; they are not runtime-reproduced exploit claims. Severity refers to impact; task priority/status live in [TASK_TRACKER.md](TASK_TRACKER.md). [Security findings](../security/SECURITY_AUDIT.md) supply related SEC-F IDs.

| Bug | Severity | Observed defect and source | Expected behavior / verification needed | Tasks |
| --- | --- | --- | --- | --- |
| BUG-001 | High | BookingService.create previously omitted schedule/grid/offer checks | Addressed in current source; verify schedule changes and concurrency in isolated DB tests | APT-001 |
| BUG-002 | High | Patient create/join schemas previously accepted clinical priority, WALK_IN and duration override | Addressed in current schemas; focused booking and duration regression tests pass | APT-002 |
| BUG-003 | High | requestId replay was not actor/payload-scoped | Owner and payload fingerprint checks are present; cross-patient and changed-payload replay cases still need runtime coverage | APT-003 |
| BUG-004 | High | Generic clinical/document reads omit staff MFA | aal1 without trust denied consistently | RBAC-001 |
| BUG-005 | High | Doctor check-in lacks appointment assignment | Wrong doctor gets403/404 with zero writes | RBAC-002 |
| BUG-006 | High | Cancellation/transfer sets REFUNDED without provider request | Only provider-settled refund recorded as completed | PAY-001 |
| BUG-007 | High | eSewa invalid signature marks matching row FAILED | Unauthenticated invalid payload makes no ledger change | PAY-003 |
| BUG-008 | High | Unswept expired hold may be confirmed; HELD→CONFIRMED clashes with SQL guard | Clock and legal-state policy enforced at settlement | APT-004 |
| BUG-009 | High | Settlement and promotion read prior state without atomic claim | Concurrent repeats converge to one event/result | PAY-002, WAIT-001 |
| BUG-010 | High | Transfer expiry/path match absent; acceptance can choose changed time; cancel-before-create | Exact patient-approved valid offer and atomic replacement | SCH-003 |
| BUG-011 | Medium | Standard waitlist expiry/decline is terminal by policy; some legacy standard-list date inputs still use client/UTC dates | State/copy/eligibility/day keys agree across all clinic timezones | WAIT-002 |
| BUG-012 | High | Outbox marks SENT without delivery; retry/claim absent | Truthful acknowledged delivery and durable failure/replay | NOTIF-001/002 |
| BUG-013 | Medium | Weekly save deletes historical/future weekday rows; copy partially commits | Versioned periods and atomic documented edit policy | DOC-003 |
| BUG-014 | High | Finalized note content overwritten, no expected-version check | Immutable amendments and lost-update protection | DOC-004 |
| BUG-015 | Medium | Empty profile patch marks completion; display name separate | Explicit completeness and atomic profile update | PAT-001 |
| BUG-016 | High | Offboarding future-start filter misses active past-start visits; reactivation leaves offline status; Auth responses weakly handled | All active visits resolved and provider/local eligibility agree | ADM-002 |
| BUG-017 | Medium | Fee migration creates/renames/drops Prisma-declared normal index; original unique remains | Clean replay/catalog diff; additive repair if confirmed | DB-001 |
| BUG-018 | Medium | Recommendation metadata chooses primary department even with different department filter | Returned department corresponds to requested membership | ADM-001, SEC-004 |
| BUG-019 | Medium | Appointment move/transfer updates times without queueDate/fee reconciliation | Calendar/queue/fee/reminder state matches new visit | SCH-003, WAIT-001 |
| BUG-020 | Medium | Invalid visitType/date/raw status/JSON can reach500; phone field parsed but not saved in staff profile | Stable400 and explicit supported persistence | SEC-004, PAT-001 |
| BUG-021 | High | Device revocation after reset best-effort browser call | All old trust invalid after security event | AUTH-004 |
| BUG-022 | High | Seed broadly deletes/logs password and omits newer restricted child cleanup | Safe isolated fixture tooling with target guard/no credentials output | TEST-002, SEC-002 |
| BUG-023 | Medium | CI publish main differs observed v1 default; README previously claimed Vercel crons | Actual release branch/schedule verified | DEVOPS-001 |

Primary evidence: [BookingService](../../src/server/services/booking-service.ts), [PaymentService](../../src/server/services/payment-service.ts), [DoctorStatusService](../../src/server/services/doctor-status-service.ts), [WaitlistService](../../src/server/services/waitlist-service.ts), [note service](../../src/server/services/consultation-note-service.ts), [weekly service](../../src/server/services/weekly-template-service.ts), and individual task links. “Expected behavior” is proposed acceptance, not an executed reproduction.
