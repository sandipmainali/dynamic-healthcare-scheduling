# Dynamic Healthcare Appointment Scheduling System

## Project summary

I built this project to make outpatient appointment scheduling easier to coordinate across patients, doctors, reception staff, and clinic administrators. The application supports doctor discovery, appointment holds, payments, clinic schedules, waitlists, consultation records, document access, and staff administration.

The scheduling logic uses configured rules and a deterministic duration heuristic. It does not train or call a machine-learning model, and the project has no measured evidence that its duration estimates improve scheduling outcomes. For that reason, I describe the system as **dynamic healthcare scheduling**, not predictive scheduling.

This is an academic and development project. The repository contains application code and operational integrations, but it is not evidence of a clinically validated or production-approved healthcare service. I would not use it with real patient data until the outstanding authorization, payment, operational, and recovery controls described in the [current project review](docs/PROJECT_STATUS_REPORT.md) have been verified.

## What the application supports

- Patient registration, profile completion, doctor discovery, appointment booking, and cancellation.
- Doctor availability, schedule blocks, visit duration settings, appointment queues, and consultation notes.
- Temporary booking holds, payment paths for Stripe, eSewa, and clinic cash, and payment records.
- Waitlist offers and requests for earlier appointments.
- Private medical-document storage and role-scoped access paths.
- Invitations and administration for doctors and clinic staff.

The presence of a workflow in the source does not by itself establish that it has passed end-to-end testing or is ready for operational use. The project review records the scope and evidence limits.

## Technology

| Area | Current implementation |
| --- | --- |
| Web application | Next.js 16.5.0 App Router, React 19, TypeScript |
| Styling | Tailwind CSS 4 and project components |
| Database | PostgreSQL with Prisma 7.10.0 |
| Identity and storage | Supabase Auth and private Supabase Storage |
| Payments | Stripe, eSewa callback integration, and reception cash records |
| Validation and tests | Zod 4 and Vitest 4 |
| Deployment support | Node 22 Docker image, GitHub Actions, and Vercel metadata |

Versions are taken from the checked-in package manifest/lockfile and the installed Next.js package on 14 December 2026. Hosting configuration and provider accounts are not established by those files.

## Repository layout

```text
app/                    Pages, layouts, and API route handlers
src/components/         Patient and staff interface components
src/lib/                Browser/server adapters and shared helpers
src/server/             Authorization, validation, services, and database access
prisma/                 Schema, migrations, seed, and integrity SQL
supabase/migrations/    Auth integration and browser-role data-access controls
tests/                  Unit tests and database-backed integration tests
docs/                   Setup, architecture, operations, security, and project review
research-evidence/      Curated academic narrative, source references, and evaluation plans
```

There are 17 Prisma migrations in `prisma/migrations/`. Supabase SQL migrations are tracked separately and are not included in that count.

## Local setup

Use Node.js 22, npm, and a disposable PostgreSQL database. Supabase Auth and Storage, and payment-provider credentials, are needed only for the corresponding integrations.

```powershell
npm ci
Copy-Item .env.example .env
docker compose up -d postgres
npm run db:generate
npm run db:migrate:deploy
npm run db:integrity
npm run dev
```

All example environment assignments are commented out. Supply local values in an ignored `.env` or `.env.local` file; never commit credentials. The Compose file starts PostgreSQL only. Supabase authentication requires a configured Supabase project and the database setup described in [local setup](docs/deployment/LOCAL_SETUP.md).

Open `http://localhost:3000/login` or `http://localhost:3000/signup`. The root path is an API-oriented landing page.

`npm run db:supabase` replays the tracked Supabase SQL files and requires the `auth` schema. Review the scripts and target database before using it. `npm run db:seed` deletes application rows, may create Supabase users, and prints demo credentials; use it only with an isolated disposable environment after reading the setup guide.

## Verification

The 1 November 2026 audit reported 80 unit tests passing across 15 files; that is a historical result. On 14 December 2026, all 116 tests across 26 unit-test files passed locally, with lint, clean-checkout Next.js type generation/typecheck, and Prisma validation. [PR #2](https://github.com/sandipmainali/dynamic-healthcare-scheduling/pull/2) then passed GitHub CI on `v1`, including Prisma migration/integrity setup, the seven-case PostgreSQL booking integration suite, the full unit suite, and the production image build. The CI integration suite covers booking overlap and conflict behavior; it does not verify payment/expiry races, the Supabase RLS migration, or production configuration. The raw November transcript was removed during evidence curation, so its result remains a dated report rather than a retained machine log.

Run checks against the current checkout before citing a later pass:

```powershell
npm run lint
npm run typecheck
npx --no-install prisma validate
npx --no-install vitest run tests/unit
```

The integration suite writes to a database and must run only against a prepared disposable target. See the [test strategy](docs/testing/TEST_STRATEGY.md) and [coverage record](docs/testing/TEST_COVERAGE.md) for scope and execution history.

## Security and operational status

The code now includes server-side checks for staff MFA, doctor assignment during check-in, patient booking inputs, schedule eligibility, and owner/payload-scoped idempotency replay. Regression evidence for these changes is still needed. Payment settlement/refunds, recovery, abuse controls, and additional access-policy verification also need further work.

The server-only Supabase Data API boundary is recorded as applied and catalog-checked in staging and production on 14 December 2026. An anonymous production patient-data request returned HTTP 401. Authenticated-role direct-data tests and Supabase Advisor review remain outstanding. See the [data-access model](docs/security/DATA_ACCESS_MODEL.md) and [security findings](docs/security/SECURITY_AUDIT.md). These records are not a compliance certification.

## Authorship and AI assistance

I am responsible for the project scope, design decisions, review of the implementation, and the conclusions I present. AI tools assisted with code suggestions, test-case drafting, and editing/summarizing parts of the documentation and evidence package. I reviewed and revised the material retained here; AI-generated suggestions are not treated as test results or independent evidence. I will only defend claims supported by source, reproducible checks, or clearly identified deployment evidence.

## Project documentation

- [Project status and engineering review](docs/PROJECT_STATUS_REPORT.md)
- [Documentation index](docs/README.md)
- [Architecture](docs/architecture/SYSTEM_ARCHITECTURE.md)
- [Local setup](docs/deployment/LOCAL_SETUP.md)
- [Security audit and current dispositions](docs/security/SECURITY_AUDIT.md)
- [Academic evidence package](research-evidence/final/README.md)
