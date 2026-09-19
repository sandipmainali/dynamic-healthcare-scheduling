# Dynamic Healthcare Scheduling — Engineering Progress Report

**Status date:** 2026-09-17  
**Audience:** Product review, project pitch, engineering planning, security review, and staging readiness  
**Scope:** Next.js 16, TypeScript, Tailwind CSS, Supabase Auth, Prisma 7, PostgreSQL

## 1. Executive summary

The project has progressed from a backend/domain foundation to a working
authentication and staff-lifecycle prototype with role-aware UI. The strongest
demonstrable outcome is the end-to-end identity path:

```text
Patient signup/verification
Staff invitation
Password setup or recovery
MFA enrollment/verification
Profile completion
Administrative review
Department assignment
Activation
Role-specific dashboard
```

The appointment domain is already substantially implemented, including
concurrency protection, availability rules, payments, transfer workflows,
notifications, audit history, and background jobs.

**Current maturity assessment**

| Area | Implementation | Staging readiness | Production readiness |
| --- | ---: | ---: | ---: |
| Core appointment domain/API | High | Medium | Not yet |
| Supabase/Prisma identity model | High | Medium | Not yet |
| Staff invitation and lifecycle | Medium-high | Medium | Not yet |
| Role dashboards and UI | Medium | Low-medium | Not yet |
| Database model and integrity | High | Medium | Not yet |
| Automated test coverage | Low-medium | Low | Not yet |
| Security/compliance operations | Foundation only | Low | Not yet |

The system should be presented as a **production-oriented working prototype /
staging candidate**, not as a healthcare production release. The remaining
gates are primarily reconciliation, resource-level authorization, rate
limiting, observability, privacy controls, integration/browser tests, and
operational validation.

## 2. Demonstrable product outcome

### Current user journeys

#### Patient

1. Patient signs up through Supabase Auth.
2. Database trigger creates the application user, patient role, and patient
   profile.
3. Patient verifies email.
4. Patient signs in through the SSR/browser session flow.
5. Patient can use appointment APIs subject to verified-email and patient
   authorization gates.

#### Super-admin

1. Super-admin is created through the protected bootstrap workflow.
2. Super-admin signs in.
3. TOTP MFA is enrolled and verified.
4. Super-admin is routed to `/admin`.
5. Super-admin can manage invitations, review staff, assign departments, and
   activate or suspend staff.

#### Admin

1. Super-admin invites an admin.
2. Admin receives a Supabase invitation email.
3. Admin sets a password and accepts the application invitation.
4. Admin enrolls MFA and completes profile setup.
5. Super-admin reviews and activates the admin.
6. Admin signs in and is routed to `/admin`.

#### Doctor

1. Authorized admin invites a doctor.
2. Doctor receives a Supabase invitation email.
3. Doctor sets a password and accepts the invitation.
4. Doctor enrolls MFA.
5. Doctor completes professional profile information.
6. Admin reviews the doctor, verifies the NMC/license data, and assigns a
   department.
7. Admin activates the doctor.
8. Doctor signs in and is routed to `/doctor`.
9. Doctor manages availability and views appointments.

#### Receptionist

1. Admin or super-admin sends an invitation.
2. Receptionist sets a password, accepts the invitation, and enrolls MFA.
3. Receptionist completes profile setup.
4. Admin reviews and activates the account.
5. Receptionist uses the reception workspace and operational APIs.

## 3. API/backend progress

### 3.1 Implemented API surfaces

The application currently exposes the following API areas:

| Area | Implemented capabilities |
| --- | --- |
| Health | Health check endpoint |
| Departments | Active department listing |
| Doctors | Public doctor listing/details, availability, status |
| Availability | Create/update/delete doctor availability rules |
| Appointments | List, create/hold, retrieve, cancel, check-in, attendance confirmation, transfer |
| Doctor operations | Doctor appointments, consultation actions, own availability |
| Reception | Queue, walk-in, cash confirmation |
| Payments | Checkout, Stripe webhook, eSewa webhook foundation |
| Notifications | List notifications and mark as read |
| Jobs | Expire holds, reminders, outbox processing |
| Recommendations | Department/doctor scheduling recommendations |
| Patient identity | Current user and patient profile |
| Staff profile | Staff profile read/update, doctor professional fields |
| Bootstrap | One-time protected super-admin bootstrap |
| Invitations | Create, list, resend, revoke, accept, expiry handling |
| Staff governance | Staff review list, activation, suspension, disable, session revocation |
| Admin doctor management | Doctor provisioning foundation and listing |

The current build reports **47 application routes**, including API routes and
role pages. The API implementation is distributed under
[`app/api/v1/`](../app/api/v1/) and business logic is in
[`src/server/`](../src/server/).

### 3.2 Appointment/domain capabilities

- Appointment state machine from hold through completion.
- Ten-minute hold expiry.
- Database transaction boundaries for booking operations.
- Doctor row locking and PostgreSQL exclusion protection against overlapping
  appointments.
- Duration heuristic based on visit type, age, and priority.
- Doctor recommendations.
- Emergency/unavailable transfer offers.
- Cancellation, rescheduling, check-in, attendance confirmation, and no-show
  foundations.
- Stripe checkout and webhook confirmation.
- eSewa webhook foundation.
- Appointment status history and audit records.
- Background job endpoints for hold expiry, reminders, and outbox processing.

### 3.3 Authentication and authorization

- Supabase Auth owns credentials, email verification, sessions, password
  recovery, and MFA.
- Prisma/PostgreSQL owns application users, status, roles, staff profiles,
  departments, invitations, and audit relationships.
- Browser input cannot choose roles, `authSubject`, application status, or
  super-admin privileges.
- Server-side role and status checks protect application APIs.
- Staff MFA is enforced through Supabase Authenticator Assurance Level 2.
- Suspended/disabled staff receive global Supabase session revocation.
- Callback redirect paths are constrained to safe internal paths.
- Password reset supports SSR PKCE callback exchange and recovery-session
  validation.

### 3.4 Invitation and staff lifecycle

- Server-only `inviteUserByEmail`.
- Invitation status: `PENDING`, `ACCEPTED`, `REVOKED`, `EXPIRED`.
- Seven-day invitation expiry.
- UUID idempotency key.
- Resend and revoke endpoints.
- Acceptance is idempotent for an already accepted invitation.
- Staff remain `INVITED` after acceptance until review and activation.
- Doctor activation requires a profile, license/NMC number, and department.
- Activation decisions are written to audit history.

### 3.5 API items still required

- Complete cross-system reconciliation when Supabase succeeds but Prisma fails.
- Prevent duplicate active invitations for the same email and role using an
  explicit business rule, not only idempotency keys.
- Add request IDs consistently to responses and logs.
- Add rate limits for login, reset, callback, invitation, resend, and MFA
  challenge operations.
- Replace broad role checks with explicit permission and resource-scope checks.
- Add endpoint-level OpenAPI/contract documentation.
- Complete eSewa production verification and payment idempotency testing.
- Complete notification provider delivery and dead-letter handling.
- Add secure administrative credential/license document workflows.

## 4. Frontend progress

### 4.1 Implemented pages and role surfaces

| Route | Purpose |
| --- | --- |
| `/login` | Patient/staff login with role-aware redirect |
| `/signup` | Patient-only signup |
| `/verify-email` | Verification-pending experience |
| `/forgot-password` | Recovery email request |
| `/reset-password` | PKCE/token recovery, MFA step-up, password update |
| `/invitations/accept` | Staff invitation acceptance and password setup |
| `/security/mfa` | TOTP enrollment and verification |
| `/profile` | Staff profile completion and doctor professional profile |
| `/admin` | Admin/super-admin dashboard |
| `/admin/invitations` | Invitation creation, listing, resend, revoke |
| `/admin/staff-review` | Staff review, department assignment, activation/decline |
| `/workspace` | Generic role-aware workspace |
| `/doctor` | Doctor dashboard |
| `/doctor/appointments` | Doctor appointment list |
| `/doctor/availability` | Doctor availability management |
| `/reception` | Reception workspace foundation |
| `/appointments` | Patient appointment surface |
| `/book` | Booking wizard foundation |

### 4.2 UX/accessibility implemented

- Semantic forms, headings, labels, table captions, and column scopes.
- `role="alert"` for errors.
- `role="status"` and `aria-live` for asynchronous state messages.
- Keyboard-accessible controls and visible focus styles.
- Responsive layouts using Tailwind CSS.
- Loading, empty, success, and error states across the newer staff flows.
- Protected pages redirect instead of rendering unauthorized content.

### 4.3 Frontend gaps

- Shared typed API client and consistent request/error envelope.
- Common loading/error boundary components.
- Full patient dashboard and appointment action UX.
- Full doctor clinical consultation UI and queue management.
- Full reception queue, walk-in, and cash workflow UI.
- Admin doctor directory and credential review UI.
- Session-expired and account-disabled recovery UX.
- File upload UI for licenses and credential documents.
- Browser/E2E coverage for all role journeys.
- Full WCAG 2.2 audit with keyboard, screen-reader, contrast, and zoom testing.

## 5. Database and data architecture

### 5.1 Current database scope

The Prisma schema currently contains approximately **21 enums** and the
following major entities:

- `User`, `Role`, `UserRole`
- `Patient`, `Doctor`, `DoctorDepartment`, `Department`
- `Invitation`
- `Appointment`, `AppointmentStatusHistory`
- `AvailabilityRule`, `ScheduleBlock`
- `ConsultationFee`, `Payment`
- `Notification`, outbox/delivery records
- `AuditLog`
- Transfer, queue, prediction, intake, and scheduling support entities

The schema includes UUID identifiers, timestamps, unique constraints, foreign
keys, status enums, and indexes for common scheduling queries. The invitation
migration has been applied to the configured Supabase PostgreSQL database
according to the previous migration validation.

### 5.2 Database strengths

- Normalized identity, role, scheduling, and clinical-support entities.
- Unique user-to-auth-subject mapping.
- Unique doctor license number.
- Doctor/department join relation.
- Appointment indexes on doctor, patient, department, status, and time.
- Database-level overlap protection for appointments.
- Audit and status-history structures.
- Explicit invitation expiry and idempotency fields.
- Prisma migrations and generated client workflow.

### 5.3 Database work still required

- Verify every production migration in a clean staging database.
- Add migration rollback/restore runbook.
- Complete RLS policies for all sensitive tables and direct-query tests.
- Review PHI field encryption/tokenization requirements.
- Define retention and deletion policies for PHI, audit, invitation, and
  notification data.
- Add credential-document metadata and verification status.
- Add license expiry and verification fields.
- Add explicit profile completeness and review decision state.
- Add database-level constraints for any remaining lifecycle invariants.
- Confirm backups, PITR, restore drills, and least-privilege database roles.

## 6. Security and compliance position

### Implemented foundation

- Server-only service-role usage.
- No browser-controlled role assignment.
- Safe callback redirect validation.
- Supabase MFA integration.
- Prisma status gates.
- Session revocation on suspension/disable.
- Generic recovery/login error handling where appropriate.
- Audit entries for important staff lifecycle operations.
- Parameterized Prisma access rather than handwritten SQL for application
  queries.

### Release blockers

- Rate limiting and abuse detection.
- Security event telemetry and alerting.
- Complete authorization matrix tests.
- RLS test suite.
- PHI logging/redaction review.
- Secret-manager deployment review.
- Credential/license verification and document security.
- Threat model and penetration test.
- Privacy, retention, and incident-response approval.
- Production SMTP/domain/session configuration.

## 7. Testing and verification status

### Verified in the current development environment

```text
npm run build       PASS
npm run lint        PASS with existing warnings
Focused unit tests  PASS previously: 7 tests across 3 files
Prisma validation   PASS previously
Prisma migration    Applied/status verified previously
```

The integration test suite requires `DATABASE_URL`; when it is not present,
the suite fails during setup rather than testing application behavior. This is
an environment readiness issue, not evidence that the integration suite passes.

### Required test expansion

1. Auth callback and PKCE browser tests.
2. Patient signup, verification, recovery, and booking gate tests.
3. Invitation acceptance, resend, revoke, expiry, and idempotency tests.
4. MFA enrollment, AAL2, and step-up tests.
5. Staff profile and doctor activation tests.
6. Role/resource authorization matrix tests.
7. Session revocation tests.
8. Payment webhook and duplicate-event tests.
9. RLS integration tests.
10. Accessibility and responsive browser tests.

## 8. Pitch-ready outcome statement

> We have built a production-oriented healthcare scheduling foundation with
> transaction-safe appointment booking, overlap protection, dynamic duration
> estimation, doctor availability, payments, transfer workflows, notifications,
> audit history, Supabase-based identity, MFA-protected staff access, invitation
> lifecycle management, admin review, department assignment, and role-specific
> dashboards. The current milestone demonstrates a complete secure staff
> onboarding path from invitation to activation, while preserving a hard
> separation between authentication and application authorization. The next
> milestone is staging hardening: reconciliation, authorization-matrix testing,
> rate limiting, RLS validation, credential verification, observability, and
> clinical workflow UAT.

## 9. Dependency-ordered next steps

### P0 — Make the current flows staging-ready

- [ ] Configure staging Supabase URL allow-list, SMTP, MFA, session policy, and
  password policy.
- [ ] Run patient, super-admin, admin, doctor, and receptionist journeys in a
  clean staging database.
- [ ] Add integration tests with a real staging `DATABASE_URL`.
- [ ] Add browser tests for PKCE recovery and invitation acceptance.
- [ ] Add invitation reconciliation and compensating actions.
- [ ] Add explicit profile completeness and admin review decision state.
- [ ] Add rate limiting for auth, invitations, callbacks, and MFA.
- [ ] Complete authorization-matrix tests.

### P1 — Complete core product workflows

- [ ] Finish patient appointment dashboard and lifecycle actions.
- [ ] Finish doctor consultation notes and clinical queue UI.
- [ ] Finish receptionist queue, walk-in, and payment UI.
- [ ] Finish admin doctor directory and credential review.
- [ ] Add license expiry, document upload, verification, and rejection reason.
- [ ] Complete notification delivery, retry, and dead-letter operations.
- [ ] Complete eSewa production integration and payment reconciliation.

### P2 — Production hardening

- [ ] Complete RLS policy coverage and direct database tests.
- [ ] Add PHI encryption/redaction/retention controls.
- [ ] Add structured observability and security alerts.
- [ ] Configure backups/PITR and perform a restore drill.
- [ ] Run accessibility audit and remediate WCAG 2.2 findings.
- [ ] Run threat modeling, SAST/dependency scanning, and penetration testing.
- [ ] Conduct privacy/legal and clinical safety review.
- [ ] Complete staging UAT, incident rehearsal, rollback rehearsal, and release
  approval.

## 10. Definition of done for the next milestone

The next milestone is complete only when:

- All five role journeys pass in staging.
- No staff role can access an operational route before activation.
- Doctor activation requires verified professional information and department
  assignment.
- Password recovery works with PKCE in a clean browser and after a link error.
- Duplicate invitations and webhook events are safe to retry.
- Integration and browser tests are green.
- RLS and API authorization matrices are evidenced.
- Logs contain no passwords, tokens, MFA secrets, or unnecessary PHI.
- Accessibility and responsive checks are documented.
- Rollback and incident procedures are rehearsed.

## 11. Reference documents

- [Authentication architecture](architecture/authentication-authorization.md)
- [Authentication tracker](tracking/authentication.md)
- [Frontend tracker](tracking/frontend-delivery.md)
- [Authentication rollout plan](plans/authentication-rollout.md)
- [Frontend delivery plan](plans/frontend-delivery-plan.md)
