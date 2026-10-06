# Dynamic Healthcare Scheduling — Project Status Assessment

**Assessment date:** 2026-09-24  
**Source of truth reviewed:** `README.md`, `docs/PROJECT_PROGRESS.md`, requirements,
plans, both task trackers, route/component/service/test inventories, migrations, and
the current local quality-command results.

## Executive position

This is a **working, production-oriented scheduling and identity prototype** and
a reasonable **staging candidate**. It must not be represented as a production
healthcare release. The domain implementation is materially ahead of the formal
trackers, but the tracker exit evidence—especially integration, browser,
authorization, security, and operational evidence—is incomplete.

The project has **33 tracked deliverables**: **1 complete**, **5 in progress**,
and **27 not started** according to the two current trackers. Because an
in-progress item is not done under this project's definition of done, **32 of
33 deliverables remain open**. Of those, **29 are P0** and **3 are P1**.

## 1. Completed work

The trackers formally mark only the following deliverable complete:

| ID | Completed deliverable | Evidence |
| --- | --- | --- |
| AUTH-003 | Server-only staff invitation through Supabase Admin API | `src/server/services/invitation-service.ts` uses server-side `inviteUserByEmail`; client input does not supply an auth subject. |

Five architecture/foundation decisions in authentication rollout phase 0 are
also complete: identity-versus-authorization ownership, removal of
client-supplied doctor auth identity, server-only invitation creation, safe
callback redirects, and the requirements/architecture documents.

### Implemented, but not eligible to be called complete yet

The codebase contains substantial implementation that the formal trackers still
leave open because its required release evidence is absent:

- Patient/staff auth screens: login, signup, email-verification, password
  recovery/reset, invitation acceptance, MFA, and profile pages.
- Active-account and patient-role checks, including a verified-email check
  before appointment creation.
- One-time bootstrap endpoint, role governance endpoints, status changes, and
  MFA checks for staff contexts.
- Invitation expiry, resend, revoke/accept routes, idempotency-key schema, and
  staff review screens.
- Patient appointment views and actions, doctor availability and appointment
  views, reception foundation, and admin invitation/staff-review screens.

Those are **implementation accomplishments**, not tracker-complete tasks: the
trackers require tests, configuration, audit/observability, rollback behavior,
and staging proof in addition to code.

## 2. Work in progress

| Stream | IDs | In-progress scope |
| --- | --- | --- |
| Authentication | AUTH-001 | Patient signup and verification UX |
| Authentication QA | AUTH-015 | Auth unit/integration coverage |
| Frontend identity | FE-003, FE-004 | Login/logout and signup/verification UX |
| Frontend QA | FE-015 | Component, integration, browser, and authorization-matrix coverage |

This is **5 in-progress tasks**. The source inventory suggests implementation
also exists for portions of other tracker rows; however, their exit criteria
have not been evidenced, so their official state should not be changed merely
because a route or component exists.

## 3. Major accomplishments

### Appointment and scheduling foundation

- A stateful booking lifecycle: hold, payment, confirmation, check-in,
  consultation, completion, cancellation, expiry, rescheduling, and no-show
  foundations.
- Transactional booking with doctor row locking and PostgreSQL exclusion
  protection against overlapping appointments.
- Availability rules, weekly templates, schedule blocks, queues, waitlist,
  dynamic duration estimation, recommendations, delays/ETA, and transfer
  offers.
- Stripe checkout/webhook implementation and eSewa webhook foundation,
  notifications/outbox routes, reminder/hold-expiry/background-job endpoints,
  audit log, and appointment-status history.

### Identity, authorization, and staff lifecycle foundation

- Supabase manages credentials, session, verification, recovery, and MFA;
  Prisma/PostgreSQL manages application status, roles, staff data, departments,
  and audit relationships.
- Browser-controlled role and auth-subject assignment is excluded from the
  provisioning model.
- Invitation lifecycle includes seven-day expiry, idempotency key, resend,
  revoke, acceptance, staff review, department assignment, and activation
  foundations.
- Role-aware pages are present for patient, doctor, reception, admin, and
  generic workspace flows; there are 50 API route handlers, 23 page modules,
  and 19 reusable UI components in the current source tree.

### Data foundation

- Prisma schema/migrations, Supabase auth/RLS migration scripts, PostgreSQL
  integrity SQL, normalized core identity/scheduling/payment entities, and
  index/constraint support for scheduling queries.

## 4. Major remaining work — 32 open tracked deliverables

### P0: staging gates (12 open authentication + 17 open frontend = 29)

These are the release-critical tasks and should be addressed before adding
nonessential product features:

1. Prove the full patient journey, including verified-email booking denial and
   success after verification.
2. Make invitations safe across Supabase and Prisma failures; prohibit duplicate
   active invitations by a business rule.
3. Enforce and prove staff MFA plus license/employment/profile/department checks
   before activation.
4. Complete role and resource-level authorization matrix tests for patient,
   doctor, receptionist, admin, and super-admin APIs and pages.
5. Complete session revocation, super-admin bootstrap, governance, audit, and
   privacy evidence.
6. Finish shared frontend API/error/request-ID handling and protected route
   layout behavior; complete recovery, disabled-account, and lifecycle states.
7. Complete patient dashboard actions, doctor clinical/queue UI, admin
   governance/credential workflow, and the reception workflow.
8. Add browser/E2E, component, API, integration, accessibility, responsive, and
   authorization coverage to CI.
9. Configure and validate staging Supabase email, redirect allow-list, MFA,
   sessions, password policy, SMTP, and secret handling.
10. Perform UAT, threat modelling, rollback and incident rehearsal, then obtain
    security and operations sign-off.

### P1: platform hardening (3 open)

- AUTH-011: RLS direct-query allow/deny test suite.
- AUTH-012: rate limiting and security telemetry for login, reset, invitation,
  callback, and MFA flows.
- FE-013: reception queue and receptionist-mediated walk-in UI.

The broader P1/P2 release backlog also includes notification delivery retries
and dead-letter handling, eSewa production reconciliation, PHI
encryption/redaction/retention, observability and alerts, backups/PITR restore
drills, dependency/SAST scanning, penetration testing, privacy/legal review,
and clinical safety approval.

## 5. Task-tracking discipline

The project already defines the correct rule: a task is done only when it has
**implementation, tests, documentation/configuration, relevant audit behavior,
observability, and a rollback note**. A screen or endpoint existing in the
repository is not completion evidence.

Use the two trackers as the status authority:

- [`tracking/authentication.md`](tracking/authentication.md) for AUTH work.
- [`tracking/frontend-delivery.md`](tracking/frontend-delivery.md) for FE work.

For every status update, retain the task ID, owner, priority, status, dated
evidence link/command output, unresolved risk, and rollback/operational note.
Only move `[ ]` or `[-]` to `[x]` after every stated exit criterion is attached.
If a dependency prevents progress, use `[!]` and state the owner/dependency.

**Immediate tracker hygiene action:** add implementation links and validation
evidence to the existing in-progress rows. Do not bulk-mark the route-backed
rows complete until their exit criteria and release evidence are demonstrated.

## 6. Testing: evidence today and required next tests

### Tests completed or present

| Test type | Evidence | Current result |
| --- | --- | --- |
| Unit | Seven unit files for redirects, duration estimation, availability validation/template behavior, patient profile validation, and wall-time logic | **38 tests passed** using `npm run test` on 2026-09-24. |
| Integration (present) | `tests/integration/booking-service.test.ts` tests concurrent reservation, overlap rejection, same-day duplicate rejection, and booking on a later day | **Not executed**: no `DATABASE_URL` was available to the test process; the suite fails during database-client setup. |
| Lint | `npm run lint` | **Passed with 4 warnings; 0 errors.** |
| Build | `npm run build` | **Not verified** in this environment: the build could not download Google-hosted Geist fonts. It also reports the Next.js `middleware` convention deprecation. |
| Database checks | Prisma migration/schema files and scripts are present | **Not re-verified in this assessment**; migration status did not complete within the command window. |

The full test invocation therefore has a non-zero result: **7 test files pass,
1 integration suite cannot initialize**, despite the 38 unit tests passing.

### Testing required now, in dependency order

1. Provision an isolated, migrated test/staging PostgreSQL database and run the
   booking integration suite. Add it to CI with controlled seeded data and
   teardown.
2. Add API/integration tests for verified-email booking, all account states,
   invitations (duplicate, resend, revoke, expiry, external-system failure),
   staff MFA/AAL2, status changes, session revocation, bootstrap, and payment
   webhook retry/idempotency.
3. Add a role-by-resource authorization matrix covering direct API requests and
   page access for all five roles; include cross-patient and cross-doctor access
   denial cases.
4. Add direct Supabase/RLS allow/deny tests for sensitive tables.
5. Add browser/E2E tests for patient signup/verification/login/recovery/booking;
   invited doctor setup/activation; admin invitation; suspended account; role
   redirect; and expired/revoked-link behavior.
6. Add component/accessibility tests for labels, errors, focus, live regions,
   duplicate submissions, keyboard navigation, contrast, zoom, and mobile
   layouts. Complete a WCAG 2.2 audit.
7. Add security and operational validation: rate-limit tests, log-redaction
   tests, dependency/SAST scans, backup/restore drill, webhook/provider failure
   cases, load/concurrency testing, threat model, and penetration testing.
8. Make builds reproducible in restricted/offline CI by self-hosting the fonts
   or supplying the approved network/proxy configuration. Migrate deprecated
   `middleware` to the current Next.js `proxy` convention after reading the
   installed Next.js migration guidance.

## 7. Presentation-ready project summary

> Dynamic Healthcare Scheduling is a Next.js, TypeScript, Supabase, Prisma, and
> PostgreSQL healthcare scheduling prototype. It already demonstrates
> transaction-safe appointment holds, database-backed overlap prevention,
> availability and dynamic duration rules, recommendations, payment and transfer
> foundations, notifications/audit history, and a role-aware identity and staff
> lifecycle foundation. The system has moved beyond a proof of concept and is a
> credible staging candidate. Its next milestone is not feature invention; it is
> evidence-driven hardening: integration and browser verification, authorization
> and RLS proof, invitation/payment reconciliation, rate limiting,
> observability, privacy controls, configuration validation, and clinical
> operations UAT. It should not be described as production-ready until those
> release gates are complete.

## Suggested review agenda

1. Demonstrate the booking concurrency protection and state lifecycle.
2. Demonstrate patient signup/verification and the staff invitation-to-review
   lifecycle using only server-derived roles.
3. Review the task-tracker counts and release-gate evidence, not only the UI.
4. Agree the P0 staging gate owners and a test environment/CI plan.
5. Schedule security, compliance, and clinical-operations sign-off only after
   the automated and staging evidence is available.
 