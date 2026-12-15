# Academic evidence index

This index connects claims in my project write-up to source files or dated verification records. The claim wording must remain within the evidence described in the final column.

| Claim area | Primary evidence | Defensible claim | Limit |
| --- | --- | --- | --- |
| System scope | [Project overview](01-project-overview.md), [`app/`](../../app), [`src/`](../../src) | The repository contains patient, doctor, reception, and administration workflows for outpatient scheduling. | Source presence is not end-to-end acceptance or production use. |
| Architecture | [System architecture](../../docs/architecture/SYSTEM_ARCHITECTURE.md), [`next.config.ts`](../../next.config.ts), [`src/server/`](../../src/server) | The application is a Next.js layered monolith with server routes, domain services, Prisma persistence, Supabase identity/storage, and payment integrations. | Repository configuration does not prove the live topology. |
| Scheduling | [`availability-service.ts`](../../src/server/services/availability-service.ts), [`booking-service.ts`](../../src/server/services/booking-service.ts), [`postgres_integrity.sql`](../../prisma/sql/postgres_integrity.sql) | Availability and booking code account for schedule rules and appointment conflicts; database integrity SQL defines same-doctor overlap protection. | Current checkout needs database-backed regression and installed-catalog evidence for behavioral claims. |
| Duration | [`duration-estimator.ts`](../../src/server/services/duration-estimator.ts), [`scheduling-duration.test.ts`](../../tests/unit/scheduling-duration.test.ts) | Appointment duration is derived by deterministic rules with configurable visit-type bounds and an age adjustment; priority is a separate queue-ordering input. | No trained model, accuracy result, calibration, or outcome benefit is established. |
| Database design | [`schema.prisma`](../../prisma/schema.prisma), [`migrations/`](../../prisma/migrations), [data integrity](../../docs/database/DATA_INTEGRITY.md) | Prisma describes the application relational model and 17 migration directories are present, including an overlap-constraint migration pending deployment. | A migration file does not prove that it has been applied to a target database. |
| Access control | [Data access model](../../docs/security/DATA_ACCESS_MODEL.md), [security findings](../../docs/security/SECURITY_AUDIT.md), [`require-user.ts`](../../src/server/auth/require-user.ts) | Server-side role and MFA checks are implemented; a deny-by-default Supabase Data API boundary is recorded as catalog-checked in staging and production. | Authenticated-role direct-data tests and several route-level regression checks remain. |
| Test history | [Testing and quality](08-testing-and-quality.md), [`tests/`](../../tests), [PR #2 CI](https://github.com/sandipmainali/dynamic-healthcare-scheduling/actions/runs/49332249898) | On 14 December 2026, 116 unit tests across 26 files passed locally; PR #2 CI passed database migration/integrity setup, seven booking integration cases, the unit suite, and image build. | The November raw transcript was removed. Payment/expiry races and deployed Supabase RLS remain unverified. |
| Stack versions | [Technology stack](10-technology-stack.md), [`package.json`](../../package.json), [`package-lock.json`](../../package-lock.json) | The manifest/lockfile uses Next.js 16.5.0 and the listed package versions. | Installed manifests do not establish deployed build provenance. |
| Performance | [Evaluation protocol](09-performance-evaluation.md) | A reproducible protocol is documented for future load and response-time evaluation. | No capacity, latency, or performance-improvement result is claimed. |
| Limitations | [Limitations and future work](12-limitations-and-future-work.md), [project status](../../docs/PROJECT_STATUS_REPORT.md) | The project has documented release, payment, recovery, and evidence gaps. | The review is not a regulatory or independent penetration-test certification. |

## Reproducible evidence to add

For any new result, record the source commit and working-tree state, exact command or procedure, date and environment, sanitized output, failures, and the scope of the conclusion. For database checks, use an isolated disposable database with known migrations. For provider behavior, use provider test credentials and retain sanitized event identifiers rather than secret payloads. For usability or performance claims, define the protocol and success measures before collecting results.

## Academic ownership

I am responsible for reviewing this index and defending each claim in my own words. AI tools assisted with code suggestions and documentation editing/summarization. I do not present their output as independent evaluation, a test run, or a research result. The package contains no hardware inventory because a laptop snapshot cannot substantiate application requirements or production capacity.

