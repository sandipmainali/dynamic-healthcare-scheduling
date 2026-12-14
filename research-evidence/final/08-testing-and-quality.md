# Testing and quality evidence

## Test structure

The repository contains unit tests under [`tests/unit/`](../../tests/unit) and a database-backed booking integration suite under [`tests/integration/`](../../tests/integration). Unit coverage includes scheduling rules, validation, authentication helpers, payment logic, patient profile requirements, and other service behavior. Test files are evidence that checks were authored; they do not establish that they pass in the current checkout.

## Dated results

The 1 November 2026 audit reported **80 unit tests passing across 15 files**; its raw transcript was removed during evidence curation. On 14 December 2026, the current branch passed **116 unit tests across 26 files**, lint, Next.js route type generation/typecheck, and Prisma validation. GitHub CI for [PR #2](https://github.com/sandipmainali/dynamic-healthcare-scheduling/pull/2) passed clean PostgreSQL migration/integrity setup, the seven-case booking integration suite, the full unit suite, and a production image build. The integration suite verifies database-backed booking conflict behavior. Payment/expiry races and Supabase RLS migration execution remain outside the current CI run.

The integration suite writes appointment records and requires a disposable PostgreSQL database with fixtures. CI uses an ephemeral PostgreSQL service, runs migrations and integrity SQL, seeds that isolated database, and executes the booking suite. A successful run does not prove deployed database state, external identity behavior, payment settlement/expiry races, or provider refunds.

## Current verification procedure

After reviewing environment files and target database safety, run:

```powershell
npm run lint
npm run typecheck
npx --no-install prisma validate
npx --no-install vitest run tests/unit
```

For integration or API verification, record the database/environment, fixture strategy, command, date, output, and cleanup. Never point a destructive test at a shared or production database. The integration test suite and `db:seed` can modify data.

## Evidence standard

For each result, preserve the commit and working-tree state, command, relevant output, tool versions, environment type, and limitations. Report failures as well as passes. Treat an assertion, test file, CI workflow definition, or planned protocol as authored verification material—not as an executed result. Do not claim overall coverage percentage without measuring and defining it.

## Quality limits

The existing test history does not establish browser accessibility, complete role-based route coverage, deployment configuration, data restoration, availability under load, or clinically safe scheduling decisions. Regression work should prioritize actor/resource authorization, booking boundary and concurrency behavior, payment event ordering, stale holds, and privacy-preserving responses.

