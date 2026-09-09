# Authentication and Authorization Requirements

Status: Approved foundation for implementation
Owner: Platform and Security
Scope: patient, doctor, receptionist, admin, and super-admin access

## Decisions

- Supabase Auth is the identity provider. It owns passwords, email verification, recovery, MFA, sessions, refresh tokens, and account-level bans.
- PostgreSQL/Prisma is the application authorization source of truth. `users.status`, `user_roles`, doctor licensing, and audit records decide whether an authenticated identity may use the system.
- Patients self-register with email and password. A database trigger creates a least-privilege `PATIENT` application account; the UI must require a verified email before booking.
- Doctors, receptionists, admins, and super-admins never self-register and never submit a role or `authSubject`. A privileged operator provisions them by invitation.
- A super-admin is bootstrapped once per environment through a one-time operational command or protected deployment procedure. There is no public super-admin signup and no default credential in source control.
- The first super-admin must enroll MFA, change the temporary secret/invite, and create at least one break-glass recovery process. Production must have two named super-admins for continuity.

## Functional requirements

| ID | Requirement | Acceptance criteria |
| --- | --- | --- |
| AUTH-01 | Patient signup | Email, password, names; Supabase verification email is sent; unverified users cannot book or access protected patient workflows. |
| AUTH-02 | Patient login | Password login, logout, refresh, recovery, and generic failure messages that do not disclose account existence. |
| AUTH-03 | Staff invitation | Only `SUPERADMIN` or explicitly delegated `ADMIN` can invite; server creates the Supabase identity and Prisma staff record atomically as far as external systems allow; invitation expires and can be resent. |
| AUTH-04 | Role assignment | Roles are assigned only by authorization-protected server code; request payloads cannot assign roles or identities. |
| AUTH-05 | Doctor eligibility | Doctor record requires unique license number, department, active status, and an invitation-linked user. License verification is a release gate before activation. |
| AUTH-06 | Admin governance | `SUPERADMIN` can create/suspend admins and assign scoped permissions; `ADMIN` cannot create or modify super-admins. |
| AUTH-07 | Account lifecycle | Active, invited, suspended, and disabled states are enforced on every server request; suspension blocks access without deleting clinical/audit history. |
| AUTH-08 | Auditability | Invite, role change, login-risk event, MFA change, suspension, reset, and break-glass operations are immutable audit events with actor, target, timestamp, request ID, and reason. |
| AUTH-09 | Recovery | Recovery is email-based initially, MFA-protected for staff, rate-limited, and never performed by editing password fields in Prisma. |
| AUTH-10 | Privacy | Logs contain IDs and event metadata only; never passwords, tokens, access codes, medical notes, or payment secrets. |

## Non-functional requirements

- Authorization checks run server-side for every protected API operation. Middleware is a routing convenience, not an authorization boundary.
- Service-role credentials are server-only and are never exposed to browser bundles, logs, or client requests.
- Production uses TLS, secret rotation, managed backups, point-in-time recovery, alerting, dependency scanning, and a tested incident-response runbook.
- Staff MFA is mandatory. Patient MFA is optional initially and should be enabled for high-risk actions when product requirements justify it.
- Target controls: login rate limit, invite rate limit, password reset rate limit, session revocation on suspension, and an alert for privilege escalation.
- Data retention, consent, regional health privacy law, breach notification, and clinical-record retention must be approved by hospital legal/compliance before production. HIPAA is not a generic certification achieved by enabling RLS.

## Explicit exclusions

No public doctor signup, no shared staff accounts, no role in client storage as authority, no service-role key in Next.js client code, and no default production password.
