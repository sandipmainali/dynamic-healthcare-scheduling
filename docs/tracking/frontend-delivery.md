# Frontend Delivery Tracker

Legend: `[ ]` not started, `[-]` in progress, `[x]` complete, `[!]` blocked.

| ID | Work item | Priority | Status | Exit evidence |
| --- | --- | --- | --- | --- |
| FE-001 | Create public/protected role route groups and server layouts | P0 | [ ] | Unauthenticated requests never render protected content |
| FE-002 | Add shared typed API client and error/request-ID handling | P0 | [ ] | API errors render consistently without leaking internals |
| FE-003 | Implement patient login, logout, and safe return path | P0 | [-] | Login works with SSR session refresh and generic errors |
| FE-004 | Implement patient signup and verification-pending UX | P0 | [-] | Verification email flow passes in staging |
| FE-005 | Implement verify-email resend, forgot-password, and reset-password | P0 | [ ] | Recovery and expired-link cases pass |
| FE-006 | Add account/profile completion and disabled-account UX | P0 | [ ] | Inactive/incomplete states route correctly |
| FE-007 | Enforce verified-email booking gate in API and UI | P0 | [ ] | Unverified user cannot create a hold |
| FE-008 | Implement staff invitation acceptance and expiry/revocation states | P0 | [ ] | Doctor can accept only a valid server-issued invite |
| FE-009 | Implement staff MFA enrollment and step-up UX | P0 | [ ] | Staff cannot become ACTIVE without MFA |
| FE-010 | Implement admin doctor invitation/resend/revoke screens | P0 | [ ] | Admin action is audited and idempotent |
| FE-011 | Implement patient dashboard and appointment lifecycle UI | P0 | [ ] | Patient can view, cancel, check in, and respond to transfers |
| FE-012 | Implement doctor dashboard, availability, queue, and consultation UI | P0 | [ ] | Doctor scope is limited to assigned clinical work |
| FE-013 | Implement reception queue and walk-in UI | P1 | [ ] | Receptionist cannot access admin governance |
| FE-014 | Implement admin and super-admin governance workspaces | P0 | [ ] | Admin cannot grant SUPERADMIN; all changes audited |
| FE-015 | Add auth component, integration, browser, and authorization-matrix tests | P0 | [-] | Required role flows pass in CI |
| FE-016 | Perform accessibility, responsive, telemetry, and privacy review | P0 | [ ] | Review evidence attached to release |
| FE-017 | Configure production Supabase email, redirects, MFA, sessions, and secrets | P0 | [ ] | Staging configuration verified; no secret in browser |
| FE-018 | Execute staging UAT, threat model, rollback, and incident rehearsal | P0 | [ ] | Security and operations sign-off |

## Dependency order

`FE-001 -> FE-002 -> FE-003 -> FE-004 -> FE-005 -> FE-007`

`FE-008 -> FE-009 -> FE-010 -> FE-012 -> FE-014`

`FE-015` runs continuously after each feature; `FE-016` through `FE-018` are
release gates, not optional cleanup.

## Task definition of done

Every task needs implementation, tests, documentation/configuration, audit
behavior where relevant, observability, and a rollback note. A visually working
screen without server authorization and test evidence is not complete.
