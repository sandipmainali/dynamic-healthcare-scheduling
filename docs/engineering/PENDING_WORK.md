# Pending work and production-readiness roadmap

This is dependency-ordered work, not a schedule or effort estimate. [Canonical task details](TASK_TRACKER.md). No pending task is implicitly authorized for code modification by this documentation-only audit.

## Phase 1 — Correctness and critical security

**Goal:** protect patient information, clinical capacity and financial state.

**Required tasks:** RBAC-001/002/003, APT-001/002/003/004, DB-001/002/003, AUTH-002/003/004, PAY-001/002/003, PAT-003, DOC-004, SEC-001/002/003, TEST-002/003. Fix highest-risk paths with isolated regression evidence; parallelizing independent engineering streams does not remove dependencies.

**Dependencies:** disposable DB and identity/provider test targets; approved role/priority/refund/privacy policies. Schema/invariant harness precedes concurrency fixes.

**Exit criteria:** unauthorized actor/aal/resource writes and reads denied; off-hours/offer/priority/replay bypass closed; overlap/transition/expiry races deterministic; no false settled refund; direct-data isolation tested; audit/log privacy checks pass.

**Risks:** broad authorization edits can block staff; migrations can invalidate existing data; payment corrections need reconciliation.

**Verification:** negative route/RLS tests, clean and populated upgrade replay, concurrent booking/payment/offer tests and isolated provider test mode. No real data until evidence reviewed.

## Phase 2 — Complete core healthcare workflows

**Goal:** coherent patient, doctor, reception and admin journeys.

**Required tasks:** AUTH-001, PAT-001/002, DOC-001/002/003, ADM-001/002, PAY-004, SCH-003; continue related P0 fixes before claiming completion.

**Dependencies:** Phase1 invariant/guard contracts; explicit activation/license/MFA and cash collection policy.

**Exit criteria:** full signup-to-visit/note journey; safe reschedule preserves original on failure; schedule/offboarding changes resolve affected appointments; price snapshots and receipts remain consistent.

**Risks:** inconsistent editors, status changes and multi-provider identity writes; operational staff permissions need explicit approval.

**Verification:** browser/route/DB scenarios with independent fixtures, two staff roles and two patients, provider failure injection and clinic-timezone boundaries.

## Phase 3 — Dynamic scheduling and waitlist

**Goal:** reliable capacity reuse and explainable fair scheduling.

**Required tasks:** WAIT-001/002, SCH-001/002; SCH-004 only after data/privacy/clinical scope approval.

**Dependencies:** authoritative booking, shared locks, stable state machine, event/outbox foundation and actual-duration capture.

**Exit criteria:** offers exclusive and replay-safe; concurrent promotion/accept/expire deterministic; eligibility/messages/date/fairness agree; no-show/ETA policies approved and tested. Learned prediction remains optional and cannot be labeled implemented without inference/evaluation.

**Risks:** starvation, moved appointments invalidating fees/queue/reminders, unsupported research claims.

**Verification:** deterministic clocks, seeded queue order, multi-day/timezone/property/race tests; held-out model evaluation only if actual model work is accepted.

## Phase 4 — Payments and notifications

**Goal:** provider-confirmed money and truthful reliable messages.

**Required tasks:** finish PAY-001/002/003/004 and NOTIF-001/002; SCH-003 fee/transfer accounting. Financial P0 fixes begin in Phase1, not deferred until here.

**Dependencies:** approved provider/accounts/currency/refund rules, durable events and secret management.

**Exit criteria:** each charge/refund reconciles; duplicate/failure recovery demonstrated; delivery statuses reflect acknowledgments; retry/dead-letter/replay works; all clinical lifecycle events have approved notifications.

**Risks:** provider outage, delayed settlement, multiple attempts/duplicate events, patient data in third-party payloads.

**Verification:** signed fixtures/provider test mode, concurrent duplicate callbacks, lost-response recovery, worker crash/backoff/replay, missing scheduler alerts.

## Phase 5 — Quality and performance

**Goal:** measurable usability, observability and bounded operation.

**Required tasks:** TEST-003/004, PERF-001, SEC-002/004, DOC-003 and ongoing TEST-001 regression runs.

**Dependencies:** stable feature contracts and isolated staging/browser target.

**Exit criteria:** CI runs relevant integration/role/browser suites; critical keyboard/mobile/assistive journeys pass; query/pool/job budgets measured; redacted correlated logs/alerts support incident diagnosis.

**Risks:** false confidence from helper-only tests or synthetic benchmarks.

**Verification:** representative generated workload, query/pool measurements, accessibility/manual review, failure/alert drills. Do not invent target numbers; agree them with deployment owners.

## Phase 6 — Production preparation

**Goal:** reproducible release and recoverable sensitive-data operations.

**Required tasks:** DEVOPS-001/002/003, SEC-003, DOCS-002, final TEST-001/002/003/004 release run.

**Dependencies:** deployment/clinical/privacy owner decisions, completed P0 work, approved hosting/provider/backup configuration.

**Exit criteria:** release branch/triggers match actual repo; tested artifact/public config/migrations/job schedules; restore and rollback rehearsed; monitoring/rotation/runbooks and clinical/privacy sign-offs linked; licensing/scope recorded.

**Risks:** wrong branch, stale env/public browser config, missing supplemental SQL, failed restore or delayed jobs.

**Verification:** isolated clean install/build/image, staging smoke/UAT, backup restore and migration rollback/forward-repair drill, scheduler alert evidence and release approval.

## Open dependencies

DEVOPS-003 remains BLOCKED by unavailable operational environment/ownership evidence. DOCS-002 remains BLOCKED by owner licensing/scope decisions. Other tasks are incomplete engineering work; missing live verification does not make them falsely completed or failed. No time estimates or release dates are assigned.
