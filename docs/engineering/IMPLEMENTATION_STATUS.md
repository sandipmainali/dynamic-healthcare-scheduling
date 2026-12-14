# Implementation status

Baseline: 2026-10-17, branch v1/source 6e518ac. [Source inventory](../architecture/PROJECT_STRUCTURE.md) · [executed verification](../testing/TEST_COVERAGE.md).

## Vocabulary

| Status | Meaning |
| --- | --- |
| COMPLETED | Implementation/deliverable exists, its stated acceptance criteria met, relevant verification succeeded |
| IMPLEMENTED — UNVERIFIED | Source exists but required runtime/integration acceptance evidence insufficient |
| IN PROGRESS | Meaningful code exists with specific unmet acceptance criteria |
| NOT STARTED | No meaningful workflow implementation found |
| BLOCKED | Specific unavailable dependency/owner/environment documented |
| NEEDS REFACTOR | Existing implementation has identified design/maintainability issues |
| FAILED VERIFICATION | Relevant executed check failed |
| NOT APPLICABLE | Confirmed outside approved scope |

A component, endpoint, model, green build or passing helper test alone does not complete a healthcare workflow. Mocked providers are not live integration proof. Status and priority are independent.

## Current assessment

**Substantial full-stack prototype; production release not verified.** All four safe local quality commands passed. **No business workflow has complete end-to-end verification.** Only TEST-001 (bounded check execution) and DOCS-001 (documentation with consistency checks) are COMPLETED. Code-present features are deliberately not called completed.

Canonical tracker totals: **49 tasks**: 2 COMPLETED, 6 IMPLEMENTED — UNVERIFIED, 30 IN PROGRESS, 6 NOT STARTED, 3 NEEDS REFACTOR, 2 BLOCKED. No FAILED VERIFICATION or NOT APPLICABLE task assigned. BLOCKED tasks are environment-specific restore/release evidence and owner licensing/scope decisions, not assumed lack of credentials. These counts describe task records, not percentage feature completion.

| Functional area | Current status | Important qualification |
| --- | --- | --- |
| Signup/login/verification/session | IMPLEMENTED — UNVERIFIED | Provider lifecycle not run |
| Recovery/device trust | IN PROGRESS | Browser-only revocation gap |
| Invitation/activation/bootstrap | IN PROGRESS | Cross-system recovery, target MFA, atomic first admin missing |
| Authorization/RLS | IN PROGRESS | Staging and production RLS/grants verified on all public tables; Advisor and authenticated API checks remain |
| Patient portal | IN PROGRESS | Profiles/browsing/documents/booking implemented, workflow evidence absent |
| Doctor portal | IN PROGRESS | Schedules/notes/queues/referrals implemented, consistency/history gaps |
| Admin/reception | IN PROGRESS | CRUD-like operations/fees/walk-in exist; oversight/governance incomplete |
| Dynamic availability/heuristic | IMPLEMENTED — UNVERIFIED | Deterministic source, no learned model/validated prediction metrics |
| Booking/holds/overlap | IN PROGRESS | SQL and transaction defenses; eligibility/replay/expiry/races unverified |
| Waitlist | IN PROGRESS | Promotion/move-up/expiry exist, reservation/claim/fairness gaps |
| Stripe | IMPLEMENTED — UNVERIFIED | Six mocked tests; live signature/provider/settlement unverified |
| eSewa/cash/refunds | IN PROGRESS | Test host, callback/ledger gaps; refunds not processed externally |
| In-app notifications | IMPLEMENTED — UNVERIFIED | UI polling/read storage; transport/retry absent |
| Appointment email/SMS | NOT STARTED | Supabase identity emails are separate |
| ML inference/no-show/real-time ETA producer | NOT STARTED | Tables/enums/displays are not producers |
| Database migration/integrity | IMPLEMENTED — UNVERIFIED | Schema valid; replay/catalog/live state unknown |
| Production deployment/recovery | BLOCKED for environment evidence | Recipes exist, no deployed/restore validation |
| Insurance/video telehealth | NOT STARTED; scope unresolved | Enum values only; not classified NOT APPLICABLE without owner decision |

## Task-level status

| Task | Scope | Status | Priority |
| --- | --- | --- | --- |
| [AUTH-001](TASK_TRACKER.md#auth-001) | Validate signup, verification, login, logout and session expiry | IMPLEMENTED — UNVERIFIED | P1 |
| [AUTH-002](TASK_TRACKER.md#auth-002) | Make both staff invitation paths recoverable and idempotent | IN PROGRESS | P0 |
| [AUTH-003](TASK_TRACKER.md#auth-003) | Make first-superadmin bootstrap atomic and audited | IN PROGRESS | P0 |
| [AUTH-004](TASK_TRACKER.md#auth-004) | Enforce trusted-device revocation after password/security changes | IN PROGRESS | P0 |
| [RBAC-001](TASK_TRACKER.md#rbac-001) | Apply staff MFA to every sensitive staff read and write | IN PROGRESS | P0 |
| [RBAC-002](TASK_TRACKER.md#rbac-002) | Restrict doctor check-in to assigned appointments | IN PROGRESS | P0 |
| [RBAC-003](TASK_TRACKER.md#rbac-003) | Complete activation and role/invitation governance | IN PROGRESS | P0 |
| [PAT-001](TASK_TRACKER.md#pat-001) | Verify profile completion and data update semantics | IN PROGRESS | P1 |
| [PAT-002](TASK_TRACKER.md#pat-002) | Validate appointment browsing and safe self-rescheduling | IN PROGRESS | P1 |
| [PAT-003](TASK_TRACKER.md#pat-003) | Make medical document upload/attachment/access reliable | IN PROGRESS | P0 |
| [DOC-001](TASK_TRACKER.md#doc-001) | Verify availability management and calendars end to end | IMPLEMENTED — UNVERIFIED | P1 |
| [DOC-002](TASK_TRACKER.md#doc-002) | Coordinate blocks/status/offline changes with bookings | IN PROGRESS | P0 |
| [DOC-003](TASK_TRACKER.md#doc-003) | Preserve effective periods and schedule edit history | NEEDS REFACTOR | P2 |
| [DOC-004](TASK_TRACKER.md#doc-004) | Verify clinical note isolation and retain amendment history | IN PROGRESS | P0 |
| [ADM-001](TASK_TRACKER.md#adm-001) | Verify department/fee/dashboard operations and oversight scope | IMPLEMENTED — UNVERIFIED | P1 |
| [ADM-002](TASK_TRACKER.md#adm-002) | Make doctor offboarding and reactivation consistent | IN PROGRESS | P0 |
| [APT-001](TASK_TRACKER.md#apt-001) | Enforce canonical slot eligibility inside booking transaction | IN PROGRESS | P0 |
| [APT-002](TASK_TRACKER.md#apt-002) | Keep clinical priority and duration under server authority | IN PROGRESS | P0 |
| [APT-003](TASK_TRACKER.md#apt-003) | Scope booking idempotency to actor and request content | IN PROGRESS | P0 |
| [APT-004](TASK_TRACKER.md#apt-004) | Make hold expiry and paid confirmation agree | IN PROGRESS | P0 |
| [SCH-001](TASK_TRACKER.md#sch-001) | Verify duration heuristic against booking and calendar policy | IMPLEMENTED — UNVERIFIED | P1 |
| [SCH-002](TASK_TRACKER.md#sch-002) | Define and implement no-show and delay/ETA updates | NOT STARTED | P2 |
| [SCH-003](TASK_TRACKER.md#sch-003) | Make transfers/reschedules atomic, scoped and consent-preserving | IN PROGRESS | P0 |
| [SCH-004](TASK_TRACKER.md#sch-004) | Evaluate learned prediction only after reliable clinical data exists | NOT STARTED | P3 |
| [WAIT-001](TASK_TRACKER.md#wait-001) | Serialize promotion and acceptance with booking reservations | IN PROGRESS | P0 |
| [WAIT-002](TASK_TRACKER.md#wait-002) | Define eligibility, aging and clinic-date consistency | IN PROGRESS | P1 |
| [DB-001](TASK_TRACKER.md#db-001) | Verify clean migrations and supplemental integrity installation | IMPLEMENTED — UNVERIFIED | P0 |
| [DB-002](TASK_TRACKER.md#db-002) | Close RLS/grant gaps and test direct-data access | IN PROGRESS | P0 |
| [DB-003](TASK_TRACKER.md#db-003) | Centralize guarded state changes and concurrency recovery | NEEDS REFACTOR | P0 |
| [PAY-001](TASK_TRACKER.md#pay-001) | Process refunds through provider-confirmed accounting | IN PROGRESS | P0 |
| [PAY-002](TASK_TRACKER.md#pay-002) | Make checkout and settlement concurrency-safe and recoverable | IN PROGRESS | P0 |
| [PAY-003](TASK_TRACKER.md#pay-003) | Harden and validate eSewa callback/test-to-live configuration | IN PROGRESS | P0 |
| [PAY-004](TASK_TRACKER.md#pay-004) | Separate cash reservation, collection and ledger settlement | IN PROGRESS | P1 |
| [NOTIF-001](TASK_TRACKER.md#notif-001) | Implement external appointment delivery or label channels unavailable | NOT STARTED | P1 |
| [NOTIF-002](TASK_TRACKER.md#notif-002) | Implement reliable outbox claiming, retry and deduplication | IN PROGRESS | P1 |
| [SEC-001](TASK_TRACKER.md#sec-001) | Add abuse controls and verify cookie API CSRF policy | NOT STARTED | P0 |
| [SEC-002](TASK_TRACKER.md#sec-002) | Redact logs and audit sensitive access/lifecycle events | IN PROGRESS | P0 |
| [SEC-003](TASK_TRACKER.md#sec-003) | Approve retention, privacy claims and clinical data handling | NOT STARTED | P0 |
| [SEC-004](TASK_TRACKER.md#sec-004) | Normalize request validation, bounds and errors | IN PROGRESS | P1 |
| [TEST-001](TASK_TRACKER.md#test-001) | Run existing safe local quality checks | COMPLETED | P2 |
| [TEST-002](TASK_TRACKER.md#test-002) | Create isolated migration/invariant/concurrency verification | IN PROGRESS | P0 |
| [TEST-003](TASK_TRACKER.md#test-003) | Add route authorization and browser workflow regression | NOT STARTED | P0 |
| [TEST-004](TASK_TRACKER.md#test-004) | Validate accessibility and responsive role workflows | IMPLEMENTED — UNVERIFIED | P2 |
| [PERF-001](TASK_TRACKER.md#perf-001) | Bound queries, batches and pool usage | NEEDS REFACTOR | P2 |
| [DEVOPS-001](TASK_TRACKER.md#devops-001) | Align branch policy and schedule execution with actual release | IN PROGRESS | P1 |
| [DEVOPS-002](TASK_TRACKER.md#devops-002) | Validate environment/setup and production build safely | IN PROGRESS | P1 |
| [DEVOPS-003](TASK_TRACKER.md#devops-003) | Prove backup, recovery, monitoring and release rollback | BLOCKED | P0 |
| [DOCS-001](TASK_TRACKER.md#docs-001) | Publish evidence-based repository audit and cross-reference checks | COMPLETED | P2 |
| [DOCS-002](TASK_TRACKER.md#docs-002) | Resolve owner licensing and product scope decisions | BLOCKED | P3 |

[Task details](TASK_TRACKER.md) contain source paths, verification, gaps, acceptance criteria, dependencies and risks. [Completed work](COMPLETED_WORK.md) explicitly limits proven outcomes.
