# Testing, quality and development evidence

## Result status

**All application checks in this documentation exercise: NOT RUN.** No current lint/typecheck/build/unit/integration/browser/security/benchmark success or failure output was supplied or generated. No feature is marked TESTED based solely on test source, Git subject, CI YAML or an existing .next folder.

Static counts: 15 unit files / 80 named unit cases, one integration file / four cases, six smoke-check definitions. These are source counts, not 84 passing tests, coverage percentage or real-user evaluation. [Performance evidence](09-performance-evaluation.md) is empty by design.

| Check | Defined location | Current result |
|---|---|---|
| ESLint | [package.json:9–10](../../package.json#L9-L10), [eslint.config.mjs:1–18](../../eslint.config.mjs#L1-L18) | NOT RUN; current success UNKNOWN |
| TypeScript strict/noEmit | [package.json:10](../../package.json#L10), [tsconfig.json:1–34](../../tsconfig.json#L1-L34) | NOT RUN |
| Next production build/container | [package.json:7](../../package.json#L7), [Dockerfile:13–32](../../Dockerfile#L13-L32) | NOT RUN |
| Prisma validation / migration / integrity | [.github/workflows/ci-cd.yml:44–46](../../.github/workflows/ci-cd.yml#L44-L46) | NOT RUN; installed DB/catalog UNKNOWN |
| Unit suite | [vitest.config.ts:4–15](../../vitest.config.ts#L4-L15), files below | NOT RUN |
| Four integration cases | [tests/integration/booking-service.test.ts:1–60](../../tests/integration/booking-service.test.ts#L1-L60) | NOT RUN; unsafe target gate remains |
| Six HTTP smoke checks | [scripts/api-smoke.ts:7–89](../../scripts/api-smoke.ts#L7-L89) | NOT RUN |
| Browser E2E / accessibility / RLS / provider / load | No complete authored harness found | NOT IMPLEMENTED as comprehensive suites / NOT RUN |
| Planned AT01–AT38 | [Acceptance specification](../04-test-acceptance-criteria.md) | All NOT RUN, not current repository tests |
| Documentation link/range/file-integrity QA | This package's generation checks | Separate static artifact QA; never counted as application verification |

## Actual named unit cases

Each test name links to its declaration. All entries are **DEFINED, NOT RUN**. Inspect assertions/mocks before using a test to support a claim.

### tests/unit/auth-redirect.test.ts — 2 cases

| Actual test name | Declaration |
|---|---|
| allows internal paths | [tests/unit/auth-redirect.test.ts:5](../../tests/unit/auth-redirect.test.ts#L5) |
| rejects external and protocol-relative URLs | [tests/unit/auth-redirect.test.ts:9](../../tests/unit/auth-redirect.test.ts#L9) |

### tests/unit/availability-validation.test.ts — 3 cases

| Actual test name | Declaration |
|---|---|
| accepts a valid availability rule | [tests/unit/availability-validation.test.ts:13](../../tests/unit/availability-validation.test.ts#L13) |
| rejects invalid times and reversed ranges | [tests/unit/availability-validation.test.ts:17](../../tests/unit/availability-validation.test.ts#L17) |
| rejects an effective end date before the start date | [tests/unit/availability-validation.test.ts:24](../../tests/unit/availability-validation.test.ts#L24) |

### tests/unit/availability-week-validation.test.ts — 10 cases

| Actual test name | Declaration |
|---|---|
| accepts a valid day template with a lunch break | [tests/unit/availability-week-validation.test.ts:13](../../tests/unit/availability-week-validation.test.ts#L13) |
| rejects an end time before the start time | [tests/unit/availability-week-validation.test.ts:17](../../tests/unit/availability-week-validation.test.ts#L17) |
| rejects an inverted break window | [tests/unit/availability-week-validation.test.ts:21](../../tests/unit/availability-week-validation.test.ts#L21) |
| rejects a slot interval outside the allowed range | [tests/unit/availability-week-validation.test.ts:25](../../tests/unit/availability-week-validation.test.ts#L25) |
| defaults to no breaks when omitted | [tests/unit/availability-week-validation.test.ts:30](../../tests/unit/availability-week-validation.test.ts#L30) |
| requires a boolean active flag | [tests/unit/availability-week-validation.test.ts:39](../../tests/unit/availability-week-validation.test.ts#L39) |
| requires at least one target day between 0 and 6 | [tests/unit/availability-week-validation.test.ts:46](../../tests/unit/availability-week-validation.test.ts#L46) |
| accepts a valid one-off leave block | [tests/unit/availability-week-validation.test.ts:54](../../tests/unit/availability-week-validation.test.ts#L54) |
| rejects an end time on or before the start time | [tests/unit/availability-week-validation.test.ts:65](../../tests/unit/availability-week-validation.test.ts#L65) |
| rejects an unknown block kind | [tests/unit/availability-week-validation.test.ts:75](../../tests/unit/availability-week-validation.test.ts#L75) |

### tests/unit/cron-auth.test.ts — 3 cases

| Actual test name | Declaration |
|---|---|
| fails closed when production has no cron secret | [tests/unit/cron-auth.test.ts:13](../../tests/unit/cron-auth.test.ts#L13) |
| accepts the configured production secret | [tests/unit/cron-auth.test.ts:22](../../tests/unit/cron-auth.test.ts#L22) |
| accepts Vercel's bearer authorization header | [tests/unit/cron-auth.test.ts:29](../../tests/unit/cron-auth.test.ts#L29) |

### tests/unit/duration-estimator.test.ts — 2 cases

| Actual test name | Declaration |
|---|---|
| lengthens new visits and older patients | [tests/unit/duration-estimator.test.ts:7](../../tests/unit/duration-estimator.test.ts#L7) |
| ranks emergency above routine | [tests/unit/duration-estimator.test.ts:25](../../tests/unit/duration-estimator.test.ts#L25) |

### tests/unit/earlier-slot.test.ts — 4 cases

| Actual test name | Declaration |
|---|---|
| chooses the earliest available slot before the current appointment | [tests/unit/earlier-slot.test.ts:13](../../tests/unit/earlier-slot.test.ts#L13) |
| does not offer slots inside the minimum notice window | [tests/unit/earlier-slot.test.ts:26](../../tests/unit/earlier-slot.test.ts#L26) |
| does not offer the same or a later appointment time | [tests/unit/earlier-slot.test.ts:31](../../tests/unit/earlier-slot.test.ts#L31) |
| skips a previously declined or expired offer | [tests/unit/earlier-slot.test.ts:40](../../tests/unit/earlier-slot.test.ts#L40) |

### tests/unit/medical-document-security.test.ts — 6 cases

| Actual test name | Declaration |
|---|---|
| accepts only structurally valid PDF, JPEG, and PNG files | [tests/unit/medical-document-security.test.ts:56](../../tests/unit/medical-document-security.test.ts#L56) |
| stores structurally valid files privately and labels them as not malware-scanned | [tests/unit/medical-document-security.test.ts:65](../../tests/unit/medical-document-security.test.ts#L65) |
| fails closed if the permanent bucket is public | [tests/unit/medical-document-security.test.ts:85](../../tests/unit/medical-document-security.test.ts#L85) |
| allows inline viewing and confirmed downloads through separate private URLs | [tests/unit/medical-document-security.test.ts:101](../../tests/unit/medical-document-security.test.ts#L101) |
| does not issue URLs for documents that remain rejected | [tests/unit/medical-document-security.test.ts:132](../../tests/unit/medical-document-security.test.ts#L132) |
| rejects uploads larger than the per-file limit before storage | [tests/unit/medical-document-security.test.ts:144](../../tests/unit/medical-document-security.test.ts#L144) |

### tests/unit/patient-payment-summary.test.ts — 3 cases

| Actual test name | Declaration |
|---|---|
| does not count an appointment whose full fee is paid | [tests/unit/patient-payment-summary.test.ts:5](../../tests/unit/patient-payment-summary.test.ts#L5) |
| counts an unpaid balance after partial payment | [tests/unit/patient-payment-summary.test.ts:14](../../tests/unit/patient-payment-summary.test.ts#L14) |
| counts only unexpired held/pending appointments with a remaining balance | [tests/unit/patient-payment-summary.test.ts:23](../../tests/unit/patient-payment-summary.test.ts#L23) |

### tests/unit/patient-profile-validation.test.ts — 7 cases

| Actual test name | Declaration |
|---|---|
| accepts an optional reason and symptoms | [tests/unit/patient-profile-validation.test.ts:12](../../tests/unit/patient-profile-validation.test.ts#L12) |
| rejects symptoms longer than 2000 characters | [tests/unit/patient-profile-validation.test.ts:17](../../tests/unit/patient-profile-validation.test.ts#L17) |
| works without symptoms or reason at all | [tests/unit/patient-profile-validation.test.ts:22](../../tests/unit/patient-profile-validation.test.ts#L22) |
| accepts a fully populated profile | [tests/unit/patient-profile-validation.test.ts:28](../../tests/unit/patient-profile-validation.test.ts#L28) |
| accepts an empty object (all fields optional) | [tests/unit/patient-profile-validation.test.ts:51](../../tests/unit/patient-profile-validation.test.ts#L51) |
| rejects an allergies field longer than 2000 characters | [tests/unit/patient-profile-validation.test.ts:55](../../tests/unit/patient-profile-validation.test.ts#L55) |
| requires country code and exactly ten national digits for phone fields | [tests/unit/patient-profile-validation.test.ts:59](../../tests/unit/patient-profile-validation.test.ts#L59) |

### tests/unit/payment-service.test.ts — 9 cases

| Actual test name | Declaration |
|---|---|
| does not confirm an unpaid completed Checkout Session | [tests/unit/payment-service.test.ts:38](../../tests/unit/payment-service.test.ts#L38) |
| confirms only a paid Session whose amount, currency, and appointment all match | [tests/unit/payment-service.test.ts:50](../../tests/unit/payment-service.test.ts#L50) |
| rejects a paid event with a mismatched amount before it can confirm an appointment | [tests/unit/payment-service.test.ts:64](../../tests/unit/payment-service.test.ts#L64) |
| confirms the appointment when Stripe reports the session as paid | [tests/unit/payment-service.test.ts:97](../../tests/unit/payment-service.test.ts#L97) |
| does not confirm while the session is unpaid | [tests/unit/payment-service.test.ts:103](../../tests/unit/payment-service.test.ts#L103) |
| uses the appointment fee from the database and returns only the Checkout client secret | [tests/unit/payment-service.test.ts:111](../../tests/unit/payment-service.test.ts#L111) |
| extends a cash reservation through the clinic grace period and leaves payment pending | [tests/unit/payment-service.test.ts:190](../../tests/unit/payment-service.test.ts#L190) |
| does not start a cash reservation while an online payment is unsettled | [tests/unit/payment-service.test.ts:214](../../tests/unit/payment-service.test.ts#L214) |
| rejects a cash reservation after its current hold has expired | [tests/unit/payment-service.test.ts:225](../../tests/unit/payment-service.test.ts#L225) |

### tests/unit/profile-navigation.test.ts — 4 cases

| Actual test name | Declaration |
|---|---|
| returns receptionists to their reception dashboard | [tests/unit/profile-navigation.test.ts:5](../../tests/unit/profile-navigation.test.ts#L5) |
| prefers admin workspace for accounts that also have a reception role | [tests/unit/profile-navigation.test.ts:9](../../tests/unit/profile-navigation.test.ts#L9) |
| returns doctors to the doctor dashboard | [tests/unit/profile-navigation.test.ts:13](../../tests/unit/profile-navigation.test.ts#L13) |
| uses the patient dashboard when no staff role is present | [tests/unit/profile-navigation.test.ts:17](../../tests/unit/profile-navigation.test.ts#L17) |

### tests/unit/trusted-device-and-branding.test.ts — 10 cases

| Actual test name | Declaration |
|---|---|
| accepts a TOTP verification inside 24h | [tests/unit/trusted-device-and-branding.test.ts:10](../../tests/unit/trusted-device-and-branding.test.ts#L10) |
| rejects a TOTP verification older than 24h | [tests/unit/trusted-device-and-branding.test.ts:13](../../tests/unit/trusted-device-and-branding.test.ts#L13) |
| uses the most recent verification | [tests/unit/trusted-device-and-branding.test.ts:16](../../tests/unit/trusted-device-and-branding.test.ts#L16) |
| rejects sessions without TOTP | [tests/unit/trusted-device-and-branding.test.ts:19](../../tests/unit/trusted-device-and-branding.test.ts#L19) |
| defers to aal2 when only bare method names are available | [tests/unit/trusted-device-and-branding.test.ts:23](../../tests/unit/trusted-device-and-branding.test.ts#L23) |
| generates unique high-entropy tokens and stores only a stable hash | [tests/unit/trusted-device-and-branding.test.ts:29](../../tests/unit/trusted-device-and-branding.test.ts#L29) |
| expires exactly 24h after issue | [tests/unit/trusted-device-and-branding.test.ts:37](../../tests/unit/trusted-device-and-branding.test.ts#L37) |
| recognises JPEG, PNG and WebP by signature, not by name | [tests/unit/trusted-device-and-branding.test.ts:43](../../tests/unit/trusted-device-and-branding.test.ts#L43) |
| rejects SVG, HTML and other content | [tests/unit/trusted-device-and-branding.test.ts:48](../../tests/unit/trusted-device-and-branding.test.ts#L48) |
| rejects backslash tricks | [tests/unit/trusted-device-and-branding.test.ts:55](../../tests/unit/trusted-device-and-branding.test.ts#L55) |

### tests/unit/waitlist-validation.test.ts — 2 cases

| Actual test name | Declaration |
|---|---|
| does not allow patients to self-assign clinical urgency | [tests/unit/waitlist-validation.test.ts:12](../../tests/unit/waitlist-validation.test.ts#L12) |
| accepts an earlier-time request linked to an upcoming appointment | [tests/unit/waitlist-validation.test.ts:17](../../tests/unit/waitlist-validation.test.ts#L17) |

### tests/unit/wall-time.test.ts — 4 cases

| Actual test name | Declaration |
|---|---|
| returns UTC midnight boundaries for a UTC timezone | [tests/unit/wall-time.test.ts:5](../../tests/unit/wall-time.test.ts#L5) |
| shifts the day boundary for a non-UTC clinic timezone (Asia/Kathmandu, UTC+5:45) | [tests/unit/wall-time.test.ts:12](../../tests/unit/wall-time.test.ts#L12) |
| places two instants on the same local day inside the same range | [tests/unit/wall-time.test.ts:20](../../tests/unit/wall-time.test.ts#L20) |
| places an instant on the next local day outside the range | [tests/unit/wall-time.test.ts:27](../../tests/unit/wall-time.test.ts#L27) |

### tests/unit/weekly-template-service.test.ts — 11 cases

| Actual test name | Declaration |
|---|---|
| splits a gross window around a lunch break (9-1 avail, 1-2 break, 2-5 avail) | [tests/unit/weekly-template-service.test.ts:5](../../tests/unit/weekly-template-service.test.ts#L5) |
| returns a single segment when there are no breaks | [tests/unit/weekly-template-service.test.ts:13](../../tests/unit/weekly-template-service.test.ts#L13) |
| supports multiple non-overlapping breaks | [tests/unit/weekly-template-service.test.ts:17](../../tests/unit/weekly-template-service.test.ts#L17) |
| rejects a start time on or after the end time | [tests/unit/weekly-template-service.test.ts:29](../../tests/unit/weekly-template-service.test.ts#L29) |
| rejects a break outside the gross window | [tests/unit/weekly-template-service.test.ts:33](../../tests/unit/weekly-template-service.test.ts#L33) |
| rejects an inverted break | [tests/unit/weekly-template-service.test.ts:38](../../tests/unit/weekly-template-service.test.ts#L38) |
| returns no segments when a break covers the whole day | [tests/unit/weekly-template-service.test.ts:42](../../tests/unit/weekly-template-service.test.ts#L42) |
| is the inverse of computeSegments for a lunch break | [tests/unit/weekly-template-service.test.ts:48](../../tests/unit/weekly-template-service.test.ts#L48) |
| reports no breaks for a single contiguous window | [tests/unit/weekly-template-service.test.ts:57](../../tests/unit/weekly-template-service.test.ts#L57) |
| returns null for an empty (day off) set of rows | [tests/unit/weekly-template-service.test.ts:61](../../tests/unit/weekly-template-service.test.ts#L61) |
| produces 12 twenty-minute slots for a 9-1 window and skips the break entirely | [tests/unit/weekly-template-service.test.ts:67](../../tests/unit/weekly-template-service.test.ts#L67) |

## Actual integration cases

| Test name | Declaration | Limitation |
|---|---|---|
| accepts exactly one concurrent reservation for the same doctor and period | [tests/integration/booking-service.test.ts:32–38](../../tests/integration/booking-service.test.ts#L32-L38) | Same patient/seed IDs; two promise outcomes, not full HTTP/two-patient/all-writer evidence. |
| rejects an appointment overlapping an existing allocation | [tests/integration/booking-service.test.ts:40–44](../../tests/integration/booking-service.test.ts#L40-L44) | Relies on preceding held appointment. |
| rejects a second active booking for the same patient and doctor on the same calendar day | [tests/integration/booking-service.test.ts:46–53](../../tests/integration/booking-service.test.ts#L46-L53) | Explicit dependence on first test's hold. |
| still allows the same patient and doctor to book a different day | [tests/integration/booking-service.test.ts:55–58](../../tests/integration/booking-service.test.ts#L55-L58) | Separate day, not a proof of in-session booking. |

The suite imports Prisma at top level, runs when **any DATABASE_URL exists**, deletes appointment rows in beforeAll and does not fully isolate cases ([tests/integration/booking-service.test.ts:1–29](../../tests/integration/booking-service.test.ts#L1-L29)). Do not run it on an existing/private/production database. A dedicated opt-in, verified destination and owned independent fixtures are **PLANNED RM13**, not implemented. The audit's incidental Q02 past/block-case wording is corrected here; those cases are not in this file.

## Smoke checks and mocking limits

`scripts/api-smoke.ts` defines health, departments, doctors, seeded future availability, seeded recommendations and unauthenticated appointments status checks (lines 9/20/30/40/50/60). Base URL can come from configuration; no local-only guard is enforced. It is not an authorization, concurrency or performance suite.

Payment tests mock Stripe event construction and booking settlement ([tests/unit/payment-service.test.ts:1–35](../../tests/unit/payment-service.test.ts#L1-L35)). Medical-document tests mock storage/DB ([tests/unit/medical-document-security.test.ts:1–25](../../tests/unit/medical-document-security.test.ts#L1-L25)). Trusted-device tests cover pure helpers, not real cookies/enrollment. Thus these definitions cannot prove real signatures, deployed buckets, SQL isolation/RLS, MFA replay or payment reconciliation.

## Development and remediation history

Dates/subjects are from local Git metadata; subjects alone are not passing/fix evidence.

| Record | Recorded history | Evidence/status interpretation |
|---|---|---|
| bdb8cae — 2026-10-16 | CI/production release pipeline and Vercel support subject | Config exists; no verified deployment. |
| dc4c938 — 2026-10-16 | Global/per-doctor fee scopes subject | Current fee schema/service/SQL support it; runtime unverified. |
| 6e518ac — 2026-10-17 | Availability/appointment management subject | Source implementation exists; no inferred performance benefit. |
| 60a2351 — 2026-10-17 | Architecture/readiness audit documents | Historical documentation, not runtime evidence. |
| abf6129 — 2026-10-29 | Waitlist/cash/reception workflows subject | Current services implement these, with defects recorded. |
| c7eba5b — 2026-10-29 | Research evidence/evaluation documents | Earlier seven evidence files preserved; not a result set. |
| 639fe3a — 2026-10-30 | Document validation/private download controls subject | Current HEAD. Diff from c7eba5b adds medical-document test, scan-state migrations and document controls; implementations described below. No recorded successful run. |
| 2026-10-31 original technical audit | [01-technical-audit.md](../01-technical-audit.md) | Static findings; preserved unchanged. |
| 2026-10-31 independent remediation plans | [02 plan](../02-production-remediation-plan.md), [03 architecture](../03-security-architecture-recommendations.md), [04 acceptance](../04-test-acceptance-criteria.md) | Proposed RM01–RM13 and AT01–AT38, no implementation. |
| Conversation proposal: RM13 test isolation | Proposed files/risks/approval request | No explicit selection/approval or branch/source modification evidenced. |
| Current final package | New documentation only at same HEAD | No corrected/remediated runtime state invented. |

The document-security commit is a real source change relative to the earlier research commit: bounded multipart read ([app/api/v1/me/documents/route.ts:11–38](../../app/api/v1/me/documents/route.ts#L11-L38)), private redirect headers ([app/api/v1/documents/[documentId]/view/route.ts:19–22](../../app/api/v1/documents/[documentId]/view/route.ts#L19-L22)), stronger structural file checks and new test definitions ([tests/unit/medical-document-security.test.ts:56–153](../../tests/unit/medical-document-security.test.ts#L56-L153)). These are **implemented, unverified changes**, not a proven malware scanner or passed security fix. Current scan default is NOT_SCANNED, and that state can be served.

No RM item has a new implementation commit or regression PASS. Preserve original-state evidence; corrected-state entries must later record exact diff/commit, test/environment/output and residual gaps.

## Outstanding defects / unexecuted verification

| Current defect group | Evidence pointer | Planned regression / status |
|---|---|---|
| Cross-subject replay/attachment | [src/server/services/booking-service.ts:67–68](../../src/server/services/booking-service.ts#L67-L68), [src/server/services/medical-document-service.ts:238–244](../../src/server/services/medical-document-service.ts#L238-L244) | RM01 / AT04–AT06, AT27 — NOT RUN |
| Incomplete staff MFA / wrong admin signOut argument | [src/server/auth/require-user.ts:49–50](../../src/server/auth/require-user.ts#L49-L50), [app/api/v1/admin/staff/[userId]/status/route.ts:46–51](../../app/api/v1/admin/staff/[userId]/status/route.ts#L46-L51) | RM02 / AT07–AT09 — NOT RUN |
| RLS/grants / deployed integrity uncertainty | [supabase/migrations/20260904080626_auth_profiles_rls.sql:55–144](../../supabase/migrations/20260904080626_auth_profiles_rls.sql#L55-L144), [prisma/sql/postgres_integrity.sql:47–96](../../prisma/sql/postgres_integrity.sql#L47-L96) | RM03/RM05 / AT10–AT15/33 — NOT RUN |
| Schedule/duration/timezone validation | [src/server/services/booking-service.ts:101–186](../../src/server/services/booking-service.ts#L101-L186), [src/server/services/availability-service.ts:32–120](../../src/server/services/availability-service.ts#L32-L120) | RM04 / AT12–AT15 — NOT RUN |
| Payment/refund/transfer truth | [src/server/services/payment-service.ts:210–224](../../src/server/services/payment-service.ts#L210-L224), [src/server/services/booking-service.ts:412–428](../../src/server/services/booking-service.ts#L412-L428), [src/server/services/doctor-status-service.ts:304–372](../../src/server/services/doctor-status-service.ts#L304-L372) | RM06–RM08 / AT16–AT22 — NOT RUN |
| Cache privacy/file content/browser policy | [src/lib/supabase/middleware.ts:10–17](../../src/lib/supabase/middleware.ts#L10-L17), [src/server/services/medical-document-service.ts:247–264](../../src/server/services/medical-document-service.ts#L247-L264), [next.config.ts:3–16](../../next.config.ts#L3-L16) | RM09–RM11 / AT23–AT29/31 — NOT RUN |
| Clinical revisions / jobs / safe CI | [src/server/services/consultation-note-service.ts:61–88](../../src/server/services/consultation-note-service.ts#L61-L88), [src/server/services/outbox-service.ts:10–81](../../src/server/services/outbox-service.ts#L10-L81), [tests/integration/booking-service.test.ts:1–29](../../tests/integration/booking-service.test.ts#L1-L29) | RM12/RM13 / AT30–AT38 — NOT RUN |

“Outstanding failure” here means an evidenced code gap or missing check, not a failed test execution. There are no fabricated failing/passing runtime outputs.

## Quality strategy

Retain current pure validation/time/template tests; add independent per-test DB fixtures and direct negative constraints; exercise role/AAL/owner matrices through HTTP and Data API; use real sandbox signatures/financial reconciliation; coordinate different-patient/all-writer races; add browser accessibility/cache tests and versioned build/restore/load evidence. Do not write tests that simply restate helper implementation or rely only on mocks for security claims.

Source shows strict TS, lint and CI definitions but no proven coverage percentage, current passing build or monitoring reliability. [.github/workflows/ci-cd.yml:41–47](../../.github/workflows/ci-cd.yml#L41-L47), [src/server/http.ts:8–17](../../src/server/http.ts#L8-L17). A mature result bundle needs commit/config/fixture hashes, JUnit/JSON logs, failures, exclusions and policy approval, with secrets/clinical data redacted.

