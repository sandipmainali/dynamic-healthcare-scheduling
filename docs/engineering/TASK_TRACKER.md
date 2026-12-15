# Engineering task tracker

Baseline: 2026-10-17, `v1` / `6e518ac`. Current-source dispositions for APT-001–003, RBAC-001/002, and DB-002 were refreshed on 14 December 2026; other task rows may still describe the October baseline and need owner review before release planning. Legacy `docs/tracking` identifiers are historical and may collide by bare ID. [Statuses](IMPLEMENTATION_STATUS.md) · [verification](../testing/TEST_COVERAGE.md) · [roadmap](PENDING_WORK.md).

Priorities: **P0** critical security/patient-data/booking/financial integrity; **P1** core workflow/correctness; **P2** maintainability/performance/accessibility/quality; **P3** optional enhancement/decision. Priority is independent of status. BLOCKED means an unavailable documented dependency. No owner/estimate is invented.

## Task index

| Task ID | Module | Task Description | Status | Priority | Evidence | Verification | Dependencies |
| --- | --- | --- | --- | --- | --- | --- | --- |
| [AUTH-001](#auth-001) | Authentication | Validate signup, verification, login, logout and session expiry | IMPLEMENTED — UNVERIFIED | P1 | [src/components/auth-form.tsx](../../src/components/auth-form.tsx); [app/auth/callback/route.ts](../../app/auth/callback/route.ts); [src/server/auth/require-user.ts](../../src/server/auth/require-user.ts) | Redirect helper tests pass; no identity runtime tests | None |
| [AUTH-002](#auth-002) | Authentication | Make both staff invitation paths recoverable and idempotent | IN PROGRESS | P0 | [src/server/services/invitation-service.ts](../../src/server/services/invitation-service.ts); [src/server/services/admin-doctor-service.ts](../../src/server/services/admin-doctor-service.ts); [app/api/v1/admin/doctors/route.ts](../../app/api/v1/admin/doctors/route.ts); [app/api/v1/invitations/accept/route.ts](../../app/api/v1/invitations/accept/route.ts) | Static review; no provider/database failure tests | DB-001 |
| [AUTH-003](#auth-003) | Authentication | Make first-superadmin bootstrap atomic and audited | IN PROGRESS | P0 | [app/api/v1/bootstrap/route.ts](../../app/api/v1/bootstrap/route.ts) | Source check only | DB-001 |
| [AUTH-004](#auth-004) | Authentication | Enforce trusted-device revocation after password/security changes | IN PROGRESS | P0 | [app/reset-password/page.tsx](../../app/reset-password/page.tsx); [src/server/auth/trusted-device.ts](../../src/server/auth/trusted-device.ts); [app/api/v1/auth/trusted-device/route.ts](../../app/api/v1/auth/trusted-device/route.ts) | MFA/token helper tests pass; lifecycle untested | AUTH-001; RBAC-001 |
| [RBAC-001](#rbac-001) | Authorization | Apply staff MFA to every sensitive staff read and write | IN PROGRESS | P0 | [src/server/auth/require-user.ts](../../src/server/auth/require-user.ts); [app/api/v1/documents/[documentId]/view/route.ts](../../app/api/v1/documents/[documentId]/view/route.ts); [app/api/v1/appointments/[appointmentId]/route.ts](../../app/api/v1/appointments/[appointmentId]/route.ts); [app/(clinic)/appointments/[appointmentId]/page.tsx](../../app/(clinic)/appointments/[appointmentId]/page.tsx) | Central staff MFA check is present; role/AAL route regression cases remain | AUTH-001 |
| [RBAC-002](#rbac-002) | Authorization | Restrict doctor check-in to assigned appointments | IN PROGRESS | P0 | [app/api/v1/appointments/[appointmentId]/check-in/route.ts](../../app/api/v1/appointments/[appointmentId]/check-in/route.ts) | Assignment check is present; denial/reception/admin regression cases remain | RBAC-001 |
| [RBAC-003](#rbac-003) | Authorization | Complete activation and role/invitation governance | IN PROGRESS | P0 | [app/api/v1/admin/staff/[userId]/status/route.ts](../../app/api/v1/admin/staff/[userId]/status/route.ts); [app/api/v1/admin/invitations/[id]/route.ts](../../app/api/v1/admin/invitations/[id]/route.ts); [src/server/services/invitation-service.ts](../../src/server/services/invitation-service.ts); [server-only access migration](../../supabase/migrations/20261214000000_server_only_public_data_access.sql) | Static review only | AUTH-002; DB-002 |
| [PAT-001](#pat-001) | Patient | Verify profile completion and data update semantics | IN PROGRESS | P1 | [app/api/v1/me/route.ts](../../app/api/v1/me/route.ts); [src/server/validation/appointment.ts](../../src/server/validation/appointment.ts); [src/components/patient-details-form.tsx](../../src/components/patient-details-form.tsx) | Seven profile/booking validation tests pass; no persistence test | AUTH-001 |
| [PAT-002](#pat-002) | Patient | Validate appointment browsing and safe self-rescheduling | IN PROGRESS | P1 | [src/server/services/patient-appointment-list.ts](../../src/server/services/patient-appointment-list.ts); [src/components/appointments-browser.tsx](../../src/components/appointments-browser.tsx); [src/components/appointment-actions.tsx](../../src/components/appointment-actions.tsx); [src/server/services/doctor-status-service.ts](../../src/server/services/doctor-status-service.ts) | Static review; browser/API checks NOT EXECUTED | APT-001; SCH-003 |
| [PAT-003](#pat-003) | Patient | Make medical document upload/attachment/access reliable | IN PROGRESS | P0 | [src/server/services/medical-document-service.ts](../../src/server/services/medical-document-service.ts); [app/api/v1/appointments/route.ts](../../app/api/v1/appointments/route.ts); [app/api/v1/me/documents/route.ts](../../app/api/v1/me/documents/route.ts) | Image-signature helper tests only; storage/ownership tests absent | RBAC-001; DB-002; APT-003 |
| [DOC-001](#doc-001) | Doctor | Verify availability management and calendars end to end | IMPLEMENTED — UNVERIFIED | P1 | [src/server/services/availability-service.ts](../../src/server/services/availability-service.ts); [src/components/availability-calendar.tsx](../../src/components/availability-calendar.tsx); [src/components/weekly-availability-editor.tsx](../../src/components/weekly-availability-editor.tsx); [app/api/v1/me/doctor/visit-durations/route.ts](../../app/api/v1/me/doctor/visit-durations/route.ts) | Template/validation tests pass; DB/calendar workflow untested | DB-001; DOC-003 |
| [DOC-002](#doc-002) | Doctor | Coordinate blocks/status/offline changes with bookings | IN PROGRESS | P0 | [app/api/v1/me/doctor/schedule-blocks/route.ts](../../app/api/v1/me/doctor/schedule-blocks/route.ts); [src/server/services/doctor-status-service.ts](../../src/server/services/doctor-status-service.ts); [src/server/services/booking-service.ts](../../src/server/services/booking-service.ts) | Source review; no concurrent tests | APT-001; DB-003 |
| [DOC-003](#doc-003) | Doctor | Preserve effective periods and schedule edit history | NEEDS REFACTOR | P2 | [src/server/services/weekly-template-service.ts](../../src/server/services/weekly-template-service.ts); [app/api/v1/me/doctor/availability/route.ts](../../app/api/v1/me/doctor/availability/route.ts) | Pure template tests pass; persistence behavior not tested | DB-001 |
| [DOC-004](#doc-004) | Doctor | Verify clinical note isolation and retain amendment history | IN PROGRESS | P0 | [src/server/services/consultation-note-service.ts](../../src/server/services/consultation-note-service.ts); [app/api/v1/me/doctor/appointments/[appointmentId]/note/route.ts](../../app/api/v1/me/doctor/appointments/[appointmentId]/note/route.ts); [app/(clinic)/consultations/page.tsx](../../app/(clinic)/consultations/page.tsx) | No clinical-note/authorization tests | RBAC-001; DB-002; DB-003 |
| [ADM-001](#adm-001) | Administration | Verify department/fee/dashboard operations and oversight scope | IMPLEMENTED — UNVERIFIED | P1 | [app/admin/page.tsx](../../app/admin/page.tsx); [app/api/v1/admin/departments/route.ts](../../app/api/v1/admin/departments/route.ts); [app/api/v1/admin/fees/route.ts](../../app/api/v1/admin/fees/route.ts); [src/server/services/fee-service.ts](../../src/server/services/fee-service.ts) | No admin/fee tests | RBAC-003; DB-001 |
| [ADM-002](#adm-002) | Administration | Make doctor offboarding and reactivation consistent | IN PROGRESS | P0 | [src/server/services/admin-doctor-service.ts](../../src/server/services/admin-doctor-service.ts); [app/api/v1/admin/doctors/[doctorId]/route.ts](../../app/api/v1/admin/doctors/[doctorId]/route.ts); [app/api/v1/admin/staff/[userId]/status/route.ts](../../app/api/v1/admin/staff/[userId]/status/route.ts) | Static review only | AUTH-004; PAY-001; DOC-002 |
| [APT-001](#apt-001) | Appointments | Enforce canonical slot eligibility inside booking transaction | IN PROGRESS | P0 | [src/server/services/booking-service.ts](../../src/server/services/booking-service.ts); [src/server/services/availability-service.ts](../../src/server/services/availability-service.ts); [app/api/v1/appointments/route.ts](../../app/api/v1/appointments/route.ts) | Schedule/grid/status/offer checks are present; database boundary and concurrency cases remain | DB-001 |
| [APT-002](#apt-002) | Appointments | Keep clinical priority and duration under server authority | IMPLEMENTED - UNVERIFIED | P0 | [src/server/validation/appointment.ts](../../src/server/validation/appointment.ts); [src/server/services/booking-service.ts](../../src/server/services/booking-service.ts); [src/components/appointment-priority-select.tsx](../../src/components/appointment-priority-select.tsx) | 12 focused unit tests pass; strict schema, schedule validation, shared duration resolver, and staff priority route reviewed; DB-backed concurrency/auth tests remain | APT-001 |
| [APT-003](#apt-003) | Appointments | Scope booking idempotency to actor and request content | IN PROGRESS | P0 | [src/server/services/booking-service.ts](../../src/server/services/booking-service.ts); [app/api/v1/appointments/route.ts](../../app/api/v1/appointments/route.ts); [src/server/services/medical-document-service.ts](../../src/server/services/medical-document-service.ts) | Owner and payload HMAC checks are present; replay regression cases remain | DB-001 |
| [APT-004](#apt-004) | Appointments | Make hold expiry and paid confirmation agree | IMPLEMENTED - UNVERIFIED | P0 | [src/server/services/hold-expiration-service.ts](../../src/server/services/hold-expiration-service.ts); [src/server/services/booking-service.ts](../../src/server/services/booking-service.ts); [app/api/v1/jobs/expire-holds/route.ts](../../app/api/v1/jobs/expire-holds/route.ts) | Conditional release, wall-clock settlement guard, and focused unit tests pass; database race test remains | PAY-002; DB-001 |
| [SCH-001](#sch-001) | Scheduling | Use one server-derived duration policy for availability and booking | IMPLEMENTED - UNVERIFIED | P1 | [src/server/services/duration-estimator.ts](../../src/server/services/duration-estimator.ts); [src/server/services/availability-service.ts](../../src/server/services/availability-service.ts); [src/server/services/booking-service.ts](../../src/server/services/booking-service.ts) | Shared-resolution unit test passes; live database boundary and concurrency cases remain | APT-002 |
| [SCH-002](#sch-002) | Scheduling | Define and implement no-show and delay/ETA updates | NOT STARTED | P2 | [prisma/schema.prisma](../../prisma/schema.prisma); [src/server/services/reception-service.ts](../../src/server/services/reception-service.ts); [src/lib/queue.ts](../../src/lib/queue.ts) | Search found enum/display fields but no no-show writer or ETA recomputation worker | DB-003; NOTIF-002 |
| [SCH-003](#sch-003) | Scheduling | Make transfers/reschedules atomic, scoped and consent-preserving | IN PROGRESS | P0 | [src/server/services/doctor-status-service.ts](../../src/server/services/doctor-status-service.ts); [app/api/v1/appointments/[appointmentId]/transfer/route.ts](../../app/api/v1/appointments/[appointmentId]/transfer/route.ts) | Source-confirmed missing expiry/path binding and separate writes | APT-001; PAY-001; DB-003 |
| [SCH-004](#sch-004) | Scheduling | Evaluate learned prediction only after reliable clinical data exists | NOT STARTED | P3 | [src/server/services/duration-estimator.ts](../../src/server/services/duration-estimator.ts); [prisma/schema.prisma](../../prisma/schema.prisma) | No model artifact/load/inference service found | SCH-001; DOC-004; SEC-003 |
| [WAIT-001](#wait-001) | Waitlist | Serialize promotion and acceptance with booking reservations | IN PROGRESS | P0 | [src/server/services/waitlist-service.ts](../../src/server/services/waitlist-service.ts); [src/server/services/availability-service.ts](../../src/server/services/availability-service.ts); [src/server/services/booking-service.ts](../../src/server/services/booking-service.ts) | Static review; no waitlist tests | APT-001; APT-003; DB-003 |
| [WAIT-002](#wait-002) | Waitlist | Define eligibility, aging and clinic-date consistency | IN PROGRESS | P1 | [src/server/services/waitlist-service.ts](../../src/server/services/waitlist-service.ts); [app/api/v1/appointments/[appointmentId]/cancel/route.ts](../../app/api/v1/appointments/[appointmentId]/cancel/route.ts); [src/server/services/booking-service.ts](../../src/server/services/booking-service.ts) | Source review only | WAIT-001; APT-002 |
| [DB-001](#db-001) | Database | Verify clean migrations and supplemental integrity installation | IMPLEMENTED - UNVERIFIED | P0 | [prisma/migrations](../../prisma/migrations); [prisma/sql/postgres_integrity.sql](../../prisma/sql/postgres_integrity.sql); [prisma/apply-integrity.ts](../../prisma/apply-integrity.ts); [prisma/apply-supabase.ts](../../prisma/apply-supabase.ts) | Schema validation passes; migration replay and overlap constraint catalog checks pending | None |
| [DB-002](#db-002) | Database | Close RLS/grant gaps and test direct-data access | IN PROGRESS | P0 | [server-only access migration](../../supabase/migrations/20261214000000_server_only_public_data_access.sql); [prisma/schema.prisma](../../prisma/schema.prisma) | Deployment catalog checks and anonymous denial are recorded; authenticated-role direct-data tests remain | DB-001 |
| [DB-003](#db-003) | Database | Centralize guarded state changes and concurrency recovery | NEEDS REFACTOR | P0 | [src/server/services/booking-service.ts](../../src/server/services/booking-service.ts); [src/server/services/reception-service.ts](../../src/server/services/reception-service.ts); [src/server/services/doctor-status-service.ts](../../src/server/services/doctor-status-service.ts); [app/api/v1/appointments/[appointmentId]/check-in/route.ts](../../app/api/v1/appointments/[appointmentId]/check-in/route.ts) | No executed transaction/race checks | DB-001 |
| [PAY-001](#pay-001) | Payments | Process refunds through provider-confirmed accounting | IN PROGRESS | P0 | [src/server/services/booking-service.ts](../../src/server/services/booking-service.ts); [src/server/services/doctor-status-service.ts](../../src/server/services/doctor-status-service.ts); [src/server/services/admin-doctor-service.ts](../../src/server/services/admin-doctor-service.ts); [src/lib/refund-policy.ts](../../src/lib/refund-policy.ts) | No refund provider implementation/tests | PAY-002 |
| [PAY-002](#pay-002) | Payments | Make checkout and settlement concurrency-safe and recoverable | IN PROGRESS | P0 | [src/server/services/payment-service.ts](../../src/server/services/payment-service.ts); [src/server/services/booking-service.ts](../../src/server/services/booking-service.ts); [tests/unit/payment-service.test.ts](../../tests/unit/payment-service.test.ts) | Six mocked Stripe tests pass; provider/DB races untested | DB-001; DB-003 |
| [PAY-003](#pay-003) | Payments | Harden and validate eSewa callback/test-to-live configuration | IN PROGRESS | P0 | [src/server/services/payment-service.ts](../../src/server/services/payment-service.ts); [app/api/v1/payments/webhooks/esewa/route.ts](../../app/api/v1/payments/webhooks/esewa/route.ts) | No eSewa tests/runtime | PAY-002; SEC-004 |
| [PAY-004](#pay-004) | Payments | Separate cash reservation, collection and ledger settlement | IN PROGRESS | P1 | [src/server/services/reception-service.ts](../../src/server/services/reception-service.ts); [src/server/services/payment-service.ts](../../src/server/services/payment-service.ts); [app/api/v1/reception/cash/route.ts](../../app/api/v1/reception/cash/route.ts) | No cash tests | APT-004; PAY-002 |
| [NOTIF-001](#notif-001) | Notifications | Implement external appointment delivery or label channels unavailable | NOT STARTED | P1 | [src/server/services/outbox-service.ts](../../src/server/services/outbox-service.ts); [src/server/services/admin-doctor-service.ts](../../src/server/services/admin-doctor-service.ts); [prisma/schema.prisma](../../prisma/schema.prisma) | No appointment email/SMS adapter found | NOTIF-002; SEC-003 |
| [NOTIF-002](#notif-002) | Notifications | Implement reliable outbox claiming, retry and deduplication | IN PROGRESS | P1 | [src/server/services/outbox-service.ts](../../src/server/services/outbox-service.ts); [app/api/v1/jobs/process-outbox/route.ts](../../app/api/v1/jobs/process-outbox/route.ts); [app/api/v1/jobs/send-reminders/route.ts](../../app/api/v1/jobs/send-reminders/route.ts) | No worker/reminder tests | DB-003 |
| [SEC-001](#sec-001) | Security | Add abuse controls and verify cookie API CSRF policy | NOT STARTED | P0 | [src/server/auth/cron.ts](../../src/server/auth/cron.ts); [src/lib/supabase/middleware.ts](../../src/lib/supabase/middleware.ts); [app/api/v1/bootstrap/route.ts](../../app/api/v1/bootstrap/route.ts); [app/api/v1/recommendations/route.ts](../../app/api/v1/recommendations/route.ts) | No app limiter/origin/token defense found; runtime/provider settings unverified | RBAC-001; SEC-004 |
| [SEC-002](#sec-002) | Security | Redact logs and audit sensitive access/lifecycle events | IN PROGRESS | P0 | [src/server/http.ts](../../src/server/http.ts); [prisma/seed.ts](../../prisma/seed.ts); [src/server/services/medical-document-service.ts](../../src/server/services/medical-document-service.ts); [prisma/schema.prisma](../../prisma/schema.prisma) | Static review only | SEC-003 |
| [SEC-003](#sec-003) | Security | Approve retention, privacy claims and clinical data handling | NOT STARTED | P0 | [app/privacy/page.tsx](../../app/privacy/page.tsx); [app/terms/page.tsx](../../app/terms/page.tsx); [prisma/schema.prisma](../../prisma/schema.prisma); [src/server/services/medical-document-service.ts](../../src/server/services/medical-document-service.ts) | No legal/retention/encryption deployment assessment | DB-002; DOC-004 |
| [SEC-004](#sec-004) | Security | Normalize request validation, bounds and errors | IN PROGRESS | P1 | [app/api/v1/recommendations/route.ts](../../app/api/v1/recommendations/route.ts); [app/api/v1/doctors/[doctorId]/availability/route.ts](../../app/api/v1/doctors/[doctorId]/availability/route.ts); [app/api/v1/admin/staff/[userId]/status/route.ts](../../app/api/v1/admin/staff/[userId]/status/route.ts); [src/server/http.ts](../../src/server/http.ts) | Schema helper tests pass; route parsing tests absent | None |
| [TEST-001](#test-001) | Testing | Run existing safe local quality checks | COMPLETED | P2 | [package.json](../../package.json); [vitest.config.ts](../../vitest.config.ts); [tests/unit](../../tests/unit); [docs/testing/TEST_COVERAGE.md](../../docs/testing/TEST_COVERAGE.md) | 2026-10-17 lint/typecheck/schema valid; 10 files, 58 unit tests passed | None |
| [TEST-002](#test-002) | Testing | Create isolated migration/invariant/concurrency verification | IN PROGRESS | P0 | [tests/integration/booking-service.test.ts](../../tests/integration/booking-service.test.ts); [.github/workflows/ci-cd.yml](../../.github/workflows/ci-cd.yml); [prisma/seed.ts](../../prisma/seed.ts) | Seven-case booking DB suite passes in CI; expiry/payment/waitlist race and RLS tests remain | DB-001; APT-001; PAY-002; WAIT-001 |
| [TEST-003](#test-003) | Testing | Add route authorization and browser workflow regression | NOT STARTED | P0 | [tests](../../tests); [scripts/api-smoke.ts](../../scripts/api-smoke.ts); [app/api/v1](../../app/api/v1) | No route authorization/E2E/component framework found | RBAC-001; RBAC-002; AUTH-001; TEST-002 |
| [TEST-004](#test-004) | Testing | Validate accessibility and responsive role workflows | IMPLEMENTED — UNVERIFIED | P2 | [src/components/modal.tsx](../../src/components/modal.tsx); [src/components/auth/fields.tsx](../../src/components/auth/fields.tsx); [src/components/portal-shell.tsx](../../src/components/portal-shell.tsx); [app/reset-password/page.tsx](../../app/reset-password/page.tsx) | No automated/manual browser accessibility checks | AUTH-001; PAT-002; DOC-001 |
| [PERF-001](#perf-001) | Performance | Bound queries, batches and pool usage | NEEDS REFACTOR | P2 | [src/server/services/availability-service.ts](../../src/server/services/availability-service.ts); [src/server/services/recommendation-service.ts](../../src/server/services/recommendation-service.ts); [src/server/services/outbox-service.ts](../../src/server/services/outbox-service.ts); [app/api/v1/me/doctor/schedule-blocks/route.ts](../../app/api/v1/me/doctor/schedule-blocks/route.ts); [src/server/db.ts](../../src/server/db.ts) | No benchmarks/load tests | SEC-004; DB-001 |
| [DEVOPS-001](#devops-001) | Deployment | Align branch policy and schedule execution with actual release | IN PROGRESS | P1 | [.github/workflows/ci-cd.yml](../../.github/workflows/ci-cd.yml); [.github/workflows/scheduled-jobs.yml](../../.github/workflows/scheduled-jobs.yml); [vercel.json](../../vercel.json) | Static config only; no Actions history/live jobs inspected | DB-001; NOTIF-002 |
| [DEVOPS-002](#devops-002) | Deployment | Validate environment/setup and production build safely | IN PROGRESS | P1 | [.env.example](../../.env.example); [prisma.config.ts](../../prisma.config.ts); [src/server/env.ts](../../src/server/env.ts); [Dockerfile](../../Dockerfile); [app/layout.tsx](../../app/layout.tsx); [package.json](../../package.json) | Lint/type/schema/unit passed; npm ci/build/image NOT EXECUTED | DB-001 |
| [DEVOPS-003](#devops-003) | Deployment | Prove backup, recovery, monitoring and release rollback | BLOCKED | P0 | [docs/PRODUCTION_RUNBOOK.md](../../docs/PRODUCTION_RUNBOOK.md); [Dockerfile](../../Dockerfile); [next.config.ts](../../next.config.ts); [app/api/v1/health/route.ts](../../app/api/v1/health/route.ts) | No hosting/database operational access or restore evidence | DEVOPS-001; DEVOPS-002; SEC-003 |
| [DOCS-001](#docs-001) | Documentation | Publish evidence-based repository audit and cross-reference checks | COMPLETED | P2 | [README.md](../../README.md); [docs/README.md](../../docs/README.md); [docs/engineering/TASK_TRACKER.md](../../docs/engineering/TASK_TRACKER.md) | Documentation link/source/catalog/task consistency checks recorded in TEST_COVERAGE.md | TEST-001 |
| [DOCS-002](#docs-002) | Documentation | Resolve owner licensing and product scope decisions | BLOCKED | P3 | [package.json](../../package.json); [tracked file inventory](../../docs/architecture/PROJECT_STRUCTURE.md); [docs/requirements/authentication-and-authorization.md](../../docs/requirements/authentication-and-authorization.md) | No license file or owner decision provided | None |

## Task details

Acceptance requires the listed behavior and linked verification; source code alone does not close a workflow.

<a id="auth-001"></a>

### AUTH-001 — Validate signup, verification, login, logout and session expiry

**Status:** IMPLEMENTED — UNVERIFIED  
**Priority:** P1  
**Description:** Validate signup, verification, login, logout and session expiry.  
**Current implementation:** Supabase browser/SSR flows and verified-patient guard exist.  
**Evidence:** [src/components/auth-form.tsx](../../src/components/auth-form.tsx); [app/auth/callback/route.ts](../../app/auth/callback/route.ts); [src/server/auth/require-user.ts](../../src/server/auth/require-user.ts).  
**Verification:** Redirect helper tests pass; no identity runtime tests.  
**Missing functionality / limits:** Real verification delivery, expired/revoked sessions and logout behavior are untested.

**Acceptance criteria:**

- [ ] Run signup, resend, login, logout, expired callback, disabled-user and refresh cases in isolated Supabase.
- [ ] Assert unverified patient operations are denied.

**Dependencies:** None.  
**Risk:** Identity failures block all authenticated care journeys.  
**Recommended implementation:** Use test identities and provider settings captured without secrets.

<a id="auth-002"></a>

### AUTH-002 — Make both staff invitation paths recoverable and idempotent

**Status:** IN PROGRESS  
**Priority:** P0  
**Description:** Make both staff invitation paths recoverable and idempotent.  
**Current implementation:** Generic invites persist Invitation; direct doctor provision invites then writes local records.  
**Evidence:** [src/server/services/invitation-service.ts](../../src/server/services/invitation-service.ts); [src/server/services/admin-doctor-service.ts](../../src/server/services/admin-doctor-service.ts); [app/api/v1/admin/doctors/route.ts](../../app/api/v1/admin/doctors/route.ts); [app/api/v1/invitations/accept/route.ts](../../app/api/v1/invitations/accept/route.ts).  
**Verification:** Static review; no provider/database failure tests.  
**Missing functionality / limits:** No cross-system recovery; direct doctor path has no Invitation row; acceptance relies on email/latest pending row and a unique accepted user.

**Acceptance criteria:**

- [ ] Retry after each provider/DB failure without duplicate identity/role/profile.
- [ ] Validate acceptance expiry/revocation and concurrent acceptance.
- [ ] Audit invite/resend/revoke.

**Dependencies:** DB-001.  
**Risk:** Orphan identities, lost invites and inconsistent privileges.  
**Recommended implementation:** Persist an operation record before provider calls and reconcile external IDs; share onboarding service.

<a id="auth-003"></a>

### AUTH-003 — Make first-superadmin bootstrap atomic and audited

**Status:** IN PROGRESS  
**Priority:** P0  
**Description:** Make first-superadmin bootstrap atomic and audited.  
**Current implementation:** Shared-secret bootstrap checks for an existing superadmin, creates Auth identity then roles.  
**Evidence:** [app/api/v1/bootstrap/route.ts](../../app/api/v1/bootstrap/route.ts).  
**Verification:** Source check only.  
**Missing functionality / limits:** Check and creation are non-atomic; no audit event, strict schema or cross-system recovery.

**Acceptance criteria:**

- [ ] Two concurrent bootstrap calls produce one authorized first account.
- [ ] Disabled secret fails closed.
- [ ] Record audit and recover partial failure.
- [ ] Remove capability after use.

**Dependencies:** DB-001.  
**Risk:** Multiple privileged accounts or partial bootstrap.  
**Recommended implementation:** Use a database bootstrap claim/lock plus recoverable invitation operation.

<a id="auth-004"></a>

### AUTH-004 — Enforce trusted-device revocation after password/security changes

**Status:** IN PROGRESS  
**Priority:** P0  
**Description:** Enforce trusted-device revocation after password/security changes.  
**Current implementation:** Reset page makes a best-effort DELETE; offboarding revokes devices.  
**Evidence:** [app/reset-password/page.tsx](../../app/reset-password/page.tsx); [src/server/auth/trusted-device.ts](../../src/server/auth/trusted-device.ts); [app/api/v1/auth/trusted-device/route.ts](../../app/api/v1/auth/trusted-device/route.ts).  
**Verification:** MFA/token helper tests pass; lifecycle untested.  
**Missing functionality / limits:** Direct provider password changes or failed browser calls can leave trust active.

**Acceptance criteria:**

- [ ] Change/reset password through supported and direct provider paths.
- [ ] Prove all prior trust tokens fail.
- [ ] Handle revocation failure without reporting secured completion.

**Dependencies:** AUTH-001; RBAC-001.  
**Risk:** Old browser trust can survive a security event.  
**Recommended implementation:** Bind device trust to a server-maintained security version or verified identity event.

<a id="rbac-001"></a>

### RBAC-001 — Apply staff MFA to every sensitive staff read and write

**Status:** IN PROGRESS  
**Priority:** P0  
**Description:** Apply staff MFA to every sensitive staff read and write.  
**Current implementation:** Generic protected-user context applies the staff MFA policy; patient-only flows remain outside staff step-up.
**Evidence:** [src/server/auth/require-user.ts](../../src/server/auth/require-user.ts); [app/api/v1/documents/[documentId]/view/route.ts](../../app/api/v1/documents/[documentId]/view/route.ts); [app/api/v1/appointments/[appointmentId]/route.ts](../../app/api/v1/appointments/[appointmentId]/route.ts); [app/(clinic)/appointments/[appointmentId]/page.tsx](../../app/(clinic)/appointments/[appointmentId]/page.tsx).  
**Verification:** Source change is present; role/AAL route regression cases have not been executed.
**Missing functionality / limits:** Runtime behavior and coverage of every page/API path remain to be verified.

**Acceptance criteria:**

- [ ] At aal1 without device trust, all staff clinical/document/appointment reads fail.
- [ ] Fresh aal2/trust succeeds only within scope.
- [ ] Patient-own flow remains valid.

**Dependencies:** AUTH-001.  
**Risk:** Second-factor policy bypass for patient information.  
**Recommended implementation:** Retain central staff step-up and execute the authorization matrix across pages and APIs.

<a id="rbac-002"></a>

### RBAC-002 — Restrict doctor check-in to assigned appointments

**Status:** IN PROGRESS  
**Priority:** P0  
**Description:** Restrict doctor check-in to assigned appointments.  
**Current implementation:** Role guard permits DOCTOR, reception and admins; doctor check-in additionally verifies appointment assignment.
**Evidence:** [app/api/v1/appointments/[appointmentId]/check-in/route.ts](../../app/api/v1/appointments/[appointmentId]/check-in/route.ts).  
**Verification:** Assignment check is present in source; role-specific regression cases have not been executed.
**Missing functionality / limits:** Confirm denial creates no queue, history, or audit mutation and that receptionist/admin paths continue to work.

**Acceptance criteria:**

- [ ] Doctor A cannot check in Doctor B's appointment.
- [ ] Assigned doctor and authorized reception can.
- [ ] Failed requests make no history/queue changes.

**Dependencies:** RBAC-001.  
**Risk:** Unauthorized alteration of another clinician's queue.  
**Recommended implementation:** Check assignment before mutation in the shared transition service.

<a id="rbac-003"></a>

### RBAC-003 — Complete activation and role/invitation governance

**Status:** IN PROGRESS  
**Priority:** P0  
**Description:** Complete activation and role/invitation governance.  
**Current implementation:** Create-admin/superadmin invitations require superadmin; target superadmin status has a guard.  
**Evidence:** [app/api/v1/admin/staff/[userId]/status/route.ts](../../app/api/v1/admin/staff/[userId]/status/route.ts); [app/api/v1/admin/invitations/[id]/route.ts](../../app/api/v1/admin/invitations/[id]/route.ts); [src/server/services/invitation-service.ts](../../src/server/services/invitation-service.ts); [server-only access migration](../../supabase/migrations/20261214000000_server_only_public_data_access.sql).
**Verification:** Static review only.  
**Missing functionality / limits:** Activation checks profile but not target MFA; resend/revoke lacks target-role policy; RLS scheduler helper lacks active/MFA checks.

**Acceptance criteria:**

- [ ] Define and pass admin/superadmin target-role matrix.
- [ ] Activation requires target MFA and documented license review.
- [ ] Suspended direct-data identities denied.

**Dependencies:** AUTH-002; DB-002.  
**Risk:** Inconsistent administrative authority and active accounts without required enrollment.  
**Recommended implementation:** Use explicit capability/target checks shared by create/resend/revoke/activate.

<a id="pat-001"></a>

### PAT-001 — Verify profile completion and data update semantics

**Status:** IN PROGRESS  
**Priority:** P1  
**Description:** Verify profile completion and data update semantics.  
**Current implementation:** Own profile is editable; phone/length validation exists.  
**Evidence:** [app/api/v1/me/route.ts](../../app/api/v1/me/route.ts); [src/server/validation/appointment.ts](../../src/server/validation/appointment.ts); [src/components/patient-details-form.tsx](../../src/components/patient-details-form.tsx).  
**Verification:** Seven profile/booking validation tests pass; no persistence test.  
**Missing functionality / limits:** Empty PATCH sets profileCompletedAt; profile and display name update separately; no required completion definition.

**Acceptance criteria:**

- [ ] Define minimum required profile.
- [ ] Empty PATCH cannot certify completion.
- [ ] Clearing fields and invalid/future dates behave consistently.
- [ ] Name/profile writes are atomic.

**Dependencies:** AUTH-001.  
**Risk:** Incomplete or inconsistent clinical contact/profile data.  
**Recommended implementation:** Use one profile service with explicit completion computation.

<a id="pat-002"></a>

### PAT-002 — Validate appointment browsing and safe self-rescheduling

**Status:** IN PROGRESS  
**Priority:** P1  
**Description:** Validate appointment browsing and safe self-rescheduling.  
**Current implementation:** Cursor browsing, cancellation, attendance and offer-decision UI exist.  
**Evidence:** [src/server/services/patient-appointment-list.ts](../../src/server/services/patient-appointment-list.ts); [src/components/appointments-browser.tsx](../../src/components/appointments-browser.tsx); [src/components/appointment-actions.tsx](../../src/components/appointment-actions.tsx); [src/server/services/doctor-status-service.ts](../../src/server/services/doctor-status-service.ts).  
**Verification:** Static review; browser/API checks NOT EXECUTED.  
**Missing functionality / limits:** No general atomic self-rescheduling API; transfer-specific rescheduling cancels first.

**Acceptance criteria:**

- [ ] Browse stable pages/history and payment status.
- [ ] Failed reschedule preserves original reservation/payment.
- [ ] Cross-patient requests denied.

**Dependencies:** APT-001; SCH-003.  
**Risk:** Patient loses a valid booking on failed replacement.  
**Recommended implementation:** Add one transactional reschedule operation with explicit fee/payment policy.

<a id="pat-003"></a>

### PAT-003 — Make medical document upload/attachment/access reliable

**Status:** IN PROGRESS  
**Priority:** P0  
**Description:** Make medical document upload/attachment/access reliable.  
**Current implementation:** Private bucket, size/signature checks, pending limits, owner/assigned-doctor URL gate exist.  
**Evidence:** [src/server/services/medical-document-service.ts](../../src/server/services/medical-document-service.ts); [app/api/v1/appointments/route.ts](../../app/api/v1/appointments/route.ts); [app/api/v1/me/documents/route.ts](../../app/api/v1/me/documents/route.ts).  
**Verification:** Image-signature helper tests only; storage/ownership tests absent.  
**Missing functionality / limits:** Attachment follows booking outside transaction; concurrent counts/attach can race; no malware/quarantine; existing bucket privacy unverified.

**Acceptance criteria:**

- [ ] Parallel attach assigns each document once with exact count.
- [ ] Other patient/doctor denied.
- [ ] Enforce stream/body limits and existing-bucket privacy.
- [ ] Quarantine malicious PDFs.
- [ ] Audit access.

**Dependencies:** RBAC-001; DB-002; APT-003.  
**Risk:** Sensitive document exposure or attachment loss.  
**Recommended implementation:** Attach metadata in booking transaction; preconfigure private storage and bounded upload/quarantine.

<a id="doc-001"></a>

### DOC-001 — Verify availability management and calendars end to end

**Status:** IMPLEMENTED — UNVERIFIED  
**Priority:** P1  
**Description:** Verify availability management and calendars end to end.  
**Current implementation:** Rules, weekly templates, visit durations, calendars and own-scope CRUD exist.  
**Evidence:** [src/server/services/availability-service.ts](../../src/server/services/availability-service.ts); [src/components/availability-calendar.tsx](../../src/components/availability-calendar.tsx); [src/components/weekly-availability-editor.tsx](../../src/components/weekly-availability-editor.tsx); [app/api/v1/me/doctor/visit-durations/route.ts](../../app/api/v1/me/doctor/visit-durations/route.ts).  
**Verification:** Template/validation tests pass; DB/calendar workflow untested.  
**Missing functionality / limits:** No integrated tests for effective periods, overlaps, timezone/weekdays and booked slot boundaries.

**Acceptance criteria:**

- [ ] Persist template/override.
- [ ] Prove all returned slots fit windows and avoid blocks/appointments.
- [ ] Run under UTC and non-UTC host zones.

**Dependencies:** DB-001; DOC-003.  
**Risk:** Wrong calendar times or misleading availability.  
**Recommended implementation:** Test pure slot calculation separately from bounded database reads.

<a id="doc-002"></a>

### DOC-002 — Coordinate blocks/status/offline changes with bookings

**Status:** IN PROGRESS  
**Priority:** P0  
**Description:** Coordinate blocks/status/offline changes with bookings.  
**Current implementation:** Blocks count affected bookings; time-boxed BUSY/offline status triggers notifications/offers.  
**Evidence:** [app/api/v1/me/doctor/schedule-blocks/route.ts](../../app/api/v1/me/doctor/schedule-blocks/route.ts); [src/server/services/doctor-status-service.ts](../../src/server/services/doctor-status-service.ts); [src/server/services/booking-service.ts](../../src/server/services/booking-service.ts).  
**Verification:** Source review; no concurrent tests.  
**Missing functionality / limits:** Block/status writes do not share booking doctor lock; existing appointments can remain inside a new block; status workflow spans writes.

**Acceptance criteria:**

- [ ] Concurrent block/status and booking cannot violate policy.
- [ ] Affected appointments receive durable action/notification.
- [ ] Retries do not duplicate offers.

**Dependencies:** APT-001; DB-003.  
**Risk:** Bookings during unavailability and stranded patients.  
**Recommended implementation:** Share doctor lock and persist affected-work events in transaction.

<a id="doc-003"></a>

### DOC-003 — Preserve effective periods and schedule edit history

**Status:** NEEDS REFACTOR  
**Priority:** P2  
**Description:** Preserve effective periods and schedule edit history.  
**Current implementation:** Weekly editor replaces all rows for a weekday; legacy effective-date CRUD coexists.  
**Evidence:** [src/server/services/weekly-template-service.ts](../../src/server/services/weekly-template-service.ts); [app/api/v1/me/doctor/availability/route.ts](../../app/api/v1/me/doctor/availability/route.ts).  
**Verification:** Pure template tests pass; persistence behavior not tested.  
**Missing functionality / limits:** Save deletes historical/future periods; copy commits per target day; activation can reactivate expired rows.

**Acceptance criteria:**

- [ ] Editing a future week preserves prior/future schedule periods.
- [ ] Failed multi-day copy has defined atomic outcome.
- [ ] Both editors follow one contract.

**Dependencies:** DB-001.  
**Risk:** Silent configuration loss and confusing calendars.  
**Recommended implementation:** Version effective periods through one scheduling service.

<a id="doc-004"></a>

### DOC-004 — Verify clinical note isolation and retain amendment history

**Status:** IN PROGRESS  
**Priority:** P0  
**Description:** Verify clinical note isolation and retain amendment history.  
**Current implementation:** Draft/finalize, patient projection excluding privateNotes, audit and version increments exist.  
**Evidence:** [src/server/services/consultation-note-service.ts](../../src/server/services/consultation-note-service.ts); [app/api/v1/me/doctor/appointments/[appointmentId]/note/route.ts](../../app/api/v1/me/doctor/appointments/[appointmentId]/note/route.ts); [app/(clinic)/consultations/page.tsx](../../app/(clinic)/consultations/page.tsx).  
**Verification:** No clinical-note/authorization tests.  
**Missing functionality / limits:** Finalized notes are overwritten; no prior clinical content versions or expected-version concurrency check.

**Acceptance criteria:**

- [ ] Draft/private notes never reach patients/unassigned staff.
- [ ] Concurrent edits detect stale version.
- [ ] Amendments preserve prior clinical content and author/time.

**Dependencies:** RBAC-001; DB-002; DB-003.  
**Risk:** Private-note disclosure risk and unrecoverable clinical amendments.  
**Recommended implementation:** Add immutable note revisions and optimistic version matching.

<a id="adm-001"></a>

### ADM-001 — Verify department/fee/dashboard operations and oversight scope

**Status:** IMPLEMENTED — UNVERIFIED  
**Priority:** P1  
**Description:** Verify department/fee/dashboard operations and oversight scope.  
**Current implementation:** Departments, fee scopes, dashboard counts and recent audits implemented.  
**Evidence:** [app/admin/page.tsx](../../app/admin/page.tsx); [app/api/v1/admin/departments/route.ts](../../app/api/v1/admin/departments/route.ts); [app/api/v1/admin/fees/route.ts](../../app/api/v1/admin/fees/route.ts); [src/server/services/fee-service.ts](../../src/server/services/fee-service.ts).  
**Verification:** No admin/fee tests.  
**Missing functionality / limits:** Fee intervals and concurrent edits untested; no dedicated reporting/appointment-oversight API.

**Acceptance criteria:**

- [ ] Test fee override/fallback/effective boundaries and immutable booking quote.
- [ ] Department deactivation respects active visits.
- [ ] Define/test required reporting scope.

**Dependencies:** RBAC-003; DB-001.  
**Risk:** Incorrect pricing or misleading operational visibility.  
**Recommended implementation:** Start with contract tests around fee resolution and admin writes; keep optional reports explicit.

<a id="adm-002"></a>

### ADM-002 — Make doctor offboarding and reactivation consistent

**Status:** IN PROGRESS  
**Priority:** P0  
**Description:** Make doctor offboarding and reactivation consistent.  
**Current implementation:** Offboarding cancels upcoming visits, disables local user, requests Auth ban and revokes trust.  
**Evidence:** [src/server/services/admin-doctor-service.ts](../../src/server/services/admin-doctor-service.ts); [app/api/v1/admin/doctors/[doctorId]/route.ts](../../app/api/v1/admin/doctors/[doctorId]/route.ts); [app/api/v1/admin/staff/[userId]/status/route.ts](../../app/api/v1/admin/staff/[userId]/status/route.ts).  
**Verification:** Static review only.  
**Missing functionality / limits:** Auth errors not checked consistently; signOut receives auth subject; past-start active visits excluded; reactivation leaves clinicalStatus offline; refund counts only.

**Acceptance criteria:**

- [ ] Handle all active visits regardless of start.
- [ ] Verify actual provider revocation.
- [ ] Reactivate into explicit bookable status.
- [ ] Persist refund work and patient messages.

**Dependencies:** AUTH-004; PAY-001; DOC-002.  
**Risk:** Disabled access/state mismatch, stranded visits and unpaid refunds.  
**Recommended implementation:** Unify account lifecycle with durable external-operation reconciliation.

<a id="apt-001"></a>

### APT-001 — Enforce canonical slot eligibility inside booking transaction

**Status:** IN PROGRESS  
**Priority:** P0  
**Description:** Enforce canonical slot eligibility inside booking transaction.  
**Current implementation:** Create checks future time, doctor membership/status, availability hours/grid, blocks, offered-slot eligibility, fee, and same-day booking under doctor lock.
**Evidence:** [src/server/services/booking-service.ts](../../src/server/services/booking-service.ts); [src/server/services/availability-service.ts](../../src/server/services/availability-service.ts); [app/api/v1/appointments/route.ts](../../app/api/v1/appointments/route.ts).  
**Verification:** Source changes are present; database-backed boundary and concurrency cases have not been executed.
**Missing functionality / limits:** Confirm integrity SQL is installed and verify schedule edges, time zones, concurrent requests, and waitlist offer exclusivity.

**Acceptance criteria:**

- [ ] Reject off-hours, off-grid, overrun, inactive clinician/department and another patient's reserved offer.
- [ ] Allowed slot succeeds under concurrent changes.

**Dependencies:** DB-001.  
**Risk:** Invalid clinical bookings and bypass of held offers.  
**Recommended implementation:** Retain the server-side eligibility checks under the shared doctor lock and verify them against the database constraints.

<a id="apt-002"></a>

### APT-002 - Keep clinical priority and duration under server authority

**Status:** IMPLEMENTED - UNVERIFIED
**Priority:** P0
**Description:** Keep clinical priority and duration under server authority.
**Current implementation:** Patient create input rejects duration and priority. Booking derives duration server-side; availability and booking call the same resolver. Booking checks the full interval against active clinician schedule rules. Authorized doctors and receptionists can assign ROUTINE, URGENT, or EMERGENCY through the audited priority route. Priority changes queue order only.
**Evidence:** [src/server/validation/appointment.ts](../../src/server/validation/appointment.ts); [src/server/services/booking-service.ts](../../src/server/services/booking-service.ts); [src/server/services/availability-service.ts](../../src/server/services/availability-service.ts); [priority route](../../app/api/v1/appointments/[appointmentId]/priority/route.ts); [focused tests](../../tests/unit/appointment-booking-rules.test.ts).
**Verification:** 12 focused unit tests and TypeScript typecheck pass. The schedule helper rejects a 02:00 slot outside a 09:00 to 17:00 rule; database-backed booking transaction and role-route tests remain.
**Missing functionality / limits:** Verify schedule changes and concurrent bookings against an isolated database; verify staff route authorization at runtime.

**Acceptance criteria:**

- [x] Patient JSON cannot set clinical priority or duration, or submit staff-only visit types.
- [x] Staff triage is permissioned and audited in source; runtime role tests remain.
- [x] Availability and booking share server-derived duration; full interval is checked against the active schedule.

**Dependencies:** APT-001.  
**Risk:** Queue/fairness abuse and clinically insufficient reservations.  
**Recommended follow-up:** Add isolated database and authorization-route tests before release.

<a id="apt-003"></a>

### APT-003 — Scope booking idempotency to actor and request content

**Status:** IN PROGRESS  
**Priority:** P0  
**Description:** Scope booking idempotency to actor and request content.  
**Current implementation:** Booking replay is scoped to the patient and an HMAC fingerprint of canonical booking fields and sorted document IDs. The fingerprint is recorded with the hold audit event; mismatched replay returns conflict. Same-payload retries may reuse documents attached to that appointment.
**Evidence:** [src/server/services/booking-service.ts](../../src/server/services/booking-service.ts); [app/api/v1/appointments/route.ts](../../app/api/v1/appointments/route.ts).  
**Verification:** Implementation is present in the current working tree; no replay regression cases have been executed.
**Missing functionality / limits:** Same-key concurrent outcomes and document-replay behavior still need regression coverage. `Idempotency-Key` is an application request key; it is not a cryptographic authorization token.

**Acceptance criteria:**

- [ ] Same patient/same payload, including document IDs, returns the same result.
- [ ] Different patient or payload returns conflict without disclosure or mutation.
- [ ] Parallel same-key requests converge and preserve one booking and one attachment set.

**Dependencies:** DB-001.  
**Risk:** Cross-patient replay disclosure when a key is known, and duplicate side effects.  
**Recommended follow-up:** Run the isolated settlement/expiry race cases and verify the scheduled cleanup from a live workflow run.

<a id="apt-004"></a>

### APT-004 - Make hold expiry and paid confirmation agree

**Status:** IMPLEMENTED - UNVERIFIED
**Priority:** P0  
**Description:** Make hold expiry and paid confirmation agree.  
**Current implementation:** Timed-out HELD/PENDING_PAYMENT rows are conditionally changed to EXPIRED with status history. Availability and booking both invoke the bounded expiry sweep; payment settlement checks the hold clock under the appointment lock and cannot resurrect an expired hold.
**Evidence:** [src/server/services/booking-service.ts](../../src/server/services/booking-service.ts); [src/server/services/payment-service.ts](../../src/server/services/payment-service.ts); [app/api/v1/jobs/expire-holds/route.ts](../../app/api/v1/jobs/expire-holds/route.ts); [prisma/sql/postgres_integrity.sql](../../prisma/sql/postgres_integrity.sql).  
**Verification:** Hold expiration and 409 conflict classification have focused unit coverage. Payment/expiry race behavior still requires isolated DB tests.
**Missing functionality / limits:** The late-payment path retains the financial settlement for reconciliation and leaves the appointment EXPIRED. Verify webhook/expiry interleavings and reconciliation delivery against an isolated database.

**Acceptance criteria:**

- [x] Expired holds are conditionally released and late settlement cannot restore the appointment.
- [x] A late payment is recorded as PAID and audited separately from the expired appointment.
- [ ] Verify webhook/expiry races against an isolated database with the integrity migration installed.

**Dependencies:** PAY-002; DB-001.  
**Risk:** Reservation beyond TTL, inconsistent payment/appointment state.  
**Recommended follow-up:** Run the isolated settlement/expiry race cases and verify the scheduled cleanup from a live workflow run.

<a id="sch-001"></a>

### SCH-001 — Verify duration heuristic against booking and calendar policy

**Status:** IMPLEMENTED — UNVERIFIED  
**Priority:** P1  
**Description:** Verify duration heuristic against booking and calendar policy.  
**Current implementation:** Bounded default/doctor override with age/acuity adjustments; heuristic-v1 prediction record.  
**Evidence:** [src/server/services/duration-estimator.ts](../../src/server/services/duration-estimator.ts); [src/server/services/availability-service.ts](../../src/server/services/availability-service.ts); [src/server/services/booking-service.ts](../../src/server/services/booking-service.ts).  
**Verification:** Two estimator/priority assertions pass; cross-workflow tests absent.  
**Missing functionality / limits:** Calendar assumes routine/no age while booking can adjust; defaultDurationMinutes feature unused; confidence fixed; actualMinutes not populated.

**Acceptance criteria:**

- [ ] Displayed accepted duration and booked end agree for older/urgent visits.
- [ ] Document constants as heuristic.
- [ ] Capture actual duration if evaluation is required.

**Dependencies:** APT-002.  
**Risk:** Misleading slot length and unsupported predictive claims.  
**Recommended implementation:** Resolve authoritative duration once with shared feature inputs.

<a id="sch-002"></a>

### SCH-002 — Define and implement no-show and delay/ETA updates

**Status:** NOT STARTED  
**Priority:** P2  
**Description:** Define and implement no-show and delay/ETA updates.  
**Current implementation:** Attendance confirmation and priority scores exist; ETA initialized/copied.  
**Evidence:** [prisma/schema.prisma](../../prisma/schema.prisma); [src/server/services/reception-service.ts](../../src/server/services/reception-service.ts); [src/lib/queue.ts](../../src/lib/queue.ts).  
**Verification:** Search found enum/display fields but no no-show writer or ETA recomputation worker.  
**Missing functionality / limits:** No automatic NO_SHOW path, refreshed wait-aging or actual-duration delay propagation.

**Acceptance criteria:**

- [ ] Approve no-show threshold/override.
- [ ] Deterministic job updates once.
- [ ] Recompute queue ETA in clinic timezone.
- [ ] Notify changes without duplicates.

**Dependencies:** DB-003; NOTIF-002.  
**Risk:** Unused capacity and stale queue expectations.  
**Recommended implementation:** Implement explicit policy-driven job from attendance/consultation events.

<a id="sch-003"></a>

### SCH-003 — Make transfers/reschedules atomic, scoped and consent-preserving

**Status:** IN PROGRESS  
**Priority:** P0  
**Description:** Make transfers/reschedules atomic, scoped and consent-preserving.  
**Current implementation:** System/manual offers; patient accept/reject/refund/reschedule exist.  
**Evidence:** [src/server/services/doctor-status-service.ts](../../src/server/services/doctor-status-service.ts); [app/api/v1/appointments/[appointmentId]/transfer/route.ts](../../app/api/v1/appointments/[appointmentId]/transfer/route.ts).  
**Verification:** Source-confirmed missing expiry/path binding and separate writes.  
**Missing functionality / limits:** No expiresAt check or offer-to-path binding; acceptance can change time; cancel-before-create; queueDate/fees not synchronized.

**Acceptance criteria:**

- [ ] Expired or wrong-appointment offers denied.
- [ ] Patient confirms exact replacement.
- [ ] Failed swap preserves original.
- [ ] Queue/fee/payment/history remain consistent.

**Dependencies:** APT-001; PAY-001; DB-003.  
**Risk:** Lost appointments, stale queues and inconsistent money.  
**Recommended implementation:** Lock source/target doctors in stable order; transactional swap with explicit price policy and durable events.

<a id="sch-004"></a>

### SCH-004 — Evaluate learned prediction only after reliable clinical data exists

**Status:** NOT STARTED  
**Priority:** P3  
**Description:** Evaluate learned prediction only after reliable clinical data exists.  
**Current implementation:** Heuristic prediction rows provide a potential baseline.  
**Evidence:** [src/server/services/duration-estimator.ts](../../src/server/services/duration-estimator.ts); [prisma/schema.prisma](../../prisma/schema.prisma).  
**Verification:** No model artifact/load/inference service found.  
**Missing functionality / limits:** No dataset pipeline, actual-duration labels, model or evaluation.

**Acceptance criteria:**

- [ ] Approve data/privacy protocol.
- [ ] Collect validated labels.
- [ ] Compare model to heuristic on held-out data with error/fairness metrics.
- [ ] Retain deterministic fallback.

**Dependencies:** SCH-001; DOC-004; SEC-003.  
**Risk:** Unsupported academic/clinical predictive claims.  
**Recommended implementation:** Keep heuristic baseline until a model demonstrates measurable benefit.

<a id="wait-001"></a>

### WAIT-001 — Serialize promotion and acceptance with booking reservations

**Status:** IN PROGRESS  
**Priority:** P0  
**Description:** Serialize promotion and acceptance with booking reservations.  
**Current implementation:** Offers affect displayed availability; earlier move has doctor lock; expiry advances queue.  
**Evidence:** [src/server/services/waitlist-service.ts](../../src/server/services/waitlist-service.ts); [src/server/services/availability-service.ts](../../src/server/services/availability-service.ts); [src/server/services/booking-service.ts](../../src/server/services/booking-service.ts).  
**Verification:** Static review; no waitlist tests.  
**Missing functionality / limits:** notifyNext unclaimed; generic booking ignores offers; normal acceptance and entry update separate; earlier offer status not reread under lock.

**Acceptance criteria:**

- [ ] Parallel promotions offer capacity once.
- [ ] Direct booking cannot steal offer.
- [ ] Duplicate accept produces one result.
- [ ] Concurrent expiry/decline/accept is deterministic.

**Dependencies:** APT-001; APT-003; DB-003.  
**Risk:** Competing offers, duplicate/lost acceptance and unfair allocation.  
**Recommended implementation:** Use one doctor/offer locking policy and atomic claim/acceptance.

<a id="wait-002"></a>

### WAIT-002 — Define eligibility, aging and clinic-date consistency

**Status:** IN PROGRESS  
**Priority:** P1  
**Description:** Define eligibility, aging and clinic-date consistency.  
**Current implementation:** Priority/visit-type rank then createdAt FIFO; earlier requests retain current appointment.  
**Evidence:** [src/server/services/waitlist-service.ts](../../src/server/services/waitlist-service.ts); [app/api/v1/appointments/[appointmentId]/cancel/route.ts](../../app/api/v1/appointments/[appointmentId]/cancel/route.ts); [src/server/services/booking-service.ts](../../src/server/services/booking-service.ts).  
**Verification:** Source review only.  
**Missing functionality / limits:** No exhaustion requirement or aging; HELD may join earlier but only CONFIRMED is offered; standard expiry is terminal despite copy; mixed UTC/local dates.

**Acceptance criteria:**

- [ ] Specify fairness/starvation and priority authority.
- [ ] Reject ineligible requests.
- [ ] Expiry messages match state.
- [ ] Boundary-time cancellations promote correct clinic day.

**Dependencies:** WAIT-001; APT-002.  
**Risk:** Starvation, misleading status and missed promotions.  
**Recommended implementation:** Use doctor-local date helpers and one explicit waitlist state machine.

<a id="db-001"></a>

### DB-001 - Verify clean migrations and supplemental integrity installation

**Status:** IMPLEMENTED — UNVERIFIED  
**Priority:** P0  
**Description:** Verify clean migrations and supplemental integrity installation.  
**Current implementation:** 17 Prisma migrations, supplemental integrity SQL, and three Supabase SQL files. The newest migration installs the active doctor-overlap exclusion constraint during normal Prisma deployment; it is pending deployment.
**Evidence:** [prisma/migrations](../../prisma/migrations); [prisma/sql/postgres_integrity.sql](../../prisma/sql/postgres_integrity.sql); [prisma/apply-integrity.ts](../../prisma/apply-integrity.ts); [prisma/apply-supabase.ts](../../prisma/apply-supabase.ts).  
**Verification:** Prisma schema validation passes. The focused overlap classifier and service tests pass; migration replay, constraint catalog check, and PostgreSQL concurrency remain pending.
**Missing functionality / limits:** Index cleanup appears to remove a Prisma-declared index; retained legacy unique index; required transfer department has no backfill; live schema unknown.

**Acceptance criteria:**

- [ ] Replay on empty disposable PostgreSQL and Supabase.
- [ ] Verify constraints/indexes/trigger catalog.
- [ ] Test upgrades with populated transfers.
- [ ] Document reviewed drift.

**Dependencies:** None.  
**Risk:** Deployment failure or missing overlap/integrity guards.  
**Recommended implementation:** Add reproducible disposable migration/invariant verification; repair via additive migration.

<a id="db-002"></a>

### DB-002 — Close RLS/grant gaps and test direct-data access

**Status:** IN PROGRESS  
**Priority:** P0  
**Description:** Close RLS/grant gaps and test direct-data access.  
**Current implementation:** A Supabase migration enables RLS and installs a restrictive deny policy on every current `public` table, and revokes browser-role table, sequence, and function grants.
**Evidence:** [server-only access migration](../../supabase/migrations/20261214000000_server_only_public_data_access.sql); [prisma/schema.prisma](../../prisma/schema.prisma).
**Verification:** Applied in staging after all 16 Prisma migrations and applied in production on 2026-12-14. Post-commit checks verified RLS and restrictive deny policies on 28/28 public tables and zero browser-role table/sequence grants in both. An anonymous production request for patient rows returned HTTP 401. Supabase Advisor and authenticated-role direct-data tests remain unverified.
**Missing functionality / limits:** Run the Supabase Advisor review and authenticated-role denial checks. Production Prisma connects as `postgres` with `BYPASSRLS`; RLS does not scope server queries. A future non-owner runtime role requires trusted per-request identity context and separate review.

**Acceptance criteria:**

- [x] Enumerate public tables and browser-role table/sequence grants in staging and production.
- [ ] Authenticated-role direct-data checks deny access for relevant account states.
- [ ] Supabase Advisor review completed.
- [ ] Prisma runtime role/BYPASSRLS limitation documented and addressed in future architecture.

**Dependencies:** DB-001.  
**Risk:** Potential direct API patient-data or privilege exposure, conditional on deployment grants.  
**Recommended implementation:** Keep browser table access denied by default; complete authenticated-role checks and review least-privilege runtime database credentials.

<a id="db-003"></a>

### DB-003 — Centralize guarded state changes and concurrency recovery

**Status:** NEEDS REFACTOR  
**Priority:** P0  
**Description:** Centralize guarded state changes and concurrency recovery.  
**Current implementation:** Some writes have transactions/history/version increments; doctor creation is serializable.  
**Evidence:** [src/server/services/booking-service.ts](../../src/server/services/booking-service.ts); [src/server/services/reception-service.ts](../../src/server/services/reception-service.ts); [src/server/services/doctor-status-service.ts](../../src/server/services/doctor-status-service.ts); [app/api/v1/appointments/[appointmentId]/check-in/route.ts](../../app/api/v1/appointments/[appointmentId]/check-in/route.ts).  
**Verification:** No executed transaction/race checks.  
**Missing functionality / limits:** No universal compare-and-set/version guard; check-in/consult/history/queue separate; serialization failures not retried; no patient-overlap invariant.

**Acceptance criteria:**

- [ ] History/queue/state commit together.
- [ ] Stale edits conflict.
- [ ] Retry safe serializable failures with bound.
- [ ] Define patient overlap/same-day policies and test every writer.

**Dependencies:** DB-001.  
**Risk:** Partial clinical state, dropped bookings and unhandled concurrency errors.  
**Recommended implementation:** Shared transition service and stable lock order; enforce database invariants where appropriate.

<a id="pay-001"></a>

### PAY-001 — Process refunds through provider-confirmed accounting

**Status:** IN PROGRESS  
**Priority:** P0  
**Description:** Process refunds through provider-confirmed accounting.  
**Current implementation:** Policy computes full/half/none; cancellation sets refund labels; transfer refund changes payment status.  
**Evidence:** [src/server/services/booking-service.ts](../../src/server/services/booking-service.ts); [src/server/services/doctor-status-service.ts](../../src/server/services/doctor-status-service.ts); [src/server/services/admin-doctor-service.ts](../../src/server/services/admin-doctor-service.ts); [src/lib/refund-policy.ts](../../src/lib/refund-policy.ts).  
**Verification:** No refund provider implementation/tests.  
**Missing functionality / limits:** No Stripe/eSewa refund request or reconciliation; local status claims money returned; offboarding reports count only.

**Acceptance criteria:**

- [ ] Represent requested/processing/failed/settled distinctly.
- [ ] One provider refund per request.
- [ ] Partial/full amounts reconcile.
- [ ] Clinical cancellation survives provider outage with durable refund work.

**Dependencies:** PAY-002.  
**Risk:** Incorrect patient balances and financial loss.  
**Recommended implementation:** Persist refund intent/outbox then mark settled only after verified provider result.

<a id="pay-002"></a>

### PAY-002 — Make checkout and settlement concurrency-safe and recoverable

**Status:** IN PROGRESS  
**Priority:** P0  
**Description:** Make checkout and settlement concurrency-safe and recoverable.  
**Current implementation:** Server-priced Stripe checkout, UUID replay, signed events, amount/currency/reference checks.  
**Evidence:** [src/server/services/payment-service.ts](../../src/server/services/payment-service.ts); [src/server/services/booking-service.ts](../../src/server/services/booking-service.ts); [tests/unit/payment-service.test.ts](../../tests/unit/payment-service.test.ts).  
**Verification:** Six mocked Stripe tests pass; provider/DB races untested.  
**Missing functionality / limits:** No atomic settlement claim/event ledger; placeholder CREATE_FAILED/CREATING attempts lack recovery; multiple keys can create payable sessions.

**Acceptance criteria:**

- [ ] Parallel callback/sync confirms once with one history/notification.
- [ ] Same-key retry recovers provider timeout.
- [ ] Multiple attempts cannot overcharge.
- [ ] Late settlement enters reconciliation.

**Dependencies:** DB-001; DB-003.  
**Risk:** Duplicate side effects, stuck checkout and overpayment.  
**Recommended implementation:** Lock payment/appointment or conditional update; persist provider events/operation recovery; cancel superseded sessions.

<a id="pay-003"></a>

### PAY-003 — Harden and validate eSewa callback/test-to-live configuration

**Status:** IN PROGRESS  
**Priority:** P0  
**Description:** Harden and validate eSewa callback/test-to-live configuration.  
**Current implementation:** HMAC + status API validation implemented; test checkout hard-coded.  
**Evidence:** [src/server/services/payment-service.ts](../../src/server/services/payment-service.ts); [app/api/v1/payments/webhooks/esewa/route.ts](../../app/api/v1/payments/webhooks/esewa/route.ts).  
**Verification:** No eSewa tests/runtime.  
**Missing functionality / limits:** Unauthenticated invalid signature changes matching payment to FAILED; provider type not checked; paid fast path precedes authenticity; idempotency header ignored.

**Acceptance criteria:**

- [ ] Invalid callback never mutates payment.
- [ ] Enforce ESEWA/provider binding and signed-field contract.
- [ ] Duplicates return actual appointment state.
- [ ] Validate test/live endpoints and provider recovery.

**Dependencies:** PAY-002; SEC-004.  
**Risk:** Callback poisoning, inconsistent success response, unusable live checkout.  
**Recommended implementation:** Authenticate before lookup mutation; share idempotency/reconciliation; explicit environment endpoints.

<a id="pay-004"></a>

### PAY-004 — Separate cash reservation, collection and ledger settlement

**Status:** IN PROGRESS  
**Priority:** P1  
**Description:** Separate cash reservation, collection and ledger settlement.  
**Current implementation:** Cash hold and staff collection endpoints exist; walk-in immediately confirms as paid.  
**Evidence:** [src/server/services/reception-service.ts](../../src/server/services/reception-service.ts); [src/server/services/payment-service.ts](../../src/server/services/payment-service.ts); [app/api/v1/reception/cash/route.ts](../../app/api/v1/reception/cash/route.ts).  
**Verification:** No cash tests.  
**Missing functionality / limits:** Cash collection is implicit in walk-in; CASH checkout ignores request idempotency; pending cash holds retain short TTL.

**Acceptance criteria:**

- [ ] Record collection actor/time/receipt.
- [ ] Retry collection once.
- [ ] Walk-in cannot mark uncollected cash paid.
- [ ] Approved desk-payment expiry policy tested.

**Dependencies:** APT-004; PAY-002.  
**Risk:** False cash receipts, duplicate rows and premature expiry.  
**Recommended implementation:** Use explicit cash collection event and shared payment idempotency.

<a id="notif-001"></a>

### NOTIF-001 — Implement external appointment delivery or label channels unavailable

**Status:** NOT STARTED  
**Priority:** P1  
**Description:** Implement external appointment delivery or label channels unavailable.  
**Current implementation:** In-app events exist; Supabase itself sends identity emails.  
**Evidence:** [src/server/services/outbox-service.ts](../../src/server/services/outbox-service.ts); [src/server/services/admin-doctor-service.ts](../../src/server/services/admin-doctor-service.ts); [prisma/schema.prisma](../../prisma/schema.prisma).  
**Verification:** No appointment email/SMS adapter found.  
**Missing functionality / limits:** EMAIL/SMS/etc enum values and SENT statuses do not deliver appointment messages.

**Acceptance criteria:**

- [ ] Choose supported channels.
- [ ] Provider acknowledgment required for SENT.
- [ ] Test confirmation/reminder/cancel/reschedule/unavailability messages.
- [ ] Keep PHI out of transport.

**Dependencies:** NOTIF-002; SEC-003.  
**Risk:** False delivery confidence and missed appointments.  
**Recommended implementation:** Start with in-app semantics plus one approved email adapter; leave unsupported channels disabled.

<a id="notif-002"></a>

### NOTIF-002 — Implement reliable outbox claiming, retry and deduplication

**Status:** IN PROGRESS  
**Priority:** P1  
**Description:** Implement reliable outbox claiming, retry and deduplication.  
**Current implementation:** Pending rows selected then marked SENT; attempt/lock/error/dead-letter fields exist.  
**Evidence:** [src/server/services/outbox-service.ts](../../src/server/services/outbox-service.ts); [app/api/v1/jobs/process-outbox/route.ts](../../app/api/v1/jobs/process-outbox/route.ts); [app/api/v1/jobs/send-reminders/route.ts](../../app/api/v1/jobs/send-reminders/route.ts).  
**Verification:** No worker/reminder tests.  
**Missing functionality / limits:** No claim before work, retry/backoff/dead-letter execution or DB dedup; reminders scan prior JSON payloads; cancellation/reschedule not consistently enqueued.

**Acceptance criteria:**

- [ ] Parallel workers claim once.
- [ ] Crash recovers.
- [ ] Bounded retries/dead-letter/replay tested.
- [ ] Unique event key prevents duplicate reminders.
- [ ] All lifecycle paths enqueue transactionally.

**Dependencies:** DB-003.  
**Risk:** Lost/duplicate notifications and silent failures.  
**Recommended implementation:** Claim rows with locks/lease and durable event keys; implement delivery result state machine.

<a id="sec-001"></a>

### SEC-001 — Add abuse controls and verify cookie API CSRF policy

**Status:** NOT STARTED  
**Priority:** P0  
**Description:** Add abuse controls and verify cookie API CSRF policy.  
**Current implementation:** Cron secret guard exists; production headers include HSTS/frame deny/nosniff.  
**Evidence:** [src/server/auth/cron.ts](../../src/server/auth/cron.ts); [src/lib/supabase/middleware.ts](../../src/lib/supabase/middleware.ts); [app/api/v1/bootstrap/route.ts](../../app/api/v1/bootstrap/route.ts); [app/api/v1/recommendations/route.ts](../../app/api/v1/recommendations/route.ts).  
**Verification:** No app limiter/origin/token defense found; runtime/provider settings unverified.  
**Missing functionality / limits:** No app throttling for booking/invite/bootstrap/upload/public queries; no explicit mutation Origin/CSRF validation; cookie/deployment protections not tested.

**Acceptance criteria:**

- [ ] Bound sensitive/public endpoint rates and upload bodies.
- [ ] Approve same-site/origin/token policy.
- [ ] Cross-origin mutation tests reject.
- [ ] Provider limits documented.

**Dependencies:** RBAC-001; SEC-004.  
**Risk:** Resource exhaustion, abuse and possible cross-site actions.  
**Recommended implementation:** Use shared limiter and mutation origin policy compatible with provider callbacks.

<a id="sec-002"></a>

### SEC-002 — Redact logs and audit sensitive access/lifecycle events

**Status:** IN PROGRESS  
**Priority:** P0  
**Description:** Redact logs and audit sensitive access/lifecycle events.  
**Current implementation:** Generic HTTP 500; selected structured AuditLog rows; clinician document access logged.  
**Evidence:** [src/server/http.ts](../../src/server/http.ts); [prisma/seed.ts](../../prisma/seed.ts); [src/server/services/medical-document-service.ts](../../src/server/services/medical-document-service.ts); [prisma/schema.prisma](../../prisma/schema.prisma).  
**Verification:** Static review only.  
**Missing functionality / limits:** Raw exceptions logged; seed prints password; auth/invite/read/role audit incomplete; AuditLog not immutable; request correlation absent.

**Acceptance criteria:**

- [ ] Redaction tests cover provider/DB error payloads.
- [ ] No passwords in output.
- [ ] Required reads/mutations audited.
- [ ] Restrict audit updates/deletes.
- [ ] Correlation follows request/job.

**Dependencies:** SEC-003.  
**Risk:** Sensitive logging and inability to reconstruct incidents.  
**Recommended implementation:** Use structured allowlisted events and DB-enforced audit permissions.

<a id="sec-003"></a>

### SEC-003 — Approve retention, privacy claims and clinical data handling

**Status:** NOT STARTED  
**Priority:** P0  
**Description:** Approve retention, privacy claims and clinical data handling.  
**Current implementation:** Privacy/terms screens and sensitive clinical/profile storage exist.  
**Evidence:** [app/privacy/page.tsx](../../app/privacy/page.tsx); [app/terms/page.tsx](../../app/terms/page.tsx); [prisma/schema.prisma](../../prisma/schema.prisma); [src/server/services/medical-document-service.ts](../../src/server/services/medical-document-service.ts).  
**Verification:** No legal/retention/encryption deployment assessment.  
**Missing functionality / limits:** No verified retention/deletion, backup encryption/access evidence, patient export process or jurisdictional assessment; UI encryption/retention statements unverified.

**Acceptance criteria:**

- [ ] Approve data inventory, access/retention/deletion/export and processor agreements.
- [ ] Validate actual transit/at-rest settings.
- [ ] Update statements to verified controls.

**Dependencies:** DB-002; DOC-004.  
**Risk:** Unsupported promises and unmanaged sensitive records.  
**Recommended implementation:** Obtain clinical/privacy ownership and implement approved policy with evidence.

<a id="sec-004"></a>

### SEC-004 — Normalize request validation, bounds and errors

**Status:** IN PROGRESS  
**Priority:** P1  
**Description:** Normalize request validation, bounds and errors.  
**Current implementation:** Zod on many JSON writes; some UUID/day/range validation.  
**Evidence:** [app/api/v1/recommendations/route.ts](../../app/api/v1/recommendations/route.ts); [app/api/v1/doctors/[doctorId]/availability/route.ts](../../app/api/v1/doctors/[doctorId]/availability/route.ts); [app/api/v1/admin/staff/[userId]/status/route.ts](../../app/api/v1/admin/staff/[userId]/status/route.ts); [src/server/http.ts](../../src/server/http.ts).  
**Verification:** Schema helper tests pass; route parsing tests absent.  
**Missing functionality / limits:** visitType casts, regex-only dates, raw status type assertions, fractional limits, malformed JSON yield inconsistent/500 errors.

**Acceptance criteria:**

- [ ] Invalid enums/UUIDs/calendar dates/JSON/numeric limits return stable 400.
- [ ] Valid inputs bounded.
- [ ] No raw provider detail exposure.

**Dependencies:** None.  
**Risk:** Avoidable 500s, unbounded work and confusing client recovery.  
**Recommended implementation:** Centralize path/query/body schemas and safe parse/error mapping.

<a id="test-001"></a>

### TEST-001 — Run existing safe local quality checks

**Status:** COMPLETED  
**Priority:** P2  
**Description:** Run existing safe local quality checks.  
**Current implementation:** Executed existing non-database unit/check commands.  
**Evidence:** [package.json](../../package.json); [vitest.config.ts](../../vitest.config.ts); [tests/unit](../../tests/unit); [docs/testing/TEST_COVERAGE.md](../../docs/testing/TEST_COVERAGE.md).  
**Verification:** 2026-10-17 lint/typecheck/schema valid; 10 files, 58 unit tests passed.  
**Missing functionality / limits:** This task certifies only this bounded check run, not a product workflow.

**Acceptance criteria:**

- [x] Record exact commands, exit status, test totals and limits.

**Dependencies:** None.  
**Risk:** Unit scope does not prove integration or security.  
**Recommended implementation:** Repeat these checks when relevant code changes.

<a id="test-002"></a>

### TEST-002 - Create isolated migration/invariant/concurrency verification

**Status:** IN PROGRESS  
**Priority:** P0  
**Description:** Create isolated migration/invariant/concurrency verification.  
**Current implementation:** The seven-case DB suite tracks generated request IDs and removes only rows it creates. CI uses an ephemeral PostgreSQL service, runs migrations and integrity SQL, seeds isolated fixtures, then executes the suite and all unit tests.
**Evidence:** [tests/integration/booking-service.test.ts](../../tests/integration/booking-service.test.ts); [.github/workflows/ci-cd.yml](../../.github/workflows/ci-cd.yml); [prisma/seed.ts](../../prisma/seed.ts).  
**Verification:** PR #2 CI passed all seven PostgreSQL booking integration cases and all 116 unit tests on 2026-12-14. The CI target is the disposable PostgreSQL service; test cleanup is request-ID-scoped.
**Missing functionality / limits:** Payment/expiry, waitlist lifecycle, RLS role matrix, and other settlement/status races still need dedicated database-backed cases; CI does not apply the Supabase RLS migration.

**Acceptance criteria:**

- [ ] Use disposable test DB/fixtures and safe target guard.
- [ ] Independent repeatable cases for overlap/same-key/expiry/settlement/waitlist/status races.
- [x] CI executes the booking concurrency and exclusion-constraint cases against disposable PostgreSQL.

**Dependencies:** DB-001; APT-001; PAY-002; WAIT-001.  
**Risk:** Critical invariants remain unverified.  
**Recommended implementation:** Create fixtures without Supabase accounts; run clean migration/integrity then tests in disposable CI service.

<a id="test-003"></a>

### TEST-003 — Add route authorization and browser workflow regression

**Status:** NOT STARTED  
**Priority:** P0  
**Description:** Add route authorization and browser workflow regression.  
**Current implementation:** Six-check HTTP smoke script exists; no browser/role matrix suite.  
**Evidence:** [tests](../../tests); [scripts/api-smoke.ts](../../scripts/api-smoke.ts); [app/api/v1](../../app/api/v1).  
**Verification:** No route authorization/E2E/component framework found.  
**Missing functionality / limits:** No cross-patient, wrong-doctor, MFA/inactive, document/notes or payment browser assertions.

**Acceptance criteria:**

- [ ] Role/resource/aal matrix passes.
- [ ] Test full patient/staff journeys and invalid callbacks.
- [ ] No real patient/provider charges.

**Dependencies:** RBAC-001; RBAC-002; AUTH-001; TEST-002.  
**Risk:** UI/API integration and patient isolation defects escape.  
**Recommended implementation:** Start route tests around high-risk guards; add isolated browser harness when approved.

<a id="test-004"></a>

### TEST-004 — Validate accessibility and responsive role workflows

**Status:** IMPLEMENTED — UNVERIFIED  
**Priority:** P2  
**Description:** Validate accessibility and responsive role workflows.  
**Current implementation:** Native dialog, labels, aria and portal navigation exist.  
**Evidence:** [src/components/modal.tsx](../../src/components/modal.tsx); [src/components/auth/fields.tsx](../../src/components/auth/fields.tsx); [src/components/portal-shell.tsx](../../src/components/portal-shell.tsx); [app/reset-password/page.tsx](../../app/reset-password/page.tsx).  
**Verification:** No automated/manual browser accessibility checks.  
**Missing functionality / limits:** No focus/keyboard/screen-reader/contrast/mobile verification; reset inputs rely on placeholders.

**Acceptance criteria:**

- [ ] Keyboard complete booking/payment/invite/consult flow.
- [ ] Label every field.
- [ ] Verify dialogs/focus/error announcements and mobile layouts.

**Dependencies:** AUTH-001; PAT-002; DOC-001.  
**Risk:** Patients/staff may be unable to complete core tasks.  
**Recommended implementation:** Run targeted manual review and approved accessibility automation.

<a id="perf-001"></a>

### PERF-001 — Bound queries, batches and pool usage

**Status:** NEEDS REFACTOR  
**Priority:** P2  
**Description:** Bound queries, batches and pool usage.  
**Current implementation:** Patient appointment list paginated; calendars run per-day queries; outbox batch 50.  
**Evidence:** [src/server/services/availability-service.ts](../../src/server/services/availability-service.ts); [src/server/services/recommendation-service.ts](../../src/server/services/recommendation-service.ts); [src/server/services/outbox-service.ts](../../src/server/services/outbox-service.ts); [app/api/v1/me/doctor/schedule-blocks/route.ts](../../app/api/v1/me/doctor/schedule-blocks/route.ts); [src/server/db.ts](../../src/server/db.ts).  
**Verification:** No benchmarks/load tests.  
**Missing functionality / limits:** Calendar up to 60 parallel day reads; recommendation loops doctors; per-block counts; unbounded job candidate scans; no explicit pool budget.

**Acceptance criteria:**

- [ ] Measure representative latency/query count/pool saturation.
- [ ] Batch range reads.
- [ ] Cap candidates/jobs.
- [ ] Document per-instance pool and pagination.

**Dependencies:** SEC-004; DB-001.  
**Risk:** Connection exhaustion, slow calendars and job timeouts.  
**Recommended implementation:** Optimize measured query fan-out before caching sensitive results.

<a id="devops-001"></a>

### DEVOPS-001 - Align branch policy and schedule execution with actual release

**Status:** IN PROGRESS  
**Priority:** P1  
**Description:** Align branch policy and schedule execution with actual release.  
**Current implementation:** CI runs on PR, dispatch and main push; GHCR publish only main. The scheduled workflow runs off-peak every five minutes, retries transient HTTP failures, and calls all four authenticated maintenance endpoints.
**Evidence:** [.github/workflows/ci-cd.yml](../../.github/workflows/ci-cd.yml); [.github/workflows/scheduled-jobs.yml](../../.github/workflows/scheduled-jobs.yml); [vercel.json](../../vercel.json).  
**Verification:** Workflow configuration is present; verify default-branch placement, APP_URL/CRON_SECRET repository secrets, and successful production runs after deployment.
**Missing functionality / limits:** GitHub schedule events may be delayed or dropped and only run from the default branch. The workflow file cannot prove that production secrets, permissions, monitoring, or uptime are configured.

**Acceptance criteria:**

- [ ] Choose documented release branch.
- [ ] Prove checks/image publish/default-branch schedule.
- [ ] Monitor missed/failed jobs.
- [ ] Confirm runtime cadence meets TTL.

**Dependencies:** DB-001; NOTIF-002.  
**Risk:** Changes may not publish and cleanup/reminders may not run.  
**Recommended follow-up:** Confirm the workflow is enabled on the release default branch, configure both repository secrets, and monitor failed or missed runs. Use a provider with a stronger schedule guarantee if the five-minute best-effort cadence is insufficient.

<a id="devops-002"></a>

### DEVOPS-002 — Validate environment/setup and production build safely

**Status:** IN PROGRESS  
**Priority:** P1  
**Description:** Validate environment/setup and production build safely.  
**Current implementation:** Template names exist but assignments commented; standalone Docker build; Google fonts fetched by layout.  
**Evidence:** [.env.example](../../.env.example); [prisma.config.ts](../../prisma.config.ts); [src/server/env.ts](../../src/server/env.ts); [Dockerfile](../../Dockerfile); [app/layout.tsx](../../app/layout.tsx); [package.json](../../package.json).  
**Verification:** Lint/type/schema/unit passed; npm ci/build/image NOT EXECUTED.  
**Missing functionality / limits:** No audited clean install/build/container execution; env schema optional/partial and not universally used; tooling .env differs Next .env.local.

**Acceptance criteria:**

- [ ] Document/verify local and Supabase setup on isolated target.
- [ ] Production build/image and health probes pass without live secrets.
- [ ] Validate feature-specific required config.

**Dependencies:** DB-001.  
**Risk:** Broken setup or environment-specific deployment failure.  
**Recommended implementation:** Use one documented runtime/migration env contract and explicit build-time public variables.

<a id="devops-003"></a>

### DEVOPS-003 — Prove backup, recovery, monitoring and release rollback

**Status:** BLOCKED  
**Priority:** P0  
**Description:** Prove backup, recovery, monitoring and release rollback.  
**Current implementation:** Runbook, process/DB health probes and non-root image recipe exist.  
**Evidence:** [docs/PRODUCTION_RUNBOOK.md](../../docs/PRODUCTION_RUNBOOK.md); [Dockerfile](../../Dockerfile); [next.config.ts](../../next.config.ts); [app/api/v1/health/route.ts](../../app/api/v1/health/route.ts).  
**Verification:** No hosting/database operational access or restore evidence.  
**Missing functionality / limits:** Deployment owner/environment, backup/PITR/alerts/recovery objectives and sign-offs unavailable.

**Acceptance criteria:**

- [ ] Provide isolated staging/ops ownership.
- [ ] Rehearse restore and rollback.
- [ ] Prove encrypted restricted backups, monitoring, secrets rotation and patient-safe incident procedure.

**Dependencies:** DEVOPS-001; DEVOPS-002; SEC-003.  
**Risk:** Unrecoverable clinical/financial data loss.  
**Recommended implementation:** Use retained runbook as checklist, attach environment-specific rehearsal evidence.

<a id="docs-001"></a>

### DOCS-001 — Publish evidence-based repository audit and cross-reference checks

**Status:** COMPLETED  
**Priority:** P2  
**Description:** Publish evidence-based repository audit and cross-reference checks.  
**Current implementation:** Current audit and retained-history index created.  
**Evidence:** [README.md](../../README.md); [docs/README.md](../../docs/README.md); [docs/engineering/TASK_TRACKER.md](../../docs/engineering/TASK_TRACKER.md).  
**Verification:** Documentation link/source/catalog/task consistency checks recorded in TEST_COVERAGE.md.  
**Missing functionality / limits:** Completion applies only to documentation deliverables; no source behavior changed.

**Acceptance criteria:**

- [x] All required nonempty documents exist.
- [x] Local links resolve.
- [x] Route/model inventories match.
- [x] Task references valid.
- [x] Diff stays Markdown-only.

**Dependencies:** TEST-001.  
**Risk:** Stale documentation can misrepresent release status.  
**Recommended implementation:** Maintain this tracker with future changes.

<a id="docs-002"></a>

### DOCS-002 — Resolve owner licensing and product scope decisions

**Status:** BLOCKED  
**Priority:** P3  
**Description:** Resolve owner licensing and product scope decisions.  
**Current implementation:** Private academic project context and intended roadmap exist.  
**Evidence:** [package.json](../../package.json); [tracked file inventory](../../docs/architecture/PROJECT_STRUCTURE.md); [docs/requirements/authentication-and-authorization.md](../../docs/requirements/authentication-and-authorization.md).  
**Verification:** No license file or owner decision provided.  
**Missing functionality / limits:** License choice and production boundaries for insurance/telehealth/ML/analytics unresolved.

**Acceptance criteria:**

- [ ] Owner records license/redistribution policy and accepted scope.
- [ ] Optional features explicitly accepted/deferred.

**Dependencies:** None.  
**Risk:** Ambiguous scope and redistribution rights.  
**Recommended implementation:** Document decisions before implementing optional integrations.
