# Authentication Rollout Plan

## Phase 0: foundation and decisions

- [x] Define Supabase identity versus Prisma authorization ownership.
- [x] Remove client-supplied doctor `authSubject` from validation.
- [x] Add server-only Supabase admin invitation path.
- [x] Protect auth callback from open redirects.
- [x] Add requirements and architecture decision documents.

## Phase 1: patient auth completion

- [ ] Add `/login`, `/signup`, `/verify-email`, `/forgot-password`, `/reset-password`, and logout UX.
- [ ] Block booking until `email_confirmed_at` is present and account status is `ACTIVE`.
- [ ] Make the auth trigger idempotent and safe when role seed order is incomplete; add reconciliation for failed profile creation.
- [ ] Add generic error responses, client validation, rate limits, and telemetry without PII.
- [ ] Test signup, callback, recovery, expired link, duplicate email, and suspended patient paths.

## Phase 2: staff provisioning

- [ ] Add invitation table/idempotency key, expiry, resend, revoke, and reconciliation state.
- [ ] Add admin-only doctor invite UI/API; validate license and department policy.
- [ ] Add receptionist/admin invitation flows; forbid admin creation of super-admins.
- [ ] Add invitation acceptance page and profile completion.
- [ ] Activate staff only after employment/license verification and MFA enrollment.
- [ ] Add compensating action when Supabase invite succeeds but Prisma provisioning fails.

## Phase 3: authorization hardening

- [ ] Replace broad role checks with permission and resource-scope checks for clinical and operational data.
- [ ] Add suspend/disable/reactivate endpoints that revoke Supabase sessions and write audit events.
- [ ] Add staff MFA enrollment and step-up authentication for role, payment, export, and clinical actions.
- [ ] Complete RLS policies and run them against every role; verify direct DB access is not an accidental API path.
- [ ] Add request IDs, security event logging, alerting, and audit retention controls.

## Phase 4: production readiness

- [ ] Implement one-time production super-admin bootstrap with no default password.
- [ ] Configure SMTP, domains, redirect allow-list, password policy, MFA, session policy, and secret manager.
- [ ] Add rate limiting/WAF, backup/PITR, monitoring, dependency/SAST scans, and incident runbook.
- [ ] Perform threat model, penetration test, privacy/legal review, disaster recovery exercise, and clinical safety review.
- [ ] Run staging acceptance with all roles and release approval from security and hospital operations.

## Release gates

No production release until staff MFA, verified-email booking, invitation reconciliation, role/resource authorization tests, audit logging, secret review, and recovery procedures are demonstrated in staging.
