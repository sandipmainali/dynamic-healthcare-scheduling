# Implementation evidence register

Evidence date: 2026-10-29 (Asia/Katmandu). Branch `v1`; HEAD `60a23510395aee3bc7b3c80818ea002736eab06e`; pre-existing working-tree changes included. All references below identify repository-relative source paths and one-based line ranges. No product tests or services were executed.

## Classification and evidentiary rules

| Label | Meaning in this package |
| --- | --- |
| IMPLEMENTED AND VERIFIED | Directly checked static structure, declaration or test definition. Does not mean runtime-tested or production-verified. |
| IMPLEMENTED BUT NOT TESTED | Executable behavior is present; it was not exercised against this working tree. Existing test code does not imply a passing result. |
| PARTIALLY IMPLEMENTED | Relevant implementation exists with a source-demonstrated omission or inconsistency. Consequences not reproduced are explicitly unverified. |
| PLANNED | Explicit deferred-work evidence; not an implemented feature. |
| NOT FOUND | No supporting implementation/result was found in the inspected scope. This is not proof about external systems. |

Documentation and dependency names were not used as sufficient proof of functionality. The analysis does not turn enum members, database fields, comments or UI promises into implemented workflows.

## Claim-to-source register

| ID | Finding | Classification | Source and relevant symbol/range |
| --- | --- | --- | --- |
| E01 | App Router pages, client components and HTTP handlers exist | IMPLEMENTED AND VERIFIED | [app/layout.tsx](../app/layout.tsx): `RootLayout`, 1–26; [booking-wizard.tsx](../src/components/booking-wizard.tsx): 1–10,72–200; [appointments/route.ts](../app/api/v1/appointments/route.ts): 14–67 |
| E02 | Prisma uses a PostgreSQL adapter; 27 models are declared | IMPLEMENTED AND VERIFIED | [db.ts](../src/server/db.ts): `createPrismaClient`, 1–15; [schema.prisma](../prisma/schema.prisma): datasource 6–8, models 151–713 |
| E03 | Application identity, active status, patient role/profile and confirmed email are checked | IMPLEMENTED BUT NOT TESTED | [require-user.ts](../src/server/auth/require-user.ts): `loadSessionUser`, 14–47; `requirePatientContext`, 61–78 |
| E04 | Staff role/doctor guards invoke MFA; trusted-device primitives exist | IMPLEMENTED BUT NOT TESTED | `src/server/auth/require-user.ts`: 81–98; [mfa.ts](../src/server/auth/mfa.ts): 31–56; [mfa-policy.ts](../src/server/auth/mfa-policy.ts): 4–31; [trusted-device.ts](../src/server/auth/trusted-device.ts): 10–47 |
| E05 | Appointment-detail and document-view staff paths omit the staff MFA guard | PARTIALLY IMPLEMENTED | [appointment GET](../app/api/v1/appointments/[appointmentId]/route.ts): 10–26; [document view](../app/api/v1/documents/[documentId]/view/route.ts): 11–17; [require-user.ts](../src/server/auth/require-user.ts): `requireUserContext`, 49–50 |
| E06 | Availability excludes occupied intervals, blocks, active offers and timed status windows | IMPLEMENTED BUT NOT TESTED | [availability-service.ts](../src/server/services/availability-service.ts): `listSlots`, 27–120 |
| E07 | Creation validates future time, membership, status window, blocks, fees and non-overlapping same-day duplicates; creates a timed hold | IMPLEMENTED BUT NOT TESTED | [booking-service.ts](../src/server/services/booking-service.ts): `create`, 62–245 |
| E08 | Creation does not consult recurring rules or ensure slot-grid/working-window membership; API accepts duration and priority | PARTIALLY IMPLEMENTED | `BookingService.create`: 62–245; [appointment validation](../src/server/validation/appointment.ts): `createAppointmentSchema`, 4–14; [appointment POST](../app/api/v1/appointments/route.ts): 28–48 |
| E09 | Booking replay returns the existing request ID without checking patient or payload equality | PARTIALLY IMPLEMENTED | `BookingService.create`: 67–68; `app/api/v1/appointments/route.ts`: 35–48 |
| E10 | Booking creation uses doctor locking and serializable isolation; exclusion failures are translated, serialization retries are absent here | PARTIALLY IMPLEMENTED | `booking-service.ts`: `isExclusionConstraintViolation`, 42–52; `create`, 65–70,239–245 |
| E11 | Supplemental overlap exclusion and transition trigger are defined, not known to be applied | IMPLEMENTED BUT NOT TESTED | [postgres_integrity.sql](../prisma/sql/postgres_integrity.sql): 47–52,77–96; [apply-integrity.ts](../prisma/apply-integrity.ts): 6–13 |
| E12 | Booking eligibility checks doctor.active but not linked user.status | PARTIALLY IMPLEMENTED | `booking-service.ts`: 70–80; [admin-doctor-service.ts](../src/server/services/admin-doctor-service.ts): `provisionDoctor`, 25–46; [schema.prisma](../prisma/schema.prisma): Doctor 273–307 |
| E13 | Hold expiry and paid confirmation exist; closed appointments are not reopened by late settlement | IMPLEMENTED BUT NOT TESTED | `booking-service.ts`: `expireHolds`, 249–280; `markPendingPayment`, 283–309; `confirmPaidAppointment`, 312–402 |
| E14 | Stripe checkout uses stored price; callbacks verify signature and settlement details; return sync retrieves provider state | IMPLEMENTED BUT NOT TESTED | [payment-service.ts](../src/server/services/payment-service.ts): `createStripeCheckout`, 253–352; `handleStripeWebhook`, 355–390; `syncStripePayment`, 430–449; [checkout route](../app/api/v1/payments/checkout/route.ts): 11–25 |
| E15 | eSewa form signing, callback signature and server-side status checks exist; checkout points to UAT | IMPLEMENTED BUT NOT TESTED | `payment-service.ts`: `createEsewaCheckout`, 119–174; `verifyEsewaSignature/verifyEsewaStatus/handleEsewaWebhook`, 177–225 |
| E16 | Cash remains pending until reception records receipt; check-in checks paid totals | IMPLEMENTED BUT NOT TESTED | `payment-service.ts`: `createCashHold`, 36–116; [reception-service.ts](../src/server/services/reception-service.ts): `confirmCash`, 72–99; [check-in route](../app/api/v1/appointments/[appointmentId]/check-in/route.ts): 11–45 |
| E17 | Cash callback can display confirmation despite PENDING_PAYMENT | PARTIALLY IMPLEMENTED | [payment-method-picker.tsx](../src/components/payment-method-picker.tsx): 99–101; [booking-wizard.tsx](../src/components/booking-wizard.tsx): 477–493; [payment-service.ts](../src/server/services/payment-service.ts): 109–115 |
| E18 | Patient cancellation checks ownership and computes policy quotes; provider refund execution is absent from reviewed paths | PARTIALLY IMPLEMENTED | [cancel route](../app/api/v1/appointments/[appointmentId]/cancel/route.ts): 24–40; [refund-policy.ts](../src/lib/refund-policy.ts): 20–25; [booking-service.ts](../src/server/services/booking-service.ts): 405–445, especially 419–425 |
| E19 | Waitlist promotion is weighted-priority then FIFO; earlier-booking moves have a transaction | IMPLEMENTED BUT NOT TESTED | [waitlist-service.ts](../src/server/services/waitlist-service.ts): 15–27,195–252,255–295,301–408,425–459; [earlier-slot.ts](../src/server/lib/earlier-slot.ts): 4–21 |
| E20 | Transfers/rescheduling lack one atomic boundary; decision method does not validate offer expiry or match its appointment to the input appointment ID | PARTIALLY IMPLEMENTED | [doctor-status-service.ts](../src/server/services/doctor-status-service.ts): `decideTransfer`, 304–372 |
| E21 | Outbox processing records SENT without external transport or acknowledgment | PARTIALLY IMPLEMENTED | [outbox-service.ts](../src/server/services/outbox-service.ts): `processPending`, 10–36; reminder creation 39–81 |
| E22 | Patient note projection excludes privateNotes and filters finalized notes | IMPLEMENTED BUT NOT TESTED | [consultation-note-service.ts](../src/server/services/consultation-note-service.ts): `patientVisibleNoteSelect`, 8–21; `getForDoctor`, 26–32; `listForPatient`, 111–127 |
| E23 | Document size/type/ownership checks and short-lived signed URLs exist | IMPLEMENTED BUT NOT TESTED | [medical-document-service.ts](../src/server/services/medical-document-service.ts): 6–20,56–92,121–160 |
| E24 | RLS SQL covers selected tables; comparable coverage for consultation_notes and medical_documents was not found in repository migrations at audit time | PARTIALLY IMPLEMENTED | [auth_profiles_rls.sql](../supabase/migrations/20260826_auth_profiles_rls.sql): 55–144; [note migration](../prisma/migrations/20261005020000_consultation_notes_doctor_offboarding/migration.sql): 1–47; [document migration](../prisma/migrations/20261006000000_medical_documents/migration.sql): 1–28; cross-migration RLS search |
| E25 | Domain errors use HTTP status/code; unknown errors are logged and become generic 500 responses | IMPLEMENTED BUT NOT TESTED | [http.ts](../src/server/http.ts): `jsonError`, 8–17; [errors.ts](../src/server/errors.ts): error classes |
| E26 | Headers and several accessibility mechanisms exist; whole-application conformance is unverified | PARTIALLY IMPLEMENTED | [next.config.ts](../next.config.ts): 3–18; [fields.tsx](../src/components/auth/fields.tsx): 11–19,81–83; [modal.tsx](../src/components/modal.tsx): 28–62; [globals.css](../app/globals.css): 25–52; [reset-password page](../app/reset-password/page.tsx): 118–119 |
| E27 | Unit and integration assertions exist; CI selects unit tests only | IMPLEMENTED AND VERIFIED | [vitest.config.ts](../vitest.config.ts): 4–9; [booking integration test](../tests/integration/booking-service.test.ts): 24–58; [ci-cd.yml](../.github/workflows/ci-cd.yml): 41–47; unit inventory below. This verifies definitions only. |
| E28 | Current duration prediction is heuristic; stored confidence is a constant, not empirical accuracy | IMPLEMENTED BUT NOT TESTED | [duration-estimator.ts](../src/server/services/duration-estimator.ts): 22–43; [booking-service.ts](../src/server/services/booking-service.ts): 209–216 |
| E29 | Learned prediction is explicitly deferred | PLANNED | `duration-estimator.ts`: 31; [PENDING_WORK.md](../docs/engineering/PENDING_WORK.md): 33–45, planning evidence only |
| E30 | Current performance, clinical outcomes, user-study results and compliance verification are absent | NOT FOUND | No supporting result artifacts were found in inspected tests/scripts/source. [TEST_COVERAGE.md](../docs/testing/TEST_COVERAGE.md): 3–13 describes an earlier commit, not a current verification run. |

## Test-definition inventory

All cases below are **NOT RUN in this audit/package**. Counts describe declarations, not passed tests.

| File under tests/unit/ | Declared cases | Scope |
| --- | ---: | --- |
| auth-redirect.test.ts | 2 | Internal/external redirects |
| availability-validation.test.ts | 3 | Rule validation |
| availability-week-validation.test.ts | 10 | Template/toggle/copy/block schemas |
| cron-auth.test.ts | 3 | Missing/configured cron authentication |
| duration-estimator.test.ts | 2 | Relative duration and priority assertions |
| earlier-slot.test.ts | 4 | Earlier-slot selection boundaries |
| patient-profile-validation.test.ts | 7 | Booking/profile schema inputs |
| payment-service.test.ts | 9 | Mocked Stripe behavior and cash reservations |
| trusted-device-and-branding.test.ts | 10 | MFA-age/token/image/redirect helpers |
| waitlist-validation.test.ts | 2 | Waitlist schema inputs |
| wall-time.test.ts | 4 | UTC and clinic-local day boundaries |
| weekly-template-service.test.ts | 11 | Segment/reconstruction/template helpers |
| **Total: 12 files** | **67** | No execution or coverage percentage claimed |

The integration file declares four cases. Its fixed fixtures, setup deletion and ordering assumptions are visible at `tests/integration/booking-service.test.ts:7–58`. The API smoke script selects a configurable server and performs requests (`scripts/api-smoke.ts:3–64,66–89`); it was not run. Stripe webhook construction is mocked in `tests/unit/payment-service.test.ts:14–33`, so those tests are not real signature-verification evidence.

## Inspection manifest and boundaries

The prior audit read configuration (`AGENTS.md`, package/Next/TypeScript/Prisma/Vitest configuration, middleware, Dockerfile and vercel.json); the Prisma schema and supplemental SQL/apply scripts; selected migration bodies and all migration constraint/RLS searches; authentication/validation/infrastructure modules; and these 16 service files: `admin-doctor-service.ts`, `availability-service.ts`, `booking-service.ts`, `consultation-note-service.ts`, `doctor-status-service.ts`, `duration-estimator.ts`, `fee-service.ts`, `invitation-service.ts`, `medical-document-service.ts`, `outbox-service.ts`, `patient-appointment-list.ts`, `payment-service.ts`, `reception-service.ts`, `recommendation-service.ts`, `waitlist-service.ts` and `weekly-template-service.ts` (all under `src/server/services/`).

API method/guard searches covered all 67 route files. Detailed reads included appointment create/list/detail/cancel/check-in/attendance/transfer, public doctor/department/availability/recommendations routes, checkout/callback/sync, document upload/view, waitlist entry, reception queue, invitation/bootstrap/trusted-device/profile/job and selected administrative/doctor handlers. Searches do not constitute exhaustive line-by-line review of every handler.

UI reads included the booking/calendar/payment/auth/modal/portal components and app root/clinic/doctor/admin layouts, reception/reset-password pages and auth callback. All 12 unit files, the integration file, smoke script and both workflow files were read. Existing documentation was inspected only for historical claims and explicit future work.

Rechecks for this package confirmed the cited core booking/payment/availability/schema/integrity/test definitions and fee migration SQL. No private environment contents, database records or production configuration were copied. This manifest records inspection scope, not product completeness.

## Reproduction warning

Line numbers describe this dirty working tree and may drift. Before publication, preserve a redacted source snapshot including relevant untracked files and the patch relative to HEAD, then recompute references/hashes. Do not publish environment files or patient/provider records as part of that snapshot.

## Core source fingerprints

Packaging validation completed on 2026-10-29: seven requested Markdown files; 120 local links resolved (including referenced anchors); 152 source line-range bounds checked; all 27 schema models cataloged and represented in the ER source; all 43 drawn ER edges matched declared foreign-key relations. Exactly two Mermaid source blocks are present. These are documentation/source-consistency checks, not application test results or rendered-diagram verification. Source review remains necessary for the meaning of each citation.

SHA-256 comparisons found no changes across 254 protected source, test, migration, script, workflow and configuration files. Git status comparison retained every pre-existing entry and added only the seven requested files under research-evidence/. No application tests, migrations or service calls were executed for this package.

SHA-256 values were computed from local source bytes during packaging; they are provenance checks, not test results. No source content or private configuration values are embedded here. These selected files help identify the dirty specimen; the complete source snapshot is still required for full reproduction.

| Repository-relative file | SHA-256 |
| --- | --- |
| `package.json` | `0fcb43c4dadc82327de19931cc499170db578f23592c6fbb1232d88ba887c680` |
| `prisma/schema.prisma` | `cdcdea087b58c5aa2f4b08daad755d4f4ef5f117d73da8fc80da28775729927e` |
| `prisma/sql/postgres_integrity.sql` | `6d200c8c5b1ec1154fcffdaec6ddce90f50871a0be5d161c33c57bc52ec56bbc` |
| `src/server/auth/require-user.ts` | `c08a0afd06fb88a0c30a5789ab91aedc2abb6a1a36c3a492d328bc38f90b350e` |
| `src/server/services/availability-service.ts` | `bf50593044be923f3300585772c2d5332e9ad96564933667dae5a09299f94be5` |
| `src/server/services/booking-service.ts` | `e1c10ed514d5888aca2d29d57512685f68767cde3127313831d24c289b755cbc` |
| `src/server/services/waitlist-service.ts` | `7037a9301f39988354dc3406da14bf94daeae1444d5956a23ae20138a4046894` |
| `src/server/services/payment-service.ts` | `9893a6bfb3a817edc366c667041b84def24b7af5ff8d5455bb49997e54315ae6` |
| `src/server/services/doctor-status-service.ts` | `4598d8eaf9ca700a39699601f69cc6d284de4f2874ed3b7430bad2aca19bb907` |
