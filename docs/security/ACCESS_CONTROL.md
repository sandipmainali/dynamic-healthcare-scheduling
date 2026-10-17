# Actual access-control matrix

Baseline: source inspection, not runtime permission testing. [Guard implementation](../../src/server/auth/require-user.ts), [MFA](../../src/server/auth/mfa.ts), [API inventory](../api/API_REFERENCE.md). User/role records are loaded from Prisma after Supabase getUser. Inactive accounts are denied except explicit INVITED flows.

| Surface | Patient | Doctor | Receptionist | Admin / superadmin | MFA |
| --- | --- | --- | --- | --- | --- |
| Active departments/doctors/availability/recommendations | Public | Public | Public | Public | None |
| Own patient booking/list/cancel/attendance/waitlist/doc upload | Verified own patient | Only with PATIENT role/profile | Same | Same | Patient guard itself does not enforce staff MFA for multi-role users |
| Appointment detail GET and clinic detail page | Own | Assigned | All via broad staff check | All via broad staff check | **Missing for staff** generic guard |
| Medical document signed view | Own | Assigned through linked visit | Denied unless separately owner/doctor | Denied unless separately owner/doctor | **Missing for doctor** generic guard |
| Doctor availability/duration/consult/note/referral | Denied | Own doctor | Denied | Denied unless also DOCTOR | Required for ACTIVE doctor |
| Check-in | Denied | **Any appointment, no assignment check** | Allowed | Allowed | Required |
| Reception queue/walk-in/cash | Denied | Denied unless permitted extra role | Allowed | Allowed | Required |
| Change doctor status | Denied | Own | Any | Any | Required |
| Admin dashboard/departments/fees/branding/doctor provisioning | Denied | Denied | Denied | Allowed | Required |
| Create ADMIN/SUPERADMIN invitation | Denied | Denied | Denied | SUPERADMIN only | Required |
| Resend/revoke invitation | Denied | Denied | Denied | ADMIN/SUPERADMIN, **no target-role restriction** | Required |
| Change staff access | Denied | Denied | Denied | Self denied; non-superadmin cannot change SUPERADMIN; ADMIN targets otherwise permitted | Actor MFA; **target enrollment not checked** |
| Own /me and /me/profile GET | Own context | Own context | Own context | Own context | Generic guard; INVITED allowed |
| /me/profile PATCH | Own generic context (MFA still requested) | Own doctor/profile | Own display name | Own display name | Explicit MFA |
| Notifications list/read | Own | Own | Own | Own | Generic guard, no staff MFA |
| Bootstrap | Shared-secret operational caller | Same | Same | Same | No session MFA in endpoint |
| Cron | Secret; not a user role | Same | Same | Same | Cron secret independent |

Object checks often return 404 to hide unauthorized objects; appointment detail API returns 403 after existence lookup. Full Payment rows are returned in authorized appointment detail, including providerPayload; adopt explicit response projections. The clinic detail page shows patient profile/intake symptoms to broad operational staff; approve this scope under SEC-003.

## RLS and identity-provider boundaries

Nine core tables are enabled in Supabase SQL; TrustedDevice/SiteSetting enabled in a later Prisma migration without browser policies. Other tables lack explicit repository RLS coverage. The scheduler/admin helper checks role but not active status/MFA. Patient self-update policy is row-scoped, not explicitly column-limited. Actual grants/exposed schemas and whether runtime DB role bypasses RLS are unknown.

Prisma direct access does not automatically use auth.uid() or browser policies. RLS SQL is not proof that route authorization is redundant or that all tables are isolated. No patient/doctor/suspended/aal1 direct-data matrix was executed.

## Identity and session limits

Staff trust cookie is host-prefixed/Secure/HttpOnly/SameSite=Lax in production, hashed in DB, absolute24 hours, capped at 10. Tests cover helper token/expiry logic, not request/cookie/provider lifecycle. Bare totp method names are accepted without timestamp, intentionally deferring to aal2; freshness cannot then be measured locally. Provider MFA/session/password policies and Auth cookie flags were not inspected.

Fix RBAC-001/002/003, AUTH-004, DB-002; add TEST-003. No security control is classified COMPLETED solely from these source checks.
