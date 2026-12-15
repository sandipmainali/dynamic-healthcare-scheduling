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

`20261214000000_server_only_public_data_access.sql` enables RLS and applies a restrictive deny policy to `anon` and `authenticated` on every public table, including all 27 Prisma tables. It also revokes browser-role table, sequence, and function grants. This matches the API-only architecture: user-specific authorization remains in server routes/services, and direct Supabase Data API access is intentionally not granted. Applied to staging and production on 2026-12-14; post-commit checks found RLS and deny policies on all 28 public tables and no browser-role table/sequence grants in both. An anonymous production request for patient rows returned HTTP 401. Supabase Advisor and authenticated-role API tests remain outstanding. Production's Prisma `DATABASE_URL` role was verified as `postgres` with `BYPASSRLS`; RLS does not enforce row-level authorization for Prisma queries. Route authorization is mandatory, and replacing the database-owner runtime connection requires a separate role/context design.

Prisma direct access does not automatically use auth.uid() or browser policies. RLS SQL is not proof that route authorization is redundant or that all tables are isolated. No patient/doctor/suspended/aal1 direct-data matrix was executed.

## Identity and session limits

Staff trust cookie is host-prefixed/Secure/HttpOnly/SameSite=Lax in production, hashed in DB, absolute24 hours, capped at 10. Tests cover helper token/expiry logic, not request/cookie/provider lifecycle. Bare totp method names are accepted without timestamp, intentionally deferring to aal2; freshness cannot then be measured locally. Provider MFA/session/password policies and Auth cookie flags were not inspected.

Fix RBAC-001/002/003, AUTH-004, DB-002; add TEST-003. No security control is classified COMPLETED solely from these source checks.
