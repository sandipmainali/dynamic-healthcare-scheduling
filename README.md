# Dynamic Healthcare Appointment Scheduling System

## Project summary

This project is a web app for managing outpatient appointments. Patients can find doctors, book or cancel appointments, and join a waitlist. Doctors and clinic staff can manage schedules, queues, and visit records. The app also includes payment options, notifications, and medical document access.

Appointment times are calculated from clinic and doctor settings using fixed rules. The app does not use machine learning to predict appointment length or demand.

This is an academic and development project. Some features still need more testing and operational checks before they are ready for real patient use. See the [project review](docs/PROJECT_STATUS_REPORT.md) for current limits.

## What the application supports

- Patients can create an account, find doctors, book or cancel appointments, and request an earlier appointment through the waitlist.
- Doctors can set availability and schedule blocks, manage their queues, and write consultation notes.
- Reception staff can manage appointments, check patients in, and record attendance outcomes.
- The app can place temporary booking holds and record Stripe, eSewa, and cash payment activity.
- Users can receive in-app notifications. The server can send transactional email when Brevo is configured.
- Medical documents are stored privately and access is checked by user role and appointment relationship.
- Administrators can invite and manage clinic staff.

These are features in the project code. Their testing and deployment status varies; see the [project review](docs/PROJECT_STATUS_REPORT.md) for details.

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
