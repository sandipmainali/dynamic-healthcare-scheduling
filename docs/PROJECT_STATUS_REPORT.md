# Project status report

**Review date:** 14 December 2026
**Project:** Dynamic Healthcare Appointment Scheduling System
**Review basis:** Current local source and documentation, including uncommitted working-tree changes. This is an engineering status report, not a clinical, regulatory, or independent security certification.

## Project and engineering approach

I built this application to support outpatient clinic scheduling across patient, doctor, reception, and administrator workflows. The system combines a Next.js application, server-side domain services, PostgreSQL persistence, Supabase identity and storage, and payment-provider integrations.

I chose a layered monolith so scheduling, payment, and access rules can be enforced in server-side services and database transactions without operating a separate service for each domain. The implementation uses recurring availability, schedule blocks, temporary holds, database overlap protection, payment states, waitlist offers, and appointment lifecycle records.

The duration component is a deterministic heuristic. It uses visit type, configured doctor or clinic defaults, and the age rule; triage priority affects queue ordering only. It is not a trained prediction model. No model-training dataset, held-out evaluation, baseline comparison, or measured scheduling benefit is present. I therefore use “dynamic scheduling” for the project title and reserve predictive claims for future work that can be evaluated.

## Current scope

The repository contains patient registration and booking, staff invitations, doctor schedules, reception queue operations, consultation notes, waitlists, document access, notifications, administrative configuration, and Stripe/eSewa/cash payment paths. These are implemented code paths with differing levels of test and deployment evidence; source presence alone does not make a workflow release-ready.

The database schema has 17 Prisma migrations, including a migration-managed doctor-overlap constraint that is present in source and has passed a clean CI migration on an ephemeral PostgreSQL service; it is not yet confirmed in a deployed database. The current branch contains 26 unit-test files and all 116 unit tests passed locally on 14 December 2026. GitHub CI for [PR #2](https://github.com/sandipmainali/dynamic-healthcare-scheduling/pull/2) also passed lint, type generation/typecheck, Prisma validation, clean migrations, integrity SQL, a seven-case PostgreSQL booking integration suite, the full unit suite, and the production image build. This verifies booking concurrency and conflict handling against PostgreSQL. Payment/expiry races, Supabase RLS deployment, live providers, authenticated browser workflows, recovery, and production readiness remain unverified. The 1 November result of 80 tests across 15 files is retained as historical context; its raw transcript was removed during evidence curation.

## Security findings F01–F06

The 17 October 2026 security review recorded six high-severity findings. The following dispositions describe the current source and evidence available on 14 December; they do not retroactively change the original baseline.

| Finding | Current disposition | Basis and remaining evidence |
| --- | --- | --- |
| SEC-F01: staff MFA missing on generic protected reads | **Addressed in current source; runtime evidence pending.** | `requireUserContext` now applies staff MFA checks. Re-run the authorization matrix across staff roles, AAL states, and protected read routes. |
| SEC-F02: doctor could check in another doctor's appointment | **Addressed in current source; regression evidence pending.** | The check-in handler verifies the assigned doctor and returns not-found for an unrelated appointment. Verify receptionist/admin behavior and the doctor denial path. |
| SEC-F03: patient-controlled priority, duration, and staff-only visit types | **Addressed in current booking inputs; regression evidence pending.** | The patient schema accepts patient visit types and excludes priority and duration. Booking and availability share the server-side duration resolver; staff priority assignment uses a separate authorized route. Verify all creation and waitlist entry points. |
| SEC-F04: booking insertion did not validate the authoritative schedule and offer | **Addressed in current booking service; concurrency evidence pending.** | Booking now checks active doctor status, schedule hours/grid, blocks, and waitlist offer eligibility within a serialized transaction and doctor lock. Confirm with database-backed boundary and race cases. |
| SEC-F05: idempotency replay was not actor/payload scoped | **Owner- and payload-scoped in source; regression evidence pending.** | The booking route HMACs normalized booking fields and sorted document IDs; the service stores that fingerprint with the hold audit record and rejects changed-payload replay. Same-payload document replay can reuse files already attached to that appointment. Add and run cross-patient, changed-payload, and document replay cases before closure. |
| SEC-F06: RLS/grant evidence was incomplete | **Database boundary applied and catalog-checked; role testing remains.** | The data-access record reports deny-by-default RLS and no browser-role table/sequence grants across public tables in staging and production on 14 December. Anonymous production access returned HTTP 401. Authenticated-role direct-data checks and Supabase Advisor review remain outstanding. |

The remaining findings and scope limits are in the [security audit](security/SECURITY_AUDIT.md). Findings involving payment settlement/refunds, throttling, seed safety, clinical-note revisions, error logging, and recovery remain material release work.

## Operational and product limits

- The outbox data model does not establish that email or SMS delivery is configured and operational.
- A local payment ledger update is not evidence that an external refund has settled.
- No restore rehearsal, retention review, incident exercise, or measured capacity test is recorded here.
- Medical-document malware scanning is intentionally disabled; uploads are marked unscanned and the interface warns users.
- Supabase RLS protects direct browser Data API access. The application database owner connection bypasses RLS, so API authorization remains essential.
- No clinical validation, user study, privacy/legal assessment, or compliance certification is claimed.

## Next engineering work

1. Add and run idempotency regression cases for cross-patient replay, changed payloads, document IDs, and same-payload retries.
2. Complete the booking and authorization regression matrix using a disposable database and representative role fixtures.
3. Implement provider-backed refund intent, settlement, retry, and reconciliation flows before describing refunds as complete.
4. Add bounded request throttling, safer seed-target checks, and operationally useful redacted security events.
5. Exercise backup restoration and payment/appointment reconciliation; record the environment, result, and recovery time.
6. If a predictive duration model remains a project goal, define a suitable de-identified dataset and split, select error and scheduling-impact measures, and compare a trained model against the current heuristic before making predictive claims.

## Authorship and AI assistance

I am accountable for the project decisions and for checking the claims I present. AI tools assisted with code suggestions, test-case drafts, and editing or summarizing portions of the documentation and evidence package. I reviewed and revised the retained material. Suggestions from an AI tool are not counted as test execution, deployment evidence, clinical judgment, or independent validation.

## Historical record

The earlier [30 September 2026 report](archive/PROJECT_STATUS_REPORT_2026-09-30.md) is retained as a dated project artifact. Its counts and status statements describe that earlier snapshot and must not be used as current project facts.
