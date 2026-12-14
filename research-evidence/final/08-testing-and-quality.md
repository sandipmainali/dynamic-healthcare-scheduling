# Testing and quality evidence

## Test structure

The repository contains unit tests under [`tests/unit/`](../../tests/unit) and a database-backed booking integration suite under [`tests/integration/`](../../tests/integration). Unit coverage includes scheduling rules, validation, authentication helpers, payment logic, patient profile requirements, and other service behavior. Test files are evidence that checks were authored; they do not establish that they pass in the current checkout.

## Dated results

The latest recorded run, dated 1 November 2026, reported **80 unit tests passing across 15 files**. Raw tool transcripts were removed during evidence curation, so this is a dated reported result rather than a retained machine log. The current working tree contains **26 unit-test files**, including additions made after that run. The 1 November result must not be presented as a pass for those later changes. On 14 December 2026, a focused set of 19 unit tests across seven files passed, along with TypeScript typecheck and Prisma schema validation; no database-backed concurrency run was available. A focused current-checkout regression run on 14 December 2026 is recorded in the project status report; it does not cover the full suite or database-backed concurrency.

The integration suite writes appointment records and has historically required a configured `DATABASE_URL`. It must only be run against a known, disposable database with reviewed fixtures. A successful unit run does not prove transaction isolation, exclusion-constraint installation, external identity behavior, payment settlement, or provider refunds.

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

