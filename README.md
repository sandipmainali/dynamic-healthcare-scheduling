# Predictive and Dynamic Healthcare Appointment Scheduling System

## Project overview

An existing full-stack healthcare appointment prototype with patient, doctor, reception, and administration interfaces. It uses Next.js App Router, Supabase identity/storage, and Prisma/PostgreSQL persistence. The interface is branded Himalayan Care Hospital.

**Audit baseline:** 2026-10-17, branch `v1`, source commit `6e518ac`. Core workflows have substantial source implementation; healthcare production readiness is **not verified**. See [implementation status](docs/engineering/IMPLEMENTATION_STATUS.md) and [security findings](docs/security/SECURITY_AUDIT.md).

## Problem statement

The project addresses appointment contention, variable consultation lengths, doctor unavailability, and unused capacity after cancellation. Current duration estimation is a deterministic heuristic. No trained model or external ML inference integration was found.

## Project objectives

- Support verified patient booking and controlled staff onboarding.
- Calculate availability from recurring hours, exceptions, and existing bookings.
- Reserve appointments temporarily, record payments, and support clinical attendance.
- Offer alternatives and waitlist promotion as capacity changes.
- Establish evidence for privacy, correctness, reliability, and production operation.

## Implemented features

Source exists for signup/login/recovery, TOTP MFA and trusted devices, invitations/activation, profiles, doctor discovery, booking holds, payment attempts, appointment lists/cancellation, schedules, consultation notes, reception queues/walk-ins, waitlists, documents, notifications, and department/doctor/fee/branding administration.

These workflows are **IMPLEMENTED ? UNVERIFIED** or **IN PROGRESS**, not verified end-to-end completions. Refunds update only the local ledger; the outbox does not deliver email/SMS; booking and permission gaps remain. [Module audits](docs/README.md#modules) explain each boundary.

## Current development status

Lint, type checking, Prisma schema validation, and 58 unit tests in 10 files passed during this audit. Database integration, live identity/storage/payments, browser testing, build, and deployment were not executed. No complete healthcare workflow is classified COMPLETED on this evidence alone. [Verification report](docs/testing/TEST_COVERAGE.md).

## Technology stack

Resolved versions from `package-lock.json`:

| Area | Verified technology |
| --- | --- |
| Framework/UI | Next.js 16.4.1 App Router; React 19.2.8; TypeScript 5.9.3 |
| Styling | Tailwind CSS 4.3.3; custom components; no shadcn installation evidenced |
| Persistence | Prisma 7.10.0, PostgreSQL provider, pg adapter, pg 8.23.0 |
| Identity/storage | Supabase JS 2.112.4, SSR 0.12.5; Auth and Storage calls |
| Validation/time | Zod 4.4.3; date-fns and date-fns-tz |
| Payments | Stripe SDK 22.6.2 and Stripe.js; eSewa HTTP/HMAC; cash ledger |
| Quality | Vitest 4.1.11; ESLint 9; TypeScript strict mode |
| Operations | PostgreSQL 16 Compose service; Node 22 Dockerfile; GitHub Actions; Vercel metadata |

No AWS EC2 manifest, separate ML service, SMS provider, or appointment-email delivery adapter was found. Hosting accounts/live settings were not inspected.

## System architecture

One Next.js deployment with domain services: server pages often query Prisma directly; browser components call `/api/v1` handlers. Handlers combine guards, validation, direct queries, and service calls. This is a hybrid layered monolith. [Architecture and diagram](docs/architecture/SYSTEM_ARCHITECTURE.md).

## Repository structure

```text
app/                    Public/role pages and API handlers
src/components/         Forms, calendars, queues, portal shells
src/lib/                Supabase adapters and shared helpers
src/server/             Guards, services, validators, persistence/error helpers
prisma/                 Schema, 13 migrations, supplemental SQL, seed/tools
supabase/migrations/    Auth profile trigger and selected RLS policies
tests/                  Unit tests and database-writing integration suite
scripts/                HTTP smoke script
.github/workflows/      Quality/image pipeline and scheduled job requests
docs/                   Audit, contracts, tracking, historical plans/runbooks
```

[Detailed inventory](docs/architecture/PROJECT_STRUCTURE.md).

## Prerequisites

Use Node.js 22 (CI/Docker baseline), npm with the committed lockfile, and a disposable PostgreSQL database. Full identity requires Supabase Auth and application tables in the same database. Docker is optional for a local database. Storage/payments require their own test configuration.

## Local development setup

```powershell
npm ci
Copy-Item .env.example .env
```

Copy only if `.env` does not already exist. **Every assignment in `.env.example` is commented out**: enable the relevant names and supply your own values in an untracked file. Next.js also reads `.env.local`; Prisma/tsx tools use `dotenv/config`. Keep targets consistent. This documentation includes no credential values.

```powershell
docker compose up -d postgres
npm run db:generate
```

Compose starts PostgreSQL only, without Supabase Auth. Apply the database procedure below before running database-backed routes.

```powershell
npm run dev
```

Normally browse `http://localhost:3000/login` or `/signup`; `/` still shows an API-oriented landing page. [Full setup](docs/deployment/LOCAL_SETUP.md).

## Environment variables

Database: `DATABASE_URL`; `DIRECT_URL` for migrations and the current seed. Identity: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, server-only `SUPABASE_SERVICE_ROLE_KEY`. See the [complete names/purposes](docs/deployment/LOCAL_SETUP.md#environment-reference) for conditional payment, cron, bootstrap, and testing settings. Never use a `NEXT_PUBLIC_` name for a secret.

## Database setup and migrations

Review SQL and confirm a disposable development target before changing schema. Existing migrations are committed; do not create another initial migration.

```powershell
npm run db:migrate:deploy
npm run db:integrity
```

For Supabase identity, after application tables exist:

```powershell
npm run db:supabase
```

`db:integrity` installs the overlap constraint/status trigger outside Prisma migration history. `db:supabase` replays every Supabase SQL file and requires its `auth` schema. Clean migration replay was **not executed** in this audit. [Integrity and migration caveats](docs/database/DATA_INTEGRITY.md).

`npm run db:seed` deletes application data, can create external Supabase users, and prints a seed password. It is **not a routine setup or production bootstrap step**. Read [demo-data precautions](docs/deployment/LOCAL_SETUP.md#optional-demo-data). For authoring new migrations the actual script is `npm run db:migrate -- --name <descriptive_name>`.

## Authentication and roles

Supabase establishes identity; Prisma user status/roles authorize access. Roles: PATIENT, DOCTOR, RECEPTIONIST, ADMIN, SUPERADMIN. Patients self-register; staff are invited. Patient guards check verified email; doctor/role guards generally require active status and MFA. Generic user guards omit staff MFA. [Actual matrix and exceptions](docs/security/ACCESS_CONTROL.md).

`POST /api/v1/bootstrap` is protected by `SUPERADMIN_BOOTSTRAP_SECRET`, but lacks atomic first-admin creation and an audit event. See AUTH-003 before operational use.

## Application workflows

- Patient: signup ? verification callback ? profile ? doctor/time selection ? hold ? payment path ? appointment/notes/documents.
- Doctor: invitation/profile/review ? active status and MFA ? hours/blocks ? queue ? check-in/start/complete ? notes/referrals.
- Reception: staff guard ? responsive shared portal shell with sidebar/sign-out ? date-based appointment list, payment reconciliation, cash receipt confirmation, check-in.
- Clinic cash reservations remain payment-pending until staff records the received cash; they expire at the configured grace period after the scheduled start. The default is 30 minutes (`CASH_PAYMENT_GRACE_MINUTES`). Reception records the payment and confirms the appointment atomically, with a receipt reference and audit entry. Patients should be advised to arrive about 15-20 minutes early (longer for first registration); clinic policy may vary. Payment collection is separate from clinical triage and must not delay emergency assessment.
- The patient dashboard's awaiting-payment total counts only unexpired held/pending reservations with an outstanding balance; expired reservations and already-settled appointments are excluded. The patient dashboard refreshes on return to the tab and periodically while open.
- Capacity changes: cancellation/expiry ? waitlist offer ? acceptance/expiry; an earlier-slot request can move an existing booking.

When a selected doctor is full today, the booking calendar keeps later dates visible and offers other clinicians with openings today. After a later appointment is confirmed, the patient can optionally request an earlier time. The existing booking stays protected until the patient accepts a time-limited offer; declining or leaving the list does not cancel it. Waitlists are for routine scheduling, not clinical triage or emergency symptoms.

[Data flow and partial-failure boundaries](docs/architecture/DATA_FLOW.md).

## API documentation links

[All endpoints and observed contracts](docs/api/API_REFERENCE.md) ? [API security](docs/api/API_SECURITY.md). Application authentication uses Supabase cookies. Cron and provider callbacks use separate verification.

## Testing instructions

After installing dependencies and generating the client:

```powershell
npm run lint
npm run typecheck
npx --no-install prisma validate
npx --no-install vitest run tests/unit
```

`npm test` includes database-writing integration tests. Run it only against a prepared disposable target. `npm run test:api` reads a configured server and assumes demo fixtures. [Strategy](docs/testing/TEST_STRATEGY.md) ? [executed results](docs/testing/TEST_COVERAGE.md).

## Security considerations

P0 gaps include client-controlled clinical priority/duration, missing authoritative schedule/offer checks, inconsistent MFA/resource scoping, incomplete RLS, premature refund statuses, and non-atomic payment/lifecycle operations. [Security audit](docs/security/SECURITY_AUDIT.md) separates source-confirmed defects from runtime risks. No regulatory compliance claim is made.

## Deployment instructions

Repository commands are `npm run build` and `npm start`; Docker uses standalone output. Database/supplemental SQL are separate release steps. CI publishes images on `main`, while this checkout and remote default are `v1`. Scheduled jobs rely on default-branch workflow execution and secrets. `vercel.json` contains no cron schedules. [Current deployment guide](docs/deployment/DEPLOYMENT_GUIDE.md) supplements the retained [runbook](docs/PRODUCTION_RUNBOOK.md).

## Known limitations

No verified healthcare production release, ML inference, provider refunds, external appointment messaging, automatic no-show processing, or realtime delay recalculation. Insurance/telehealth enum values do not prove insurance processing/video consultations. [Bug tracker](docs/engineering/BUG_TRACKER.md).

## Development roadmap

Resolve patient-data, booking, and financial P0 issues; complete core workflows; harden scheduling/waitlists, payments/notifications, quality/performance, and operations. [Task tracker](docs/engineering/TASK_TRACKER.md) ? [phased roadmap](docs/engineering/PENDING_WORK.md).

## Documentation index

[Documentation home](docs/README.md) links all current audit documents and preserves earlier reports, requirements, and runbooks as historical/design evidence.

## Academic context

Master's Degree in Information Technology project, based on owner-provided context. The code demonstrates rules-based duration estimation and dynamic capacity management. Trained-model evaluation and comparison against a baseline remain future work; no research results are invented.

## License

No tracked license file or package license declaration was found. The package is private. Obtain the owner's licensing decision before redistribution.
