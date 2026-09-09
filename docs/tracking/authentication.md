# Authentication Work Tracker

Legend: `[ ]` not started, `[-]` in progress, `[x]` complete.

| ID | Work item | Owner | Priority | Status | Evidence / exit criterion |
| --- | --- | --- | --- | --- | --- |
| AUTH-001 | Patient signup and verification UX | Web | P0 | [-] | Shared auth form exists; complete `/signup`, verification, recovery, and browser coverage |
| AUTH-002 | Verified-email booking gate | API | P0 | [ ] | Unverified session receives 403 and no hold is created |
| AUTH-003 | Staff invite via server-only Supabase admin API | API | P0 | [x] | Route ignores client auth subject and sends invite |
| AUTH-004 | Invitation idempotency/reconciliation | API/Ops | P0 | [ ] | Retry does not duplicate user or doctor; failed cross-system writes reconcile |
| AUTH-005 | Doctor license/employment activation workflow | Compliance/API | P0 | [ ] | INVITED cannot access clinical APIs; only verified ACTIVE doctor can |
| AUTH-006 | Staff MFA enforcement | Security/API | P0 | [ ] | Staff cannot activate without MFA; step-up actions tested |
| AUTH-007 | One-time super-admin bootstrap | Ops | P0 | [ ] | Fails when one exists; no default credential; audit event emitted |
| AUTH-008 | Admin and role governance | API | P0 | [ ] | Admin cannot grant SUPERADMIN; all role changes audited |
| AUTH-009 | Suspend/disable and session revocation | API | P0 | [ ] | Supabase session revoked and Prisma gate blocks immediately |
| AUTH-010 | Resource-level authorization review | Security/API | P0 | [ ] | Patient, doctor, receptionist, admin, and super-admin matrix passes |
| AUTH-011 | RLS integration test suite | Data/Security | P1 | [ ] | Direct Supabase queries pass allow/deny matrix |
| AUTH-012 | Rate limiting and security telemetry | Platform | P1 | [ ] | Login, reset, invite, and callback abuse is throttled and alerted |
| AUTH-013 | Audit and privacy review | Compliance | P0 | [ ] | No secrets/PHI in logs; retention and access policy approved |
| AUTH-014 | Staging threat model and penetration test | Security | P0 | [ ] | Findings triaged; release gate signed |
| AUTH-015 | Existing auth unit/integration tests | QA | P0 | [-] | Focused redirect test passes; lifecycle, API, component, and browser tests pending |

## Definition of done

A task is done only when code, migration/configuration, tests, operational documentation, audit evidence, and rollback behavior are reviewed. A green unit test alone does not authorize a healthcare production release.

Frontend work is tracked separately in
[frontend-delivery.md](frontend-delivery.md). Authentication tasks and frontend
tasks are intentionally separate: a screen is not complete until its server
authorization and lifecycle behavior are complete.
