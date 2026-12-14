# Security and testing matrix

Evidence date: 2026-10-29 (Asia/Katmandu); branch `v1`; HEAD `60a23510395aee3bc7b3c80818ea002736eab06e`, with pre-existing working-tree changes. Product checks in this matrix are **NOT RUN**. Source-level observations are not penetration-test, compliance or production assurances.

Classification shorthand follows [implementation-evidence.md](implementation-evidence.md): **V** = IMPLEMENTED AND VERIFIED (static definitions only), **U** = IMPLEMENTED BUT NOT TESTED, **P** = PARTIALLY IMPLEMENTED, **L** = PLANNED, **N** = NOT FOUND.

## Implemented controls versus evidence gaps

| Control / boundary | Class | Direct evidence | Existing test evidence and explicit unknown |
| --- | --- | --- | --- |
| Authenticated application user and active account | U | `src/server/auth/require-user.ts:14–47`, loadSessionUser | No route/session integration test found; provider settings and revocation behavior unknown |
| Verified patient identity/role | U | `src/server/auth/require-user.ts:61–78`, requirePatientContext | Real signup/verification and negative role matrix untested |
| Staff role/MFA gate | U | `src/server/auth/require-user.ts:81–98`; `mfa.ts:31–56` | Helper tests do not exercise real assurance levels or every staff route |
| MFA coverage | P | `app/api/v1/appointments/[appointmentId]/route.ts:10–26`; `documents/[documentId]/view/route.ts:11–17` use requireUserContext | Authorized staff reads can reach these code paths without the staff MFA gate; runtime reproduction not performed |
| Trusted browser token | U | `src/server/auth/mfa-policy.ts:4–31`; `trusted-device.ts:10–47`; `app/api/v1/auth/trusted-device/route.ts:9–27` | Hash/expiry helpers tested in definitions only; real cookie flags, issuance, revocation and concurrency unknown |
| Object ownership / assigned doctor | P | Cancel route `app/api/v1/appointments/[appointmentId]/cancel/route.ts:38–40`; note service `src/server/services/consultation-note-service.ts:26–32`; check-in route `app/api/v1/appointments/[appointmentId]/check-in/route.ts:11–24` | Ownership checks exist in named paths, but check-in permits any DOCTOR role without assignment check; approved policy unknown |
| Appointment-details data minimization | P | `app/api/v1/appointments/[appointmentId]/route.ts:12–45` includes and returns payments/history/offers | Response-field authorization and provider-payload sensitivity untested; no actual records inspected |
| Booking request validation | P | `src/server/validation/appointment.ts:4–14`; `booking-service.ts:62–245` | Schema tests exist; recurring-rule enforcement absent; clinical priority/duration are client inputs |
| Idempotency and replay scope | P | `booking-service.ts:67–68`; `payment-service.ts:281–306` | Booking replay lacks patient/payload equality; no cross-account or concurrent replay test found |
| Overlap prevention | P | `booking-service.ts:65–70,239–245`; `prisma/sql/postgres_integrity.sql:47–52` | Four conditional integration cases exist but were not run; supplemental SQL application and all-writer invariants unknown |
| Payment callback authenticity | U | `payment-service.ts:177–225,355–390`; Stripe route `app/api/v1/payments/webhooks/stripe/route.ts:8–13` | Stripe constructEvent is mocked at `tests/unit/payment-service.test.ts:14–33`; real signatures/provider responses untested |
| Stored payment price and settlement matching | U | `payment-service.ts:264–305,382–387,441–446` | Mocked price/mismatch tests exist; provider settlement, duplicate attempts and race outcomes unknown |
| Refund execution and financial truth | P | `booking-service.ts:412–428`; `doctor-status-service.ts:352–358` | Local refund labels exist without demonstrated provider execution; no reconciliation/refund integration test found |
| RLS and database privilege isolation | P | `supabase/migrations/20260826_auth_profiles_rls.sql:55–144`; note/document migrations | Partial SQL coverage found at audit time; deployed policies, grants and Prisma role bypass behavior unknown |
| Medical-document access | U | `medical-document-service.ts:6–20,56–92,143–160`; view route `app/api/v1/documents/[documentId]/view/route.ts:18–20` | Signature/size checks and signed URL exist; storage policies, malicious-file handling and cross-account access untested |
| Private consultation notes | U | `consultation-note-service.ts:8–21,111–127` | Patient projection omits privateNotes and filters FINALIZED; direct-database isolation and API/browser leakage untested |
| Cron secret | U | `src/server/auth/cron.ts:3–17`; jobs use it, e.g. `app/api/v1/jobs/expire-holds/route.ts:10–15` | Three test definitions cover selected cases; scheduler configuration/secret presence/actual runs unknown |
| Redirect validation | U | `src/server/auth/redirect.ts:1–3`; `app/auth/callback/route.ts:5–16` | Redirect helper cases exist; full callback/recovery lifecycle untested |
| Security response headers | V | `next.config.ts:3–18`, securityHeaders/headers | Configuration presence verified; actual deployed response headers unknown |
| Explicit application mutation-origin/CSRF checks, rate limiter, CSP | N | Targeted searches of `app/api`, `src`, `middleware.ts`, `next.config.ts` found no such explicit controls in reviewed paths | Framework, identity-provider, browser and hosting protections unknown; absence of an explicit control is not proof of exploitability |
| Error response sanitization / log privacy | P | `src/server/http.ts:8–17`, jsonError | Generic unknown-error responses exist, but raw errors are logged; malformed JSON/Prisma errors may become 500; redaction and operational access unknown |
| Durable notification delivery | P | `outbox-service.ts:10–36`, processPending | No transport acknowledgment, retry/dead-letter processing in this method; SENT is local bookkeeping |
| Accessibility | P | `auth/fields.tsx:11–19,81–83`; `modal.tsx:28–62`; `portal-shell.tsx:154–217`; `app/globals.css:25–52` | Reset-password fields lack explicit labels (`app/reset-password/page.tsx:118–119`); no executed keyboard, screen-reader or automated conformance test |
| Learned model validation | L | `duration-estimator.ts:31–43`; `booking-service.ts:209–216` | Deterministic heuristic exists; training, held-out validation, confidence calibration and clinical benefit not established |
| Performance or clinical effectiveness | N | No supporting evaluated results in inspected tests/scripts | Latency, throughput, utilization, waiting-time reduction, safety and user-study outcomes unknown |

Service filenames without prefixes in the table are under `src/server/services/`; auth/UI shorthand denotes the corresponding `src/server/auth/` or `src/components/` path.

## Existing automation, not execution results

The 12 unit-test files declare 67 cases; [implementation-evidence.md](implementation-evidence.md#test-definition-inventory) lists each file and count. The four booking integration declarations are in [booking-service.test.ts](../tests/integration/booking-service.test.ts), lines 24–58. They mutate data, depend on fixed fixtures, and some depend on an earlier case's booking. Their conditional database-variable check is not an isolation guarantee.

[vitest.config.ts](../vitest.config.ts), lines 4–9, includes all test files and disables file parallelism. Therefore the broad package test command can include database-writing integration tests. [ci-cd.yml](../.github/workflows/ci-cd.yml), lines 41–47, configures lint, typecheck, schema validation, database preparation and unit tests only. No remote CI results were retrieved.

[api-smoke.ts](../scripts/api-smoke.ts), lines 3–64,66–89, has six HTTP checks against a configurable base server; it is not a full authenticated workflow/security harness. Historical results in [TEST_COVERAGE.md](../docs/testing/TEST_COVERAGE.md), lines 3–13, concern another commit and must remain historical.

## Human verification still needed

Confirm intended role/assignment and clinical-priority policies; session/MFA/password/recovery enforcement at the identity provider; database/storage privileges and applied SQL; provider test-mode behavior and refund accounting; actual scheduler operation; response headers/log privacy; and accessibility across full patient/staff journeys. Compliance, retention and clinical-safety approval require appropriate human owners and evidence beyond source inspection.
