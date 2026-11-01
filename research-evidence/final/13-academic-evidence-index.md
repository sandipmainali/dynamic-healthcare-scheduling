# Academic evidence index

This maps **potential thesis/report structure** to actual evidence and missing work. It is not a bibliography, empirical result set or a prescribed university template. Use [README classifications](README.md) and cite the examined commit/date in any extracted chapter.

## Chapter and claim traceability

| Potential chapter/section | Package artifact | Exact implementation evidence | Diagram/test/evidence needed |
|---|---|---|---|
| Introduction / domain and project scope | [Overview](01-project-overview.md) | [app/api/v1/appointments/route.ts:14–67](../../app/api/v1/appointments/route.ts#L14-L67), [src/server/services/reception-service.ts:14–99](../../src/server/services/reception-service.ts#L14-L99) | D03 use-case; external domain literature/user need evidence not supplied. No claim of real deployment/users. |
| Objectives / requirement boundaries | [Requirements](02-requirements.md) FR01–FR22/NFR01–NFR14 | Guards, booking/payment/availability references in each row | Stakeholder-approved criteria/policy, not reverse-engineered code alone. |
| Methodology / evidence collection | [README](README.md), [quality/history](08-testing-and-quality.md) | Recorded Git commit/status and source/test/SQL inspection; original audit and plan links | Separate static audit method from future runtime/user-study method. No fabricated participants. |
| System analysis / users/use cases | [Overview](01-project-overview.md), [security](05-security-design.md) | [src/server/auth/require-user.ts:61–98](../../src/server/auth/require-user.ts#L61-L98), [app/api/v1/doctors/[doctorId]/status/route.ts:10–55](../../app/api/v1/doctors/[doctorId]/status/route.ts#L10-L55) | D03 plus role/AAL/owner matrix and synthetic SS01–SS06; negative authorization tests missing. |
| Architecture / module boundaries | [Architecture](03-architecture.md) | [src/server/db.ts:1–15](../../src/server/db.ts#L1-L15), [app/(clinic)/appointments/[appointmentId]/page.tsx:22–43](../../app/(clinic)/appointments/[appointmentId]/page.tsx#L22-L43), [src/lib/api.ts:1–14](../../src/lib/api.ts#L1-L14) | D01 architecture, D04 classes; no separate microservice/deployment claim. |
| Database / table structures and relationships | [Database](04-database-design.md) | [prisma/schema.prisma:151–722](../../prisma/schema.prisma#L151-L722), all model-level references in dictionary | D02 complete declared-FK ER, migration/catalog/FK/index evidence still needed. |
| Database / normalization | [Database normalization](04-database-design.md) | Required/composite keys, JSON/snapshots, ConsultationNote unique appointmentId | Approved attribute dictionary/all candidate keys/FDs and synthetic anomalies. Whole-schema 3NF remains UNKNOWN. |
| Integrity / concurrent scheduling | [Workflows](06-workflow-and-algorithms.md), [security](05-security-design.md) | [src/server/services/booking-service.ts:62–245](../../src/server/services/booking-service.ts#L62-L245), [prisma/sql/postgres_integrity.sql:47–96](../../prisma/sql/postgres_integrity.sql#L47-L96) | D06, AT14/15/33 with installed SQL and distinct-patient processes; not merely one promise test. |
| Authentication / registration / TOTP | [Security](05-security-design.md), [workflows](06-workflow-and-algorithms.md) | [src/components/auth-form.tsx:71–110](../../src/components/auth-form.tsx#L71-L110), [src/components/auth/mfa-flow.tsx:55–95](../../src/components/auth/mfa-flow.tsx#L55-L95), [src/server/auth/mfa.ts:31–56](../../src/server/auth/mfa.ts#L31-L56) | D05, SS01/SS02; actual provider/secret/replay/recovery/cookie tests AT07–AT09 missing. |
| Authorization / RLS / privacy | [Security](05-security-design.md) | [supabase/migrations/20260904080626_auth_profiles_rls.sql:55–144](../../supabase/migrations/20260904080626_auth_profiles_rls.sql#L55-L144), [src/server/auth/require-user.ts:14–98](../../src/server/auth/require-user.ts#L14-L98) | Direct JWT Data API/runtime role tests, grant catalog and denied-owner/MFA cases; source role checks do not prove universal protection. |
| Security / OWASP/browser/caching | [Security](05-security-design.md) | [next.config.ts:3–16](../../next.config.ts#L3-L16), [src/lib/supabase/middleware.ts:10–17](../../src/lib/supabase/middleware.ts#L10-L17), [node_modules/@supabase/ssr/src/types.ts:32–59](../../node_modules/@supabase/ssr/src/types.ts#L32-L59) | AT23–AT29/31; no confirmed SQL injection/XSS/cache leak claim. |
| Scheduling algorithm | [Workflows](06-workflow-and-algorithms.md) | [src/server/services/availability-service.ts:32–140](../../src/server/services/availability-service.ts#L32-L140), [src/server/services/weekly-template-service.ts:47–98](../../src/server/services/weekly-template-service.ts#L47-L98) | Named validation/template/time tests in quality file, actual timezone/booking regression unrun; D06/SS03–SS04. |
| Duration/queue/waitlist | [Workflows](06-workflow-and-algorithms.md) | [src/server/services/duration-estimator.ts:22–50](../../src/server/services/duration-estimator.ts#L22-L50), [src/server/services/waitlist-service.ts:15–27](../../src/server/services/waitlist-service.ts#L15-L27), [src/server/services/waitlist-service.ts:195–408](../../src/server/services/waitlist-service.ts#L195-L408) | Helper tests defined, waitlist/concurrency/fairness AT15/21; no ML accuracy/clinical prioritization result. |
| Payment / cancellation / refund | [Workflows](06-workflow-and-algorithms.md), [limitations](12-limitations-and-future-work.md) | [src/server/services/payment-service.ts:119–224](../../src/server/services/payment-service.ts#L119-L224), [src/server/services/payment-service.ts:253–390](../../src/server/services/payment-service.ts#L253-L390), [src/server/services/booking-service.ts:405–462](../../src/server/services/booking-service.ts#L405-L462) | D07–D09, mocked payment tests versus real sandbox AT16–AT22; refund execution absent. |
| Clinical notes/files | [Database](04-database-design.md), [security](05-security-design.md) | [src/server/services/consultation-note-service.ts:8–127](../../src/server/services/consultation-note-service.ts#L8-L127), [src/server/services/medical-document-service.ts:148–278](../../src/server/services/medical-document-service.ts#L148-L278) | SS07–SS08, medical mock tests, real ownership/scan/quota/version tests absent. |
| Implementation / framework choices | [Technology](10-technology-stack.md), [architecture](03-architecture.md) | package-lock line references, actual imports/config | Locked/installed version table; original selection rationale UNKNOWN unless documented. |
| Installation / reproducibility | [Setup](11-installation-and-environment.md) | [package.json:5–25](../../package.json#L5-L25), [prisma.config.ts:4–12](../../prisma.config.ts#L4-L12), [Dockerfile:1–32](../../Dockerfile#L1-L32) | Isolated successful setup/build/config/migration manifest still required; no real values. |
| Testing / results / regression history | [Quality](08-testing-and-quality.md) | 80 unit and four integration declaration references; CI [.github/workflows/ci-cd.yml:41–47](../../.github/workflows/ci-cd.yml#L41-L47) | Actual result logs by new implementation commit; NOT RUN is not PASS. |
| Performance / evaluation | [Performance](09-performance-evaluation.md) | Workload hooks/fan-out source only | Fill blank manifests/tables with real isolated measurements and failures; baseline/repetition/uncertainty needed. |
| Discussion / limitations / future work | [Limitations](12-limitations-and-future-work.md) | Source-linked RM mapping and absent capabilities | Clearly separate mandatory repairs, conditional risks, unknown operations and optional technologies. |
| Conclusion / justified contribution | [README](README.md), [overview](01-project-overview.md), [limitations](12-limitations-and-future-work.md) | Implemented code/supplied SQL at exact commit | Claim implementation/analysis contribution only; no production, clinical, user-study, performance or compliance conclusion without evidence. |

## Diagram index

All sources are editable in [07-uml-and-diagrams.md](07-uml-and-diagrams.md).

| ID | Diagram | Actual scope / qualification |
|---|---|---|
| D01 | System architecture | Existing client/server/service/Prisma/external calls; not live topology |
| D02 | ER | All 27 Prisma models and declared FK relationships; unmapped generic IDs deliberately omitted |
| D03 | Use-case approximation | Flowchart UML-like notation; security matrix is authoritative for detailed permissions |
| D04 | Class | Selected real service classes/methods/dependencies; no invented inheritance |
| D05 | Registration/auth | Provider/SQL installation conditional and basic-guard MFA exception |
| D06 | Booking | Actual replay/transaction/attachment gap |
| D07 | Stripe | Current attempt/webhook settlement including metadata recovery |
| D08 | eSewa | Actual invalid-signature state mutation / duplicate shortcut |
| D09 | Cancellation | Local refund labels without provider refund execution |

No rendered diagram exports are claimed. Record renderer/version and visually validate before a paper uses exports.

## Missing screenshot evidence plan

**All screenshots below are NOT CAPTURED.** Suggested filenames are future artifacts, not existing links. Use synthetic accounts/documents and redact tokens, QR/manual secrets, names/identifiers and provider details. Screenshots demonstrate UI state only, not SQL/RLS/security enforcement.

| ID / proposed artifact | Screen / required state | What it could support |
|---|---|---|
| SS01 — screenshots/SS01-auth.png | Synthetic signup/login/verification error and success states | UI/auth flow, not provider policy efficacy |
| SS02 — screenshots/SS02-mfa.png | Challenge UI only; never enrollment secret/QR | Existing TOTP UI, not universal enforcement |
| SS03 — screenshots/SS03-discovery.png | Public synthetic department/doctor/date selection | Discovery scope and public DTO review |
| SS04 — screenshots/SS04-booking.png | Advisory slots/review/HELD server state | Wizard flow and actual hold status |
| SS05 — screenshots/SS05-cash.png | Cash reservation vs desk receipt | Detect current false-confirmation wording; not proof of received money |
| SS06 — screenshots/SS06-staff-queue.png | Synthetic doctor/reception queue/check-in | Role-specific UI plus independent API tests |
| SS07 — screenshots/SS07-note.png | Synthetic finalized patient projection, no private content | Published-note rendering, not CAS/revision integrity |
| SS08 — screenshots/SS08-document.png | Synthetic approved/unscanned/rejected state without content | Actual file-status UI and known scan gap |
| SS09 — screenshots/SS09-waitlist.png | Offer/expiry/earlier movement state | Waitlist workflow, not fairness benefit |
| SS10 — screenshots/SS10-admin.png | Synthetic fee/staff/invitation settings | Admin scope, not licensed identity validation |
| SS11 — screenshots/SS11-errors.png | Generic validation/MFA/ownership denial without data | Error accessibility/handling |
| SS12 — screenshots/SS12-responsive.png | Keyboard focus/narrow viewport/zoom | Manual accessibility observations, not blanket WCAG conformance |

## Claim-to-result ledger for later completion

| Claim | Source commit / implementation | Test or measurement ID | Run environment/date | Preserved output | Result / uncertainty | Permissible wording |
|---|---|---|---|---|---|---|
| | | | | | | |

Do not fill with projected PASS or invented measurements. Preserve original audits and append dated corrected-state evidence only when a source change and relevant regression output exist. Unexecuted tests, unknown provider/database settings and missing screenshots remain visible gaps.

## Remaining human inputs

Approved requirements/policy, real destination/privilege/installed catalog evidence, safe synthetic fixture harness, actual execution logs and performance targets/results, accessibility/user-study protocol if proposed, privacy/retention and finance decisions. No chapter should present those as completed because documentation is comprehensive.

