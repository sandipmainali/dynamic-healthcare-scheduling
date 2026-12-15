# Production readiness checklist

**Release recommendation: not verified for real patient/financial data.** Static implementation is substantial; observed P0 correctness/security/financial gaps remain. [Security findings](../security/SECURITY_AUDIT.md) and [tracker](TASK_TRACKER.md) are the evidence basis. Checkboxes below are release gates, not completed merely because configuration exists.

## Correctness and access

- [ ] Booking now checks working hours/grid, server-derived duration, active doctor/department, and offered-slot eligibility inside the transaction; database-backed boundary/concurrency evidence remains outstanding (APT-001/002).
- [ ] Owner/payload-scoped replay and bounded concurrency retry are present in source; cross-patient, changed-payload, and same-payload document retry evidence remains outstanding (APT-003, DB-003).
- [ ] Hold clock expiry and legal transitions agree; settlement/expiry races tested (APT-004, PAY-002).
- [ ] Staff MFA and assigned-doctor check-in checks are present in current source; verify every sensitive route/page with the role matrix (RBAC-001/002).
- [ ] Target-role/invitation/MFA/license activation governance tested (RBAC-003, AUTH-002/003).
- [ ] Security-event device/session revocation tested through real provider paths (AUTH-004, ADM-002).
- [ ] Deny-by-default browser Data API policy and grants were catalog-checked in staging/production; authenticated-role direct-data tests and Supabase Advisor review remain (DB-002).

## Clinical and financial workflows

- [ ] Safe reschedule/transfer preserves original on failure and records exact consent, price, queue date/history (PAT-002, SCH-003).
- [ ] Notes have private/draft isolation and immutable amendment history (DOC-004).
- [ ] Medical uploads have private-bucket assertion, bounded input, quarantine, access/attachment tests (PAT-003).
- [ ] Waitlist offers exclusive, atomic, fair, replay-safe and consistent across clinic dates (WAIT-001/002).
- [ ] Provider charges/refunds and cash collection reconcile; refund intent is distinct from settled return (PAY-001/002/003/004).
- [ ] Notification statuses reflect delivery; durable claims/retry/dead-letter/dedup and lifecycle messages verified (NOTIF-001/002).
- [ ] No ML accuracy/predictive product claim without actual inference/evaluation evidence (SCH-001/004).

## Database and quality

- [x] Repository Prisma schema syntax validated in this audit (V-04; no deployed constraint implication).
- [ ] Clean/upgrade replay, supplemental SQL installation, index drift and populated-data compatibility verified (DB-001).
- [ ] Clinical state/history/queue writes atomic; measured patient overlap policy enforced (DB-003).
- [x] Current branch passed lint, clean-checkout type generation/typecheck, Prisma validation, all 116 unit tests, seven PostgreSQL booking integration cases, and the CI image build on 2026-12-14 (PR #2). Payment/expiry races and deployed Supabase RLS remain unverified.
- [ ] Disposable integration/concurrency/authorization/RLS/browser suites pass on release artifact (TEST-002/003).
- [ ] Keyboard/mobile/assistive workflows pass and labels/focus/errors reviewed (TEST-004).
- [ ] Query/pool/job budgets and load failure handling measured (PERF-001).
- [ ] Dependency/SCA/image scan and high-impact advisories assessed (DEVOPS-002).

## Operations and privacy

- [ ] Release/default branch and CI publish/job triggers aligned and observed (DEVOPS-001).
- [ ] Clean production build/container/public config/health checks pass on staging (DEVOPS-002).
- [ ] Supplemental migrations/policies and Auth/storage/provider settings verified for intended environment (DB-001/002).
- [ ] Redacted correlated logs, access/administrative audit, rate limiting, CSRF/origin policy and security alerts tested (SEC-001/002/004).
- [ ] Approved privacy/retention/export/deletion/processor and actual encryption controls documented (SEC-003).
- [ ] Backup/PITR/restore and rollout/rollback incident rehearsals have evidence and owners (DEVOPS-003).
- [ ] Secrets rotation, bootstrap retirement, on-call/clinical escalation and missed-job alerts operational (DEVOPS-003).
- [ ] Staging UAT and clinical/privacy/operations release decisions attached; license/scope recorded (DOCS-002).

No compliance claim, uptime guarantee or completion percentage is inferred. DEVOPS-003 is BLOCKED on operational environment/ownership evidence; DOCS-002 on owner decisions. Build/configuration presence does not close these gates.
