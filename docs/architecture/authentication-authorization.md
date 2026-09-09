# Authentication and Authorization Architecture

## Trust boundaries

```text
Browser
  -> Supabase Auth (identity, verification, MFA, sessions)
  -> Next.js middleware (refresh and coarse route redirect)
  -> Next.js server/API (authoritative auth + role + resource checks)
  -> Prisma/Postgres (application records, roles, audit, constraints)

Supabase service-role API is used only by server-side staff provisioning and lifecycle jobs.
```

## Identity and authorization model

`auth.users.id` is stored as `users.auth_subject`. The authenticated Supabase user ID is looked up on every request. The request is allowed only when the Prisma user exists, is `ACTIVE`, has the required role, and owns or is authorized for the target resource.

The role matrix is:

| Capability | Patient | Doctor | Receptionist | Admin | Super-admin |
| --- | ---: | ---: | ---: | ---: | ---: |
| Own profile and appointments | yes | own clinical scope | no | operational scope | all, audited |
| Clinical notes | no | own appointments | no | no by default | emergency/audited |
| Queue and walk-in | no | assigned scope | yes | yes | yes |
| Invite doctor | no | no | no | yes, delegated | yes |
| Manage admins/roles | no | no | no | no | yes |
| Suspend users | no | no | no | delegated, not super-admin | yes |

Use permission capabilities in new code where possible; retain role codes for compatibility while gradually moving from broad role checks to scoped permissions.

## Lifecycle flows

### Patient
1. Client calls `signUp` with email, password, and profile metadata.
2. Supabase sends a verification email; the callback exchanges the code for a session.
3. The database trigger creates `users`, `PATIENT`, and a minimal patient profile. The profile remains incomplete until the patient supplies required data.
4. Booking APIs require `email_confirmed_at` and `requirePatientContext()`.

### Doctor or staff
1. Authorized admin submits identity and employment/license data. No role or auth subject is accepted from the client.
2. Server calls `auth.admin.inviteUserByEmail` using `SUPABASE_SERVICE_ROLE_KEY`.
3. Server creates an `INVITED` Prisma user and role/profile, recording the inviter and invitation event.
4. Invitee follows the allow-listed callback, sets a password, enrolls MFA, and completes profile verification.
5. A super-admin or delegated compliance operator verifies license/employment and changes Prisma status to `ACTIVE`.
6. Suspension updates Prisma and calls Supabase admin user update to ban/revoke access. Existing API requests still fail because Prisma status is checked.

External Supabase calls and database writes cannot share one ACID transaction. Use an idempotency key, reconciliation job, and compensating delete/disable on failure. Never report success until both systems have a recoverable record.

## Supabase configuration checklist

- Enable email confirmation and configure production Site URL plus an exact redirect allow-list.
- Configure SMTP for production; do not depend on provider test mail limits.
- Configure password minimum/complexity, breached-password protection where available, and recovery expiry.
- Require TOTP/WebAuthn MFA for staff; enforce enrollment before status becomes `ACTIVE`.
- Set session lifetime and refresh behavior to match hospital security policy; revoke sessions when disabling a user.
- Keep `SUPABASE_SERVICE_ROLE_KEY` in the deployment secret manager only. Browser code uses the publishable key.
- Apply the auth trigger and RLS SQL through migrations/deployment automation, after roles exist.
- Test RLS with patient, doctor, receptionist, admin, super-admin, anonymous, and suspended identities. Prisma API routes still need checks because the application uses a direct database connection.

## API rules

`requireUserContext()` validates Supabase identity plus Prisma status. `requirePatientContext()`, `requireDoctorContext()`, and `requireRole()` are minimum gates. Each service must additionally enforce object ownership and scope. Use generic authentication errors, request IDs, idempotency keys for invitations, and structured audit events.

## Bootstrap policy

Development seed data may create clearly labeled test identities only when explicitly enabled. Production bootstrap is a one-time script/operator action requiring a configured email, generated temporary invite, MFA enrollment, and confirmation. It must fail if a super-admin already exists. Store the bootstrap event in the audit log and remove the bootstrap capability after use.

## Current implementation status

Implemented: Supabase SSR session lookup, Prisma role/status checks, patient signup trigger, server-only staff invitation path, callback open-redirect protection, and focused redirect tests.

Still required: verified-email booking gate, invitation idempotency/reconciliation, staff MFA enforcement, lifecycle endpoints, permission scoping, bootstrap command, rate limiting, audit coverage, and RLS integration tests.
