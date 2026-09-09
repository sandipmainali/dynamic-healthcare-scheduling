# Frontend Delivery Plan

## Current baseline (2026-09-09)

The project is not starting from zero:

- **API/domain foundation: substantially implemented.** Prisma schema, booking
  state transitions, slot locking/exclusion protection, doctor availability,
  payments, notifications, jobs, audit/status history, and role-aware API guards
  exist.
- **Authentication foundation: partially implemented.** Supabase SSR/browser
  clients, callback exchange, patient trigger, server-only staff invitation,
  Prisma status/role checks, callback redirect protection, and focused tests exist.
- **Frontend product surface: early stage.** Shared clinic layout, navigation,
  booking wizard, appointments, and doctor board exist, but complete auth,
  invitation, recovery, role dashboards, and production UX states do not.

This means the next work is an integration track, not a rewrite. Frontend work
must consume the existing API contracts and must not create authorization logic
in the browser.

## Delivery sequence

### F0 - Frontend foundation

Create route groups for `(public)`, `(patient)`, `(doctor)`, `(reception)`,
`(admin)`, and `(super-admin)`. Add shared form primitives, error boundaries,
loading skeletons, safe-return-path handling, and a typed API client that
normalizes request IDs and API errors.

Exit: all routes render without leaking protected content; no service-role
credential is included in the client bundle.

### F1 - Patient authentication

Implement `/login`, `/signup`, `/verify-email`, `/forgot-password`,
`/reset-password`, logout, and account/profile completion. Keep signup patient-only.
Use Supabase browser methods for credential operations and the callback route for
code exchange. Add the verified-email booking gate in the API before exposing the
hold action.

Exit: patient signup-to-booking and recovery flows pass in staging.

### F2 - Staff invitation and MFA

Add admin-facing doctor invitation form, invitation status/resend/revoke screens,
and `/invite/accept`. Add staff account setup and MFA enrollment/status UX. The
frontend displays lifecycle states (`INVITED`, `PENDING_REVIEW`, `ACTIVE`,
`SUSPENDED`, `DISABLED`) but never changes them without an authorized API.

Exit: invited doctor can complete setup but cannot use clinical APIs until
license/employment approval and MFA are both satisfied.

### F3 - Role workspaces

Implement patient dashboard first, then doctor workspace, reception queue, admin
operations, and super-admin governance. Each workspace gets a server layout,
navigation filtered from server role/permission data, loading/error/empty states,
and resource-level API checks.

Exit: the authorization matrix passes for every workspace and direct API request.

### F4 - Production hardening

Add rate-limit UX, session-expired handling, disabled-account handling, audit
visibility where permitted, accessibility review, browser tests, observability,
redacted telemetry, and deployment configuration for Supabase email/MFA/redirects.

Exit: release gates in the authentication architecture document are signed off
in staging; rollback and incident procedures are rehearsed.

## Recommended implementation order

1. Shared API client and auth state/error primitives.
2. Login and logout.
3. Patient signup and verification.
4. Recovery/reset and account completion.
5. Verified-email booking gate.
6. Staff invite acceptance and MFA.
7. Doctor dashboard.
8. Patient dashboard and appointment actions.
9. Reception/admin/super-admin workspaces.
10. Cross-browser, accessibility, security, and production acceptance.

## Testing strategy

- **Unit:** redirect normalization, password/form validation, role-to-route
  mapping, API error normalization, invitation state transitions.
- **Component:** form states, accessible errors, duplicate-submit prevention,
  pending verification, expired invite, MFA enrollment.
- **Integration:** Supabase callback/session cookie behavior and protected API
  gates using test identities.
- **Browser/E2E:** patient signup/login/recovery; invited doctor activation;
  admin invite; suspended account; role redirect; booking after verification.
- **Security:** no role escalation, no open redirect, no PHI in telemetry,
  session revocation after suspension, and direct API authorization matrix.

## Release gates

Do not release the frontend to production until patient verification, staff MFA,
invite reconciliation, API authorization tests, rate limiting, audit logging,
secret review, accessibility review, and recovery procedures are demonstrated in
staging.
