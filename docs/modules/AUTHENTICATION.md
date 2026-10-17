# Authentication and authorization audit

Overall: **IN PROGRESS**. Source implementation exists; no live Supabase identity journey or authorization matrix was executed.

| Capability | Status | Implementation / API | Database / verification |
| --- | --- | --- | --- |
| Patient signup, verification/resend, login/logout | IMPLEMENTED — UNVERIFIED | [auth form](../../src/components/auth-form.tsx), [verify email](../../app/verify-email/page.tsx), [portal shell](../../src/components/portal-shell.tsx), [callback](../../app/auth/callback/route.ts) | Auth trigger → User/Patient/UserRole; redirect helper tests only |
| Session lookup/refresh and inactive-account gate | IMPLEMENTED — UNVERIFIED | [guards](../../src/server/auth/require-user.ts), [middleware](../../src/lib/supabase/middleware.ts) | getUser + application status per guarded request |
| Recovery | IN PROGRESS | [forgot form](../../src/components/auth/forgot-password-form.tsx), [reset page](../../app/reset-password/page.tsx) | Supabase reset/update; browser best-effort trust revocation |
| MFA and trusted device | IN PROGRESS | [MFA state](../../src/server/auth/mfa.ts), [device service](../../src/server/auth/trusted-device.ts), /api/v1/auth/mfa-status, /auth/trusted-device | TrustedDevice; helper tests pass; sensitive generic reads bypass MFA |
| Doctor provisioning | IN PROGRESS | [admin handler](../../app/api/v1/admin/doctors/route.ts), [service](../../src/server/services/admin-doctor-service.ts) | User/Doctor/UserRole; no Invitation row in direct path |
| Staff/admin invitation | IN PROGRESS | [invitation service](../../src/server/services/invitation-service.ts), [accept](../../app/api/v1/invitations/accept/route.ts) | Invitation; external/local writes not recoverable atomically |
| First superadmin | IN PROGRESS | [bootstrap](../../app/api/v1/bootstrap/route.ts) | Shared secret + existence check; no atomic claim/audit |
| RLS | IN PROGRESS | [Supabase SQL](../../supabase/migrations) | Selected tables enabled; grants/application to target unverified |
| Abuse controls/auth audit | NOT STARTED / IN PROGRESS respectively | [security audit](../security/SECURITY_AUDIT.md) | No application rate limiter; incomplete lifecycle audit |

The newest signup SQL supplies explicit UUIDs/updated timestamps and seeds PATIENT; earlier two SQL files define similar triggers before replacement. Public metadata can influence patient versus INVITED creation, but no source path grants a staff role merely from signup metadata. Staff role assignment comes from invitation/provision/bootstrap records.

Target enrollment is not checked by activation; MFA is largely enforced at later access. User-agent metadata is stored with trusted devices; raw token is not stored. Production device cookie is Secure, HttpOnly, SameSite=Lax, root-path, with a host prefix and 24-hour lifetime. Auth cookie/provider session settings were not inspected. Reset revocation is not guaranteed if the browser request fails or a provider call bypasses the UI.

[Actual access matrix](../security/ACCESS_CONTROL.md) supersedes the aspirational matrix in the retained auth design. Next work: AUTH-001 through AUTH-004, RBAC-001 through RBAC-003, DB-002, SEC-001/002. [Detailed acceptance criteria](../engineering/TASK_TRACKER.md).
