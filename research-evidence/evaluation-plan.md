# Reproducible evaluation plan

Prepared 2026-10-29 (Asia/Katmandu) for branch `v1`, HEAD `60a23510395aee3bc7b3c80818ea002736eab06e`, including the audited dirty working tree.

**PROPOSED; NOT EXECUTED.** This file is a protocol, not test results or authorization to contact production. Every case below initially has result **NOT RUN**. Existing tests are identified separately from new harness work. Desired invariants are evaluation criteria, not claims that the current implementation satisfies them.

## 1. Freeze the specimen and establish isolation

1. Record HEAD, branch, source hashes, relevant uncommitted patch and untracked source files. Use the fingerprints in [implementation-evidence.md](implementation-evidence.md) to identify core files. A clean checkout of HEAD omits audited changes. Keep any source snapshot free of environment files, credentials and personal records.
2. Use a disposable copy and a fresh PostgreSQL/Supabase test target with synthetic identities. Replace or exclude every local environment file and inherited process setting before importing application modules. An operator must confirm database, identity, storage, payment, application and job targets are isolated; do not record their secret values in reports.
3. Match the configured Node 22 and PostgreSQL 16 families initially (`.github/workflows/ci-cd.yml:21–39`), then record exact runtime, OS, timezone, dependency and database-extension versions. Record resources and connection-pool settings without secrets.
4. Create independent synthetic fixtures per case: two patient accounts; assigned and unassigned doctors; receptionist, admin and superadmin; invited/suspended/disabled users; active departments, membership, fees, duration overrides, rules and blocks. Cover patients with and without application accounts. Use stable generated fixture identifiers confined to the test database.
5. Use a fixed clock and documented UTC instants plus clinic-local dates. Start with the existing integration test's simulated period, but reset each scenario independently. Do not reuse real people, patient records or payment instruments.
6. Use local deterministic provider adapters or mocks first, then separately approved provider test targets with test-only signatures. Provider/network tests must be distinguished from mock-based assertions.

The existing integration file imports the configured Prisma client and deletes appointments (`tests/integration/booking-service.test.ts:5,24–26`). The smoke script can select a remote application (`scripts/api-smoke.ts:3`). Neither should be run until isolation is established.

## 2. Existing command sequence in the disposable copy only

These commands are instructions for a future evaluation. None was run while creating this package. Run sequentially, preserving command, start/end time, exit code, stdout/stderr and a redacted configuration manifest.

```text
npm ci
npm run lint
npm run typecheck
npx --no-install prisma validate
npx --no-install vitest run tests/unit
```

Installation has a generation hook in `package.json`; generation/build may write files. This is why execution belongs in the disposable copy. Before integration tests, provision the test database only:

```text
npm run db:migrate:deploy
npm run db:integrity
```

For the local Supabase-backed target, separately apply the repository's auth/RLS SQL after prerequisite tables exist, using the documented apply script:

```text
npm run db:supabase
```

Then create reviewed synthetic fixtures, inspect database catalogs and execute:

```text
npx --no-install vitest run tests/integration
npm run build
```

The existing integration file needs its referenced fixtures and suitable fee data; the above commands alone do not create them. A clean PostgreSQL-only server does not supply Supabase's auth schema. Fixture provisioning and an isolated auth setup are explicit prerequisites, not completed work.

For the smoke script, start the isolated application only after all targets are checked and make its configurable base resolve to that application before `npm run test:api`. No endpoint values or environment assignments are included here.

## 3. Functional and integration cases

New scenarios below require a test harness that is **NOT FOUND** as a complete suite in the repository. Case IDs support later traceability; record actual responses and persisted rows, not just UI text.

| ID | Reproducible scenario | Oracle / evidence to save |
| --- | --- | --- |
| F01 | Valid patient chooses a returned slot; creates hold; starts checkout; receives successful test settlement; checks in; doctor starts/completes and shares note | Persisted status/history/payment/queue/note transitions agree; no privateNotes in patient output. Link `BookingService.create/confirmPaidAppointment`, check-in route and `ReceptionService`. |
| F02 | Fixed recurring schedule with lunch gap, date bounds, blocks, occupied interval, timed doctor status and active waitlist offer | Compare exact slot starts/ends against an independently calculated expected set, including adjacent non-overlapping intervals and schedule end. Do not use the implementation itself as the oracle. |
| F03 | Submit off-hours/off-grid starts, caller-specified short/long duration or elevated priority, and a doctor whose linked user is not active | Record present acceptance/rejection; compare against human-approved eligibility/trust policy. E08/E12 identify known missing checks. |
| F04 | Replay the same booking key with identical input, changed input, another patient and concurrently | Same authorized action has one effect; changed/cross-patient action does not return another patient's booking. Current E09 behavior may fail this criterion. |
| F05 | Advance fixed clock to immediately before, at and after hold deadline; invoke expiry; apply late settlement | Trace expiry boundary, payment truth and appointment state independently; closed bookings must not be reopened. Record behavior of still-open but overdue holds. |
| F06 | Reserve cash; attempt unpaid check-in; record reception receipt; repeat receipt request | Cash remains pending until receipt; unpaid check-in denied; one logical receipt; client messaging agrees with server state. E17 predicts a UI inconsistency. |
| F07 | Cancel synthetic paid bookings at the 24-hour and 2-hour refund boundaries and nearby instants, plus terminal/in-consultation states | Compare policy arithmetic with independent calculations; distinguish requested/local refund from provider-confirmed refund. Check service/SQL state-machine agreement. |
| F08 | Join waitlist with priority ties and different insertion order; free capacity; accept/decline/expire offers; move an existing confirmed booking earlier | Deterministic weighted/FIFO ordering; only eligible future intervals offered; original booking and linked records preserved until successful move; queue and offer states consistent. |
| F09 | Accept expired/mismatched transfer offer; inject failure between transfer writes; force replacement creation failure during reschedule | No unrelated appointment mutated; no stale offer accepted under approved policy; original booking retained if replacement fails. E20 identifies current gaps. |
| F10 | Upload empty/oversized/wrong-signature documents; access as owner, treating doctor and unrelated users; inspect finalized versus draft note access | Enforce declared limits/ownership, short-lived URL behavior and private-note isolation without real clinical files. |
| I01 | Replay all migrations plus supplemental integrity SQL on a clean test target and a controlled synthetic populated baseline | Save migration logs and catalog definitions; identify failure/drift instead of assuming schema declarations equal deployed constraints. |
| I02 | Exercise illegal status updates and overlapping inserts directly against test database; test exact boundary adjacency | Trigger/exclusion/check constraints reject prohibited operations; adjacent half-open intervals remain allowed. Verify predicate includes COMPLETED and excludes the four named terminal statuses. |
| I03 | Send valid/invalid signed Stripe and eSewa fixtures; unpaid, paid, mismatch, duplicate, delayed and failed callbacks; inject provider timeouts | Verify cryptography separately from mocked tests; reconcile one financial fact with one appointment effect. Preserve redacted event IDs and state changes. |
| I04 | Run reminder/outbox jobs twice and concurrently; crash/retry the worker; simulate unavailable delivery | Check duplicate behavior and whether SENT corresponds to actual acknowledgment. Current outbox lacks demonstrated transport/recovery; record that result explicitly. |

Functional criteria that depend on unapproved clinical, financial or staff policy remain **POLICY PENDING** until the relevant owner defines them. They must not be silently converted into implementation facts.

## 4. Concurrency protocol

Use a start barrier across separate requests/database connections. Proposed experimental settings are 2, 10 and 50 simultaneous contenders, 20 independent rounds per setting; these numbers are a test design, not observed capacity. Pre-register any changes.

For each round, reset only its synthetic fixture namespace, use distinct patients and request keys unless testing replay, launch contenders together, then wait for all commits and inspect the final database. Record successes, conflicts, 5xx responses, deadlocks/serialization errors, lock waits and duplicate side effects.

| ID | Contenders | Required invariant |
| --- | --- | --- |
| C01 | Same doctor and identical interval | Exactly one active allocation if all requests are otherwise valid |
| C02 | Partial overlap; adjacent intervals; distinct doctors | Overlaps rejected for one doctor; adjacency and separate-doctor independence tested separately |
| C03 | Same patient/doctor/day at distinct intervals; repeat on another clinic-local day | Apply the implemented same-day rule consistently; observe cross-doctor patient overlap separately because no patient-wide exclusion is declared |
| C04 | Booking versus block creation, availability edit, doctor-status/offboarding change | Compare final state to the approved schedule-change policy; detect disagreement between writers |
| C05 | Waitlist promotion/accept/decline/expiry and public booking for offered interval | No second allocation or stale active offer; original earlier booking preserved on failure |
| C06 | Paid callback versus hold expiry/cancellation/cash receipt; duplicate callbacks | No booking resurrection, duplicate receipt or false financial outcome |
| C07 | Transfer acceptance, original cancellation and replacement booking | Atomic logical outcome; no lost original booking or mismatched queue/offer state |

Use the supplemental database exclusion, not just application responses, to inspect the invariant. The current concurrency test (`tests/integration/booking-service.test.ts:32–38`) has only two requests and checks fulfillment counts; rejection reason, API contract and broader writers require new assertions.

## 5. Security and accessibility protocol

Build a method-by-method route matrix from `app/api/v1/**/route.ts`. For each sensitive resource, exercise owner/nonowner patients; assigned/unassigned doctors; receptionist/admin/superadmin; unauthenticated, invited, suspended and disabled users; MFA unsatisfied/satisfied; and expired/revoked trusted devices.

Record expected permission from the approved role policy and actual HTTP status/response fields. Cover appointment details, documents, notes, check-in, cash receipt, invitations, bootstrap and job routes. Include malformed JSON/UUID/date/visit-type inputs, missing/incorrect job authentication and duplicate idempotency keys.

Test browser mutation origin/CSRF behavior, cookie flags, logout/recovery/revocation, response headers, body limits, signed URL expiry, direct database/RLS access and storage authorization in the isolated setup. Inspect redacted logs for leaked payloads; perform dependency/advisory review separately. These are not already demonstrated controls.

Run complete keyboard-only booking/payment/cancellation/staff journeys, focus/escape behavior, screen-reader announcements, labels, contrast, zoom and mobile layouts. An automated accessibility checker should supplement manual review. Save tool/version/rule-set evidence; do not claim WCAG conformance from source attributes alone.

## 6. Performance experiment

**NOT RUN; targets UNKNOWN.** No latency, throughput or improvement number is asserted.

Use generated nonclinical data and pre-register fixture sizes, resource limits, connection pool, application mode, query mix, think times, arrival model, warmup, trial length, repetitions, timezone, scheduler/provider behavior and acceptance thresholds. Rebuild identical snapshots between trials.

A reproducible initial design can use synthetic datasets with 10 and 100 doctors and 1,000 and 10,000 appointment rows respectively, and 1, 10 and 50 clients. These are proposed workloads, not usage estimates or supported-scale claims. Define calendar horizon and occupancy distribution explicitly. Separate read availability/recommendation traffic, booking contention, payment callbacks and scheduled jobs; mock network latency deterministically before any provider test runs.

Measure successful operations per second, p50/p95/p99 latency, timeout/error rates by operation, query count/time, connection utilization, lock waits, CPU/memory and scheduler backlog. Validate booking invariants during load. Investigate calendar query fan-out (`AvailabilityService.listAvailableDates:129–138`) and per-doctor recommendation queries (`RecommendationService.recommend:21–37`) without presenting those code patterns as measured bottlenecks.

If claiming improvement, define and implement a documented comparison scheduler separately; run matched workloads/resources with randomized trial order and uncertainty intervals. A causal effect on patient waiting time or clinical outcomes cannot be inferred from API benchmarks.

## 7. Evaluation record and human decisions

Each run should record: case ID; source snapshot/hash; tool/runtime versions; fixture/seed and clock; redacted setup; expected oracle/policy version; command or request; actual result; persisted invariant check; raw-log location; deviations; and reviewer. Mark skipped/blocked/failed/not-run honestly. Keep mock, local integration, provider-test and human-study evidence separate.

Human verification remains required for isolation and source freezing; complete DB/auth/storage setup; role/clinical/refund policies; provider account capabilities and currency behavior; performance acceptance targets; access/logging/retention requirements; and any research involving people or clinical records. No user-study recruitment, consent, ethics approval, clinical validation or measured outcomes are supplied by this package.
