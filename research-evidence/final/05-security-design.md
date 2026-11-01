# Security design and OWASP-aligned assessment

**Source controls are not runtime-proven controls.** IMPLEMENTED/PARTIAL/ABSENT/UNKNOWN/NOT APPLICABLE below use [README definitions](README.md). **TESTED: no runtime security control has preserved passing evidence in this package.** No penetration test or production access occurred.

## Identity, database and browser control inventory

| Control | Current status | Implementation evidence / qualification |
|---|---|---|
| Password identity/signup/login | IMPLEMENTED, deployment UNKNOWN | Actual Supabase password calls: [src/components/auth-form.tsx:71–110](../../src/components/auth-form.tsx#L71-L110). Provider stores/verifies passwords; no app password hash implementation inferred. |
| Email verification / recovery | PARTIAL | Patient guard checks confirmation ([src/server/auth/require-user.ts:61–78](../../src/server/auth/require-user.ts#L61-L78)); reset uses provider update/challenge ([app/reset-password/page.tsx:20–106](../../app/reset-password/page.tsx#L20-L106)). Provider policy/TTL/delivery UNKNOWN. |
| Sessions / cookies | PARTIAL | SSR cookie adapters [src/lib/supabase/server.ts:4–19](../../src/lib/supabase/server.ts#L4-L19), browser SDK factory [src/lib/supabase/browser.ts:3–8](../../src/lib/supabase/browser.ts#L3-L8). Installed auth cookie defaults include HttpOnly=false, SameSite=Lax ([node_modules/@supabase/ssr/src/utils/constants.ts:3–9](../../node_modules/@supabase/ssr/src/utils/constants.ts#L3-L9)); actual HTTPS/Secure/refresh behavior untested. |
| TOTP enrollment/challenge/verify | IMPLEMENTED; enforcement PARTIAL | Actual enroll totp/QR/manual secret/challenge/verify ([src/components/auth/mfa-flow.tsx:55–95](../../src/components/auth/mfa-flow.tsx#L55-L95)). Not absent and not enterprise SSO. |
| Staff assurance / trust | PARTIAL | Guards invoke fresh-AAL2-or-trusted-device gate ([src/server/auth/require-user.ts:81–98](../../src/server/auth/require-user.ts#L81-L98), [src/server/auth/mfa.ts:31–56](../../src/server/auth/mfa.ts#L31-L56)). Bare-method freshness fallback at [src/server/auth/mfa-policy.ts:21–27](../../src/server/auth/mfa-policy.ts#L21-L27) cannot measure age. |
| Trusted-device token protection | IMPLEMENTED, untested | Random token/SHA-256 stored hash; HttpOnly, production Secure, SameSite=Lax/expiry and per-user lookup ([src/server/auth/mfa-policy.ts:4–31](../../src/server/auth/mfa-policy.ts#L4-L31), [src/server/auth/trusted-device.ts:10–47](../../src/server/auth/trusted-device.ts#L10-L47)). Issuance cap/concurrency/revocation lifecycle unverified. |
| MFA replay/rate limits/secret-at-rest | UNKNOWN | App delegates factor cryptography/challenges to provider; seed displayed only for enrollment, no app secret DB field found. Provider settings/replay/throttles not inspected. |
| Recovery codes / break-glass | ABSENT | No authored code generation/consumption/recovery process found in auth paths; not inferred from vendor support. |
| OAuth/Google / enterprise OIDC/SAML SSO | ABSENT application integration | No corresponding authored sign-in flow found; password Supabase Auth is not SSO. Optional future only if institutional identity requirements justify it. |
| Server RBAC / resource ownership | PARTIAL | Real server roles/ownership exist; basic identity guard omits staff MFA, replay omits ownership and check-in allows any doctor. Matrix below. |
| Database least privilege / TLS | UNKNOWN | Shared Pg identity, no end-user SQL claim propagation ([src/server/db.ts:7–15](../../src/server/db.ts#L7-L15)). Live owner/BYPASSRLS/grants/network/TLS unknown; source comments not sufficient. |
| RLS enablement / policies | PARTIAL, installed state UNKNOWN | Nine tables [supabase/migrations/20260904080626_auth_profiles_rls.sql:55–63](../../supabase/migrations/20260904080626_auth_profiles_rls.sql#L55-L63) plus devices/settings [prisma/migrations/20261007000000_trusted_devices_site_settings/migration.sql:32–33](../../prisma/migrations/20261007000000_trusted_devices_site_settings/migration.sql#L32-L33). Other 16 models lack enablement in inspected SQL. Direct exposure depends on schema/grants. |
| RLS eligibility/MFA | PARTIAL | `is_scheduler_or_admin` role check lacks ACTIVE/AAL ([supabase/migrations/20260904080626_auth_profiles_rls.sql:65–74](../../supabase/migrations/20260904080626_auth_profiles_rls.sql#L65-L74)); policies lines 76–144 differ from server guards. Privileged Prisma may be outside RLS; role unknown. |
| Secrets/service-role boundary | PARTIAL | Public/publishable browser client separated from admin service-role helper ([src/lib/supabase/admin.ts:3–10](../../src/lib/supabase/admin.ts#L3-L10)); no client service-role import path found. Missing server-only marker; compiled bundles/history/rotation not cleared. Private env files uninspected. |
| SQL injection defenses | IMPLEMENTED, exploitability UNKNOWN | Prisma filters and tagged parameters, e.g. [src/server/services/booking-service.ts:67–70](../../src/server/services/booking-service.ts#L67-L70). No authored unsafe raw SQL request sink found; no negative runtime injection results. |
| XSS/output encoding | IMPLEMENTED framework defense, hardening PARTIAL | Inspected strings use JSX; eSewa form uses DOM value properties ([src/components/payment-method-picker.tsx:30–42](../../src/components/payment-method-picker.tsx#L30-L42)). No common unsafe HTML sink found; no CSP or XSS runtime proof. |
| CSRF / CORS | PARTIAL | Cookie mutation handlers lack common Origin/token guard ([app/api/v1/me/profile/route.ts:31–75](../../app/api/v1/me/profile/route.ts#L31-L75), [app/api/v1/me/documents/route.ts:54–88](../../app/api/v1/me/documents/route.ts#L54-L88)). No authored permissive CORS policy found. SameSite/JSON/preflight/default browser behavior are not tested blanket protection. |
| Headers / CSP | PARTIAL | HSTS/frame/referrer/nosniff/permissions config [next.config.ts:3–16](../../next.config.ts#L3-L16); CSP ABSENT. Actual response headers and TLS UNKNOWN. |
| Rate/body/work limits | PARTIAL | Medical stream bounded ([app/api/v1/me/documents/route.ts:11–38](../../app/api/v1/me/documents/route.ts#L11-L38)), calendar day cap exists but validation imperfect. No authored distributed limiter; image endpoints buffer before service size limit. Provider/WAF limits UNKNOWN. |
| Private records/session caching | PARTIAL, actual leak UNKNOWN | Document responses no-store; generic helper not; SDK headers dropped by middleware ([src/server/http.ts:4–17](../../src/server/http.ts#L4-L17), [node_modules/@supabase/ssr/src/cookies.ts:632–658](../../node_modules/@supabase/ssr/src/cookies.ts#L632-L658), [src/lib/supabase/middleware.ts:10–17](../../src/lib/supabase/middleware.ts#L10-L17)). No shared record cache found. |
| File content/storage | PARTIAL | Private bucket/structure/access/signed URLs implemented ([src/server/services/medical-document-service.ts:115–132](../../src/server/services/medical-document-service.ts#L115-L132), [src/server/services/medical-document-service.ts:247–278](../../src/server/services/medical-document-service.ts#L247-L278)). NOT_SCANNED allowed; malware scanner/quarantine release gate ABSENT. |
| Payment authenticity/reconciliation | PARTIAL | Stripe signed raw body/amount checks; eSewa HMAC+status fetch. Invalid eSewa signature mutates FAILED; refunds only local enum changes. [src/server/services/payment-service.ts:177–224](../../src/server/services/payment-service.ts#L177-L224), [src/server/services/payment-service.ts:355–390](../../src/server/services/payment-service.ts#L355-L390), [src/server/services/booking-service.ts:412–428](../../src/server/services/booking-service.ts#L412-L428). |
| Audit/logging/monitoring | PARTIAL | Audit model/events and raw console errors ([prisma/schema.prisma:615–631](../../prisma/schema.prisma#L615-L631), [src/server/http.ts:16–17](../../src/server/http.ts#L16-L17)). No proven redaction, completeness, tamper resistance or alerts. |
| Server-action protection | NOT APPLICABLE | No authored server actions found; route-handler mutation security remains applicable. |
| Dependency advisory status / compliance | UNKNOWN | No current scan, audit certification, legal assessment or operational evidence. Lockfile alone proves neither safety nor vulnerability. |

## Actual application permission matrix

All rows are coded enforcement, **not tested**. Multiple roles are additive. Public endpoints and signed callbacks/cron have separate protocols.

| Action | Patient | Doctor | Receptionist | Admin/superadmin | Evidence / limitation |
|---|---|---|---|---|---|
| Own booking/waitlist/checkout/document upload | Own verified patient context | Only with qualifying patient role/profile | Same | Same | [src/server/auth/require-user.ts:61–78](../../src/server/auth/require-user.ts#L61-L78), [app/api/v1/payments/checkout/route.ts:11–29](../../app/api/v1/payments/checkout/route.ts#L11-L29); replay exception remains. |
| Appointment detail | Own | Assigned | Any | Any | [app/api/v1/appointments/[appointmentId]/route.ts:8–26](../../app/api/v1/appointments/[appointmentId]/route.ts#L8-L26); server ownership/role yes, staff MFA no. |
| Document signed access | Own | Current treating assignee | No blanket grant | No blanket grant | [src/server/services/medical-document-service.ts:247–278](../../src/server/services/medical-document-service.ts#L247-L278); view route basic guard, no staff MFA. |
| Clinical note edit | No | Assigned + MFA | No blanket grant | No blanket grant | [app/api/v1/me/doctor/appointments/[appointmentId]/note/route.ts:10–39](../../app/api/v1/me/doctor/appointments/[appointmentId]/note/route.ts#L10-L39); patient FINALIZED projection omits privateNotes. |
| Own rules/blocks/durations | No | Own + MFA | No | No unless also doctor | [app/api/v1/me/doctor/availability/route.ts:10–43](../../app/api/v1/me/doctor/availability/route.ts#L10-L43); resource owner check. |
| Doctor clinical status | No | Own + MFA | Any doctor + role/MFA | Any doctor + role/MFA | [app/api/v1/doctors/[doctorId]/status/route.ts:10–55](../../app/api/v1/doctors/[doctorId]/status/route.ts#L10-L55) (`authorize`); explicit alternate staff authorization. |
| Check-in | No | Any appointment + MFA | Yes + MFA | Yes + MFA | [app/api/v1/appointments/[appointmentId]/check-in/route.ts:9–25](../../app/api/v1/appointments/[appointmentId]/check-in/route.ts#L9-L25); assignment/timing not checked. |
| Reception queue/walk-in/cash receipt | No | No unless extra role | Yes + MFA | Yes + MFA | [app/api/v1/reception/cash/route.ts:10–22](../../app/api/v1/reception/cash/route.ts#L10-L22), [app/api/v1/reception/queue/route.ts:9–36](../../app/api/v1/reception/queue/route.ts#L9-L36). |
| Admin fees/staff/branding | No | No | No | Yes + MFA | [app/api/v1/admin/staff/[userId]/status/route.ts:10–52](../../app/api/v1/admin/staff/[userId]/status/route.ts#L10-L52); self/superadmin target restrictions, incomplete hierarchy. |
| Invite admin/superadmin | No | No | No | Superadmin only on create | [src/server/services/invitation-service.ts:16–45](../../src/server/services/invitation-service.ts#L16-L45); resend/revoke routes do not repeat target hierarchy. |
| Own notifications/profile read | Own identity | Own identity | Own identity | Own identity | [app/api/v1/notifications/route.ts:7–31](../../app/api/v1/notifications/route.ts#L7-L31), [app/api/v1/me/profile/route.ts:22–29](../../app/api/v1/me/profile/route.ts#L22-L29); no staff MFA; invited profile read allowed. |

Basic server checks exist; no endpoint relying solely on frontend role hiding was identified. That does not prove absence of horizontal/vertical escalation: the booking request-key replay is an evidenced owner-binding gap, not a UI-only role gate.

## Realistic risk assessment

| Area | Source-supported scenario | Assessment / severity |
|---|---|---|
| Broken access control | Known foreign request UUID returns booking; later caller-owned documents can attach to that booking | High conditional; RM01. No brute-force exploit attempted. |
| Authentication/access control | Password-only ACTIVE staff reads detail/files/notifications without staff assurance | High; RM02. TOTP exists but coverage incomplete. |
| Database configuration | Direct grants/exposed schemas could bypass app policy on missing-RLS tables/status-blind policies | High conditional; RM03. Actual exposure UNKNOWN. |
| Insecure scheduling design | Future off-session booking, caller duration/urgency; inconsistent writer locks and separately deployed exclusion | High integrity; RM04/RM05. Deployed overlap prevention unverified. |
| Financial integrity | Local refund label without refund; known-reference invalid callback poisons pending eSewa attempt; uncertain/multiple attempts | High/conditional; RM06/RM07. No real money used. |
| Transfer integrity | Owned stale/expired offer updates separate records/fee/queue inconsistently | High; RM08. Not proven cross-patient transfer. |
| Session/cache misconfiguration | Refresh response privacy headers dropped; leak requires caching intermediary | High conditional; RM09. No demonstrated cache leak. |
| Content/browser risks | Unscanned files, missing CSP/common CSRF/rate controls | Medium or context-dependent; RM10/RM11. No proven application-origin XSS, SQL injection or SSRF exploit. |

Server eSewa status endpoint comes from configuration, not arbitrary patient URL ([src/server/services/payment-service.ts:188–207](../../src/server/services/payment-service.ts#L188-L207)); do not label it confirmed SSRF. Lack of CSP or basic PDF checking likewise does not establish an XSS exploit.

## Recommendations and verification boundary

**RECOMMENDED / PLANNED:** preserve working parameterization/encoding, central action/owner/MFA policy, restricted roles/grants and complete exposed-table RLS, session-header propagation/no-store baseline, CSRF/origin/CSP/rate controls, approved-only file release and durable payment/refund reconciliation. These proposals are specified in [RM01–RM13](../02-production-remediation-plan.md); none was applied here.

**FUTURE ENHANCEMENTS:** enterprise SSO when justified by institutional identity lifecycle; Redis only for measured public-cache/quota need; HttpOnly BFF only with deliberate browser-auth redesign. Existing TOTP should be completed rather than reintroduced. Microservices would not solve these invariants.

Required proof includes direct two-user/role/AAL API and Data API tests, real sandbox signature/replay/refund evidence, installed catalog/grants, two-session cache tests, browser encoding/CSRF/header checks and safe file tests. [AT01–AT38](../04-test-acceptance-criteria.md) are planned; **none is a current PASS**.

