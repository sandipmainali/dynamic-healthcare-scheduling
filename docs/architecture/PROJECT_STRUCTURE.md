# Repository inventory

Historical inventory baseline: 2026-10-17, v1 / 6e518ac. The counts below describe that source snapshot, not the current checkout. The current repository has 17 Prisma migration directories and 26 unit-test files; the latest recorded result is 80 tests across 15 files from 1 November 2026, before later test additions. See [current project report](../PROJECT_STATUS_REPORT.md) and [test evidence](../testing/TEST_COVERAGE.md). The baseline enumerated 275 tracked filenames; ignored dependencies/generated builds/caches/binaries/private environment values were excluded. Tracked supabase/.temp filenames were noticed; linked-project/connection cache contents were not read/copied.

67 v1 route files, 93 explicitly exported methods including GET aliases, plus auth/callback; 33 pages; 43 component TSX files; 27 models/20 enums; 13 Prisma/three Supabase SQL migrations; ten unit test files/one four-case DB suite.

## Module inventory

| Module | Directory | Purpose | Evidence | Assessment |
| --- | --- | --- | --- | --- |
| Authentication | src/server/auth; src/lib/supabase; auth pages | Identity/MFA/roles | [source](../../src/server/auth/require-user.ts) | Inconsistent guards; runtime unverified |
| Patient | app/(clinic); app/profile | Booking/records | [source](../../app/(clinic)/dashboard/page.tsx) | Correctness gaps |
| Doctor | app/doctor | Schedules/queues/notes | [source](../../app/doctor/page.tsx) | Scope/state gaps |
| Administration | app/admin | Doctor/staff/department/fees | [source](../../app/admin/page.tsx) | Governance incomplete |
| Reception | app/reception | Queue/walk-in/cash | [source](../../src/server/services/reception-service.ts) | Financial semantics unverified |
| API | app/api/v1 | HTTP boundaries | [source](../api/API_REFERENCE.md) | Full static catalog; no smoke |
| Domain | src/server/services | Business workflows | [source](../../src/server/services) | Mixed transactions |
| Database | prisma | Schema/migrations/integrity/seed | [source](../../prisma/schema.prisma) | Schema valid; replay unknown |
| Supabase | supabase/migrations | Auth trigger; deny-by-default RLS/grants | [source](../../supabase/migrations) | Source configured; deployment unverified |
| Validation | src/server/validation | Zod | [source](../../src/server/validation/appointment.ts) | Helpers tested; route gaps |
| Client | src/components; src/lib | Forms/fetch/local state | [source](../../src/lib/api.ts) | No installed global state manager |
| Quality | tests; scripts | Vitest/smoke | [source](../testing/TEST_COVERAGE.md) | Historical 2026-10-17 result: 58 tests; later recorded 2026-11-01 result: 80 tests/15 files; current tree: 26 unit-test files, not rerun |
| Operations | .github; Dockerfile; Vercel | Quality/image/jobs | [source](../deployment/DEPLOYMENT_GUIDE.md) | No live evidence |
| Documentation | docs | Audit/history | [source](../README.md) | Legacy claims retained as history |

## Git evidence

Inspected log, branches and master...v1 diff. Local master/current v1; origin/HEAD points to origin/v1. v1 has 16 exclusive commits, master zero; 248 paths changed. No fetch/checkout/remote Actions inspection. CI main absent from local branch inventory. Recent commits: 6e518ac availability/appointments; dc4c938 fees; bdb8cae release config; acc2c91 profiles/payments; 94f95e7 sessions/branding. Subjects/dates are not verification/deployment evidence; future-dated migration names do not prove deployment dates.

## Inspection limits

All tracked filenames enumerated; every route/model catalog extracted from source. Detailed tracing focused on auth/privacy, booking/concurrency, money, waitlists, migrations and operations. UI calls/validation/accessibility patterns inspected without interactive browser review. Existing docs inspected as history/design, not implementation proof. Assets/dependencies excluded except required framework guidance and lockfile versions.

## Tracked source catalog

### app

~~~text
app/(clinic)/appointments/[appointmentId]/page.tsx
app/(clinic)/appointments/page.tsx
app/(clinic)/book/page.tsx
app/(clinic)/consultations/page.tsx
app/(clinic)/dashboard/page.tsx
app/(clinic)/documents/page.tsx
app/(clinic)/layout.tsx
app/(clinic)/notifications/page.tsx
app/(clinic)/waitlist/page.tsx
app/admin/branding/page.tsx
app/admin/departments/page.tsx
app/admin/doctors/page.tsx
app/admin/fees/page.tsx
app/admin/invitations/page.tsx
app/admin/layout.tsx
app/admin/page.tsx
app/admin/staff-review/page.tsx
app/api/v1/admin/branding/route.ts
app/api/v1/admin/departments/[departmentId]/route.ts
app/api/v1/admin/departments/route.ts
app/api/v1/admin/doctors/[doctorId]/departments/[departmentId]/route.ts
app/api/v1/admin/doctors/[doctorId]/route.ts
app/api/v1/admin/doctors/route.ts
app/api/v1/admin/fees/[feeId]/route.ts
app/api/v1/admin/fees/route.ts
app/api/v1/admin/invitations/[id]/route.ts
app/api/v1/admin/invitations/route.ts
app/api/v1/admin/staff/[userId]/status/route.ts
app/api/v1/admin/staff/route.ts
app/api/v1/appointments/[appointmentId]/cancel/route.ts
app/api/v1/appointments/[appointmentId]/check-in/route.ts
app/api/v1/appointments/[appointmentId]/confirm-attendance/route.ts
app/api/v1/appointments/[appointmentId]/route.ts
app/api/v1/appointments/[appointmentId]/transfer/route.ts
app/api/v1/appointments/route.ts
app/api/v1/auth/mfa-status/route.ts
app/api/v1/auth/trusted-device/route.ts
app/api/v1/bootstrap/route.ts
app/api/v1/departments/route.ts
app/api/v1/doctors/[doctorId]/availability/calendar/route.ts
app/api/v1/doctors/[doctorId]/availability/route.ts
app/api/v1/doctors/[doctorId]/route.ts
app/api/v1/doctors/[doctorId]/status/route.ts
app/api/v1/doctors/route.ts
app/api/v1/documents/[documentId]/view/route.ts
app/api/v1/health/live/route.ts
app/api/v1/health/route.ts
app/api/v1/invitations/accept/route.ts
app/api/v1/jobs/expire-holds/route.ts
app/api/v1/jobs/expire-waitlist/route.ts
app/api/v1/jobs/process-outbox/route.ts
app/api/v1/jobs/send-reminders/route.ts
app/api/v1/me/doctor/appointments/[appointmentId]/consult/route.ts
app/api/v1/me/doctor/appointments/[appointmentId]/note/route.ts
app/api/v1/me/doctor/appointments/[appointmentId]/transfer/route.ts
app/api/v1/me/doctor/appointments/route.ts
app/api/v1/me/doctor/availability/[ruleId]/route.ts
app/api/v1/me/doctor/availability/route.ts
app/api/v1/me/doctor/availability/week/[dayOfWeek]/copy/route.ts
app/api/v1/me/doctor/availability/week/[dayOfWeek]/route.ts
app/api/v1/me/doctor/availability/week/route.ts
app/api/v1/me/doctor/photo/route.ts
app/api/v1/me/doctor/schedule-blocks/[blockId]/route.ts
app/api/v1/me/doctor/schedule-blocks/route.ts
app/api/v1/me/doctor/visit-durations/route.ts
app/api/v1/me/documents/[documentId]/route.ts
app/api/v1/me/documents/route.ts
app/api/v1/me/profile/route.ts
app/api/v1/me/route.ts
app/api/v1/notifications/[notificationId]/read/route.ts
app/api/v1/notifications/read-all/route.ts
app/api/v1/notifications/route.ts
app/api/v1/payments/checkout/route.ts
app/api/v1/payments/stripe/sync/route.ts
app/api/v1/payments/webhooks/esewa/route.ts
app/api/v1/payments/webhooks/stripe/route.ts
app/api/v1/reception/cash/route.ts
app/api/v1/reception/queue/route.ts
app/api/v1/reception/walk-in/route.ts
app/api/v1/recommendations/route.ts
app/api/v1/waitlist/[waitlistId]/confirm/route.ts
app/api/v1/waitlist/[waitlistId]/decline/route.ts
app/api/v1/waitlist/[waitlistId]/route.ts
app/api/v1/waitlist/route.ts
app/auth/callback/route.ts
app/doctor/appointments/page.tsx
app/doctor/availability/page.tsx
app/doctor/consultations/[appointmentId]/page.tsx
app/doctor/consultations/page.tsx
app/doctor/layout.tsx
app/doctor/page.tsx
app/forgot-password/page.tsx
app/globals.css
app/invitations/accept/page.tsx
app/layout.tsx
app/login/page.tsx
app/page.tsx
app/privacy/page.tsx
app/profile/page.tsx
app/reception/page.tsx
app/reset-password/page.tsx
app/security/mfa/page.tsx
app/signup/page.tsx
app/terms/page.tsx
app/verify-email/page.tsx
app/workspace/page.tsx
~~~

### src

~~~text
src/components/account-status-card.tsx
src/components/admin/branding-manager.tsx
src/components/admin/department-manager.tsx
src/components/admin/doctor-manager.tsx
src/components/admin/fee-manager.tsx
src/components/app-nav.tsx
src/components/appointment-actions.tsx
src/components/appointments-browser.tsx
src/components/auth-form.tsx
src/components/auth/auth-shell.tsx
src/components/auth/fields.tsx
src/components/auth/forgot-password-form.tsx
src/components/auth/mfa-flow.tsx
src/components/availability-calendar.tsx
src/components/availability-rule-editor.tsx
src/components/availability-tabs.tsx
src/components/booking-wizard.tsx
src/components/clinical-status-toggle.tsx
src/components/consultation-note-form.tsx
src/components/doctor-photo-uploader.tsx
src/components/doctor-profile-form.tsx
src/components/doctor-queue.tsx
src/components/document-list.tsx
src/components/document-uploader.tsx
src/components/earlier-slot-options.tsx
src/components/legal-page.tsx
src/components/modal.tsx
src/components/notification-bell.tsx
src/components/notification-list.tsx
src/components/patient-details-form.tsx
src/components/patient-profile-card.tsx
src/components/payment-method-picker.tsx
src/components/portal-shell.tsx
src/components/schedule-blocks-editor.tsx
src/components/status-badge.tsx
src/components/stripe-card-payment.tsx
src/components/stripe-payment-return.tsx
src/components/ui.tsx
src/components/visit-duration-editor.tsx
src/components/visit-note.tsx
src/components/waitlist-join-form.tsx
src/components/waitlist-panel.tsx
src/components/weekly-availability-editor.tsx
src/lib/api.ts
src/lib/notification-copy.ts
src/lib/queue.ts
src/lib/refund-policy.ts
src/lib/supabase/admin.ts
src/lib/supabase/browser.ts
src/lib/supabase/middleware.ts
src/lib/supabase/server.ts
src/server/auth/cron.ts
src/server/auth/mfa-policy.ts
src/server/auth/mfa.ts
src/server/auth/redirect.ts
src/server/auth/require-patient.ts
src/server/auth/require-user.ts
src/server/auth/trusted-device.ts
src/server/db.ts
src/server/env.ts
src/server/errors.ts
src/server/http.ts
src/server/lib/doctor-status.ts
src/server/lib/earlier-slot.ts
src/server/lib/image-type.ts
src/server/lib/wall-time.ts
src/server/services/admin-doctor-service.ts
src/server/services/availability-service.ts
src/server/services/booking-service.ts
src/server/services/branding-service.ts
src/server/services/consultation-note-service.ts
src/server/services/doctor-photo-service.ts
src/server/services/doctor-status-service.ts
src/server/services/duration-estimator.ts
src/server/services/fee-service.ts
src/server/services/invitation-service.ts
src/server/services/medical-document-service.ts
src/server/services/outbox-service.ts
src/server/services/patient-appointment-list.ts
src/server/services/payment-service.ts
src/server/services/reception-service.ts
src/server/services/recommendation-service.ts
src/server/services/waitlist-service.ts
src/server/services/weekly-template-service.ts
src/server/validation/admin-and-notes.ts
src/server/validation/appointment.ts
src/server/validation/availability.ts
~~~

### prisma

~~~text
prisma/apply-integrity.ts
prisma/apply-supabase.ts
prisma/migrations/20260827124102_init/migration.sql
prisma/migrations/20260915213000_staff_invitations/migration.sql
prisma/migrations/20260918073824_transfer_offer_department_and_initiator/migration.sql
prisma/migrations/20260919092712_visit_durations_waitlist_checkout/migration.sql
prisma/migrations/20260920080356_patient_profile_details/migration.sql
prisma/migrations/20261005020000_consultation_notes_doctor_offboarding/migration.sql
prisma/migrations/20261006000000_medical_documents/migration.sql
prisma/migrations/20261007000000_trusted_devices_site_settings/migration.sql
prisma/migrations/20261015000000_global_doctor_fee_scopes/migration.sql
prisma/migrations/20261015022630_global_doctor_fee/migration.sql
prisma/migrations/20261015023000_cleanup_legacy_fee_index/migration.sql
prisma/migrations/20261017000000_doctor_status_window/migration.sql
prisma/migrations/20261018000000_earlier_appointment_waitlist/migration.sql
prisma/migrations/migration_lock.toml
prisma/schema.prisma
prisma/seed.ts
prisma/sql/postgres_integrity.sql
~~~

### supabase/migrations

~~~text
supabase/migrations/20260826_auth_profiles_rls.sql
supabase/migrations/20261214000000_server_only_public_data_access.sql
supabase/migrations/20260914220000_auth_signup_prerequisites.sql
~~~

### tests

~~~text
tests/integration/booking-service.test.ts
tests/unit/auth-redirect.test.ts
tests/unit/availability-validation.test.ts
tests/unit/availability-week-validation.test.ts
tests/unit/cron-auth.test.ts
tests/unit/duration-estimator.test.ts
tests/unit/patient-profile-validation.test.ts
tests/unit/payment-service.test.ts
tests/unit/trusted-device-and-branding.test.ts
tests/unit/wall-time.test.ts
tests/unit/weekly-template-service.test.ts
~~~

### scripts

~~~text
scripts/api-smoke.ts
~~~

### .github

~~~text
.github/workflows/ci-cd.yml
.github/workflows/scheduled-jobs.yml
~~~

Root configs inspected: package.json/lockfile, TS/Next/Prisma/Vitest/ESLint/PostCSS configs, middleware, Dockerfile/.dockerignore, Compose/Vercel, .gitignore, AGENTS.md/CLAUDE.md and template variable names (no values). Public assets inventoried only. No LICENSE found.
