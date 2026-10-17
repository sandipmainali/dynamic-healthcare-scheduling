# Test strategy

[Observed tests/results](TEST_COVERAGE.md) are the baseline. This is a proposed strategy, not a report of tests already implemented.

## Execution safety

Use disposable PostgreSQL/Supabase test projects and test provider accounts, with explicit target guards and generated fixtures. Never run the current seed/integration suite on shared or production data. The existing booking suite deletes rows and assumes fixed fixture IDs/order; fix isolation before expanding it. Keep secrets/clinical records out of snapshots/logs.

## Prioritized acceptance layers

1. **Database/invariants (TEST-002, DB-001):** clean migrations plus integrity SQL, inspect constraints/indexes, populated transfer upgrade, overlap adjacency/terminal states, legal transitions, fee scope/date edges. Verify supplemental SQL installation is a release gate.
2. **Booking/race tests:** off-hours/grid/overrun and offered-slot denial; actor-bound replay; patient priority rejection; same-key/same-slot concurrent requests; safe SERIALIZABLE retry; block/status/edit versus booking; local day boundaries under different host zones.
3. **Financial tests:** real test signatures without charges where possible, paid/unpaid/mismatch events, duplicate concurrent webhook/return-sync, lost provider response, expired unswept holds, superseded attempts, late-paid closed appointment, refund retry/reconciliation, cash receipt semantics, invalid eSewa callback makes no write.
4. **Authorization (TEST-003):** anonymous/invited/active/suspended/disabled, role/target matrix, other patient/doctor IDs, aal1/aal2/trusted/expired device. Assert denied read/write leaves DB unchanged. Test signed-file and private/draft notes explicitly.
5. **Direct-data RLS:** separate from Prisma route tests. Test actual exposed schemas/grants using anonymous/patient/doctor/staff/suspended identities on every table; field-scoped writes, no role/audit/outbox escalation.
6. **Identity/integration:** signup/mail callback/recovery/expired links, invitation/resend/revoke failures, bootstrap race, target MFA enrollment, offboarding/provider errors, trusted-device revocation after provider-side changes.
7. **Browser and accessibility (TEST-004):** complete patient booking/payment return/cancellation, doctor hours/notes/referral, staff activation/walk-in/cash; keyboard/focus/labels/error announcements, mobile/contrast/screen reader.
8. **Operations/performance:** query counts/calendar fan-out/pool exhaustion, job duplicate/concurrent/crash replay, dead letters/alerts, container build/health, safe migration release/rollback and backup restore on staging.

Add meaningful tests for risks rather than mirroring implementation. No new test dependencies were installed in this audit. Choose/approve a browser harness separately.

## Definition of verified completion

A workflow requires successful focused unit/integration, server authorization, relevant DB/provider/runtime checks, failure recovery and user journey evidence. A build/typecheck or isolated pure helper test cannot certify it. Record source commit, test target, expected behavior, command/result and environment limits. Redact identifiers/secrets before storing run evidence.

## CI progression

Keep existing fast checks; add disposable migration/invariant/integration tests before P0 fixes close. Add role/direct-data suite, selected browser tests and dependency scanning; require release artifacts and staging checks on the actual release branch. See TEST-002/003 and DEVOPS-001/002/003 in the [tracker](../engineering/TASK_TRACKER.md).
