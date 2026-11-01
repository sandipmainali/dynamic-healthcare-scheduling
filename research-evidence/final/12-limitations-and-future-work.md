# Limitations, recommended remediation and future work

## Current-state boundary

No approved remediation was implemented between the audit/plans and this package. HEAD remains `639fe3a8333569bca56e53c2499cd475785f61e8`; the RM13 first-group proposal did not become an evidenced edit/branch/regression run. Historical code changes and test definitions are preserved in [quality/history](08-testing-and-quality.md).

The project is a source-implemented prototype with meaningful workflows and unverified operational controls. Lack of evidence must not be silently converted to success or failure.

## Confirmed code gaps versus conditional deployment risks

| Area | Current limitation / evidence | Consequence / next work |
|---|---|---|
| Booking replay/document binding | RequestId replay lacks owner/body check, attachment follows commit and lacks target-patient equality: [src/server/services/booking-service.ts:67–68](../../src/server/services/booking-service.ts#L67-L68), [src/server/services/medical-document-service.ts:225–244](../../src/server/services/medical-document-service.ts#L225-L244) | Known-key confidentiality/integrity risk; RM01 authoritative scoped replay/atomic attachment. |
| MFA/identity lifecycle | Existing TOTP but basic-context sensitive reads omit staff MFA; admin signOut receives UUID where SDK expects JWT: [app/api/v1/appointments/[appointmentId]/route.ts:8–26](../../app/api/v1/appointments/[appointmentId]/route.ts#L8-L26), [app/api/v1/admin/staff/[userId]/status/route.ts:46–51](../../app/api/v1/admin/staff/[userId]/status/route.ts#L46-L51) | RM02 centralized action/owner/assurance and supported revocation/recovery; not “add missing TOTP.” |
| DB roles/RLS | Partial source enablement/policies, live grants/BYPASSRLS/exposure uninspected: [supabase/migrations/20260904080626_auth_profiles_rls.sql:55–144](../../supabase/migrations/20260904080626_auth_profiles_rls.sql#L55-L144), [src/server/db.ts:7–15](../../src/server/db.ts#L7-L15) | Conditional exposure, not proven public leak. RM03 catalog/privilege evidence and minimal direct access. |
| Schedule/duration/timezone | Create omits recurring sessions/grid, allows client duration/priority; live weekday/past-date/estimate mismatches: [src/server/services/booking-service.ts:101–186](../../src/server/services/booking-service.ts#L101-L186), [src/server/services/availability-service.ts:32–120](../../src/server/services/availability-service.ts#L32-L120) | RM04 authoritative policy and clinician/operations approval; do not auto-cancel old visits. |
| Concurrency/integrity deployment | Supplemental exclusion/state trigger not verified installed; writers differ and retries incomplete: [prisma/sql/postgres_integrity.sql:47–96](../../prisma/sql/postgres_integrity.sql#L47-L96), [src/server/services/reception-service.ts:102–159](../../src/server/services/reception-service.ts#L102-L159) | RM05 tracked SQL/all-writer protocol and different-patient races. No double-booking-proof claim. |
| Payment attempts/refunds | Invalid eSewa signature changes state; distinct/uncertain attempts incomplete; refunds only local labels: [src/server/services/payment-service.ts:210–224](../../src/server/services/payment-service.ts#L210-L224), [src/server/services/booking-service.ts:412–428](../../src/server/services/booking-service.ts#L412-L428) | RM06/RM07 durable financial truth and explicit pending/refund reconciliation; no real funds touched by audit. |
| Transfer/offboarding | Incomplete offer validation/atomicity/fee/queue reconciliation; started visits filtered out on disable: [src/server/services/doctor-status-service.ts:304–372](../../src/server/services/doctor-status-service.ts#L304-L372), [src/server/services/admin-doctor-service.ts:97–107](../../src/server/services/admin-doctor-service.ts#L97-L107) | RM08 consent/current-state/atomic movement and approved care continuity. |
| Cache/session privacy | SDK header argument discarded; generic response privacy incomplete: [src/lib/supabase/middleware.ts:10–17](../../src/lib/supabase/middleware.ts#L10-L17), [node_modules/@supabase/ssr/src/types.ts:32–59](../../node_modules/@supabase/ssr/src/types.ts#L32-L59) | RM09 header propagation/DTO/private-cache testing; actual cache leak UNKNOWN. |
| File content/lifecycle | Structural checking/private bucket but unscanned serving and quota/attach/delete races: [src/server/services/medical-document-service.ts:148–278](../../src/server/services/medical-document-service.ts#L148-L278) | RM10 quarantine/approved exact object, safe processor/quotas/retention or disable sharing. |
| Browser/abuse controls | No common CSRF/origin/rate/CSP implementation; validation not universal: [next.config.ts:3–16](../../next.config.ts#L3-L16), [app/api/v1/me/profile/route.ts:31–75](../../app/api/v1/me/profile/route.ts#L31-L75) | RM11 bounded resources/validation/origin/CSP; no successful SQL injection/XSS/CSRF exploit claimed. |
| Clinical notes | Version increment without expected-version match; mutable finalized content and ambiguous author/assignee privacy: [src/server/services/consultation-note-service.ts:26–88](../../src/server/services/consultation-note-service.ts#L26-L88) | RM12 CAS/corrections and policy. Not automatically a 3NF violation. |
| Testing/operations | DATABASE_URL-only destructive integration setup; no current test outputs; nominal SENT marking/no dispatch lease: [tests/integration/booking-service.test.ts:1–29](../../tests/integration/booking-service.test.ts#L1-L29), [src/server/services/outbox-service.ts:10–36](../../src/server/services/outbox-service.ts#L10-L36) | RM13 safe harness first, independent regression/CI, honest delivery, monitoring and restores. |
| UI/cash/accessibility | Wizard says confirmed after cash choice; labels/focus/error flows untested: [src/components/booking-wizard.tsx:477–500](../../src/components/booking-wizard.tsx#L477-L500), [app/reset-password/page.tsx:113–124](../../app/reset-password/page.tsx#L113-L124) | Server-state UI and accessible recovery/error flows; no usability/WCAG claim. |

## Unimplemented capabilities

**ABSENT as authored application features:** enterprise OIDC/SAML SSO; OAuth/Google login; recovery-code/break-glass workflow; actual provider-refund executor; malware-scanning gate; external SMS/email dispatch by outbox; trained ML prediction service; video consultation integration. TELEHEALTH/Prediction/Outbox model names or vendor support do not implement these.

**UNKNOWN rather than absent:** deployed encryption/TLS, provider factor-secret/replay/rate policies, backups/PITR, least-privilege actual role, service reliability, dependency advisory status, consent/retention enforcement and legal compliance. Do not infer vendor absence from unavailable settings.

## Mandatory recommended work

RM01–RM13 in [production remediation plan](../02-production-remediation-plan.md) are **RECOMMENDED/PLANNED**; 38 [acceptance cases](../04-test-acceptance-criteria.md) are **NOT RUN**. Retain the existing modular monolith and working parameterization/encoding/TOTP. Resolve source defects or explicitly disable affected capabilities before corresponding production/security claims.

Human decisions are required for clinical urgency/duration/grid/check-in/transfer/note privacy; MFA/trust/recovery; money/refund/late-payment policy; restricted-role/RLS/migration windows; document processing/privacy; legacy repairs/retention; SLO/RPO/RTO and rollout. These are decision dependencies, not implicit implementation authorization.

## Optional future enhancements and justification

| Enhancement | When justified | Dependencies / limitations |
|---|---|---|
| Enterprise SSO | Institution requires managed workforce identity/deprovisioning/conditional access | Actual IdP/protocol and subject/role mapping, verified linking/lifecycle and policy tests; not a substitute for app authorization/MFA. |
| Redis | Measured public cache/shared-quota requirements exceed approved edge/Postgres approach | Availability/eviction/privacy overhead; never replace SQL exclusion or cache clinical records indiscriminately. |
| HttpOnly-only BFF | Explicit threat/policy requirement to remove browser-readable auth tokens | Browser Auth/refresh/CSRF redesign; not setting a cookie flag on the existing SDK flow. |
| Per-user Prisma RLS context | Stronger defense-in-depth requirement beyond server-mediated clinical access | Transaction-local verified claims for every query, pooling/retry leakage tests and complete policies. |
| Learned duration model | Sufficient approved representative data and a defined outcome/evaluation protocol | Data governance, clinical bias/calibration/validation, baseline comparison; current heuristic confidence is not evidence. |
| Teleconsultation | Approved workflow genuinely needs video | Identity/consent/accessibility/provider/privacy policy; current camera/microphone Permissions-Policy denies them. |
| Service decomposition | Measured operational/team boundary merits independent deployment | Distributed state/finance/retry complexity; not needed to correct present transaction defects. |
| Public catalogue caching | Observed read load/freshness requirement | Explicit TTL/dimensions/invalidation/no-session response path, authoritative booking and privacy tests. |

These are **FUTURE ENHANCEMENTS**, not promised features or paper results.

## Research validity limits

- Static source inspection cannot establish installed controls, production deployment, real usage, performance or legal/clinical safety.
- Existing diagrams/docs/comments may be stale; current source wins. Nullable uniqueness/JSON and snapshots need domain FDs before a normal-form proof.
- No real participants, feedback, satisfaction, reduced waiting time, fair triage, scalability improvement or clinical benefit was measured.
- No screenshots, successful build/test logs, threat exploit proof, dependency scan, capacity experiment or restore evidence were collected.
- Test definitions and mocks are not implementation verification; performance samples/uncertainty tables remain empty.

A future paper should report negative/failed results, exclusions and policy uncertainties as well as successes. Version evidence after changes and preserve original-state records instead of rewriting history.

