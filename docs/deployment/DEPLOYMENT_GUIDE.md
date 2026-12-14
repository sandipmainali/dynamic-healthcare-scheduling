# Deployment guide

**Configuration review, not an executed deployment.** Source commit 6e518ac. [Production gates](../engineering/PRODUCTION_READINESS.md) must be satisfied before real data. Retained [runbook](../PRODUCTION_RUNBOOK.md) contains useful operational intent; current checked-in configuration below takes precedence over its stale claims.

## Available paths

| Path | Repository evidence | Unverified limits |
| --- | --- | --- |
| Node/Next | package build=next build; start=next start; standalone Next output | Build/runtime not executed in audit |
| Container | Node 22 Alpine multi-stage, non-root UID 1001, port 3000, standalone server.js | No healthcheck/image scan/rollout/migration in image; build-time public vars not supplied explicitly |
| Vercel | vercel.json contains only schema metadata; GitHub HTTP scheduler is present | No checked-in Vercel cron schedules or verified account/project deployment |
| AWS EC2 | No infrastructure/EC2 manifest found | Historical cloud suggestions are not configured infrastructure |

## Reviewed release procedure

On a controlled staging target, after completing critical tasks:

1. Select actual release branch/commit and approved secret manager. Build public browser configuration with the artifact; keep service/DB/payment secrets server-only.
2. Run clean install, client generation, lint/type/schema/unit, isolated integration/security/browser checks and production build.
3. Back up and rehearse recovery. Apply reviewed Prisma migrations, supplemental integrity SQL and Supabase trigger/policy SQL **in that order**, against the intended database. Avoid seed/reset.
4. Verify catalog invariants/indexes, grants/RLS, exact Auth callback URLs/SMTP/MFA, private medical bucket and provider test-mode configuration.
5. Deploy tested immutable artifact with rollback plan; verify process/DB health and real isolated patient/staff/payment journeys.
6. Configure observable job calls, delivery/reconciliation/backup alerts and release sign-offs. Promote only with linked acceptance evidence.

Actual build commands:

~~~powershell
npm ci
npm run db:generate
npm run build
npm start
~~~

Container recipe:

~~~powershell
docker build -t healthcare-scheduling:review .
docker run --rm -p 3000:3000 --env-file .env healthcare-scheduling:review
~~~

These instructions are for a reviewed staging configuration. The image build currently has placeholder database URLs but no explicit public Supabase/Stripe build arguments. .dockerignore excludes .env*; an env-file passed at run time cannot repair already inlined browser public variables. Validate the artifact's public configuration under DEVOPS-002 before using this recipe as a full deployment.

No automatic schema migration/seed/deploy is part of Docker CMD. The runtime image does not bundle a general migration operator environment; run SQL tooling separately from a controlled release environment.

## CI and branch mismatch

[ci-cd.yml](../../.github/workflows/ci-cd.yml) runs on pull requests targeting `main` or `v1`, workflow_dispatch and pushes to either branch. Quality job starts disposable PostgreSQL, installs, lints/typechecks/validates, applies Prisma/integrity, seeds isolated fixtures, runs booking integration and unit tests. Build job builds images and publishes on pushes to either branch. It has no app rollout step and does not execute Supabase/RLS/browser tests.

Observed branches: local master/v1, origin/v1 default and origin/master; no `main` branch was present in the remote inventory. GitHub CI/CD is active; PR #2 against `v1` passed quality, PostgreSQL booking tests, and image build on 14 December 2026. The `v1` push and pull request triggers now match the default branch. Image publishing on a branch push and application rollout are not verified by this PR run.

## Background jobs

[scheduled-jobs.yml](../../.github/workflows/scheduled-jobs.yml) declares a five-minute cron offset from the start of the hour plus manual dispatch, retries transient HTTP failures, and POSTs expire-holds, expire-waitlist, send-reminders, process-outbox using repository APP_URL/CRON_SECRET. GitHub reports this workflow as active (2026-12-14). The last recorded scheduled run (2026-10-16) returned HTTP 200 from all four job endpoints; no newer scheduled run was visible during this review. Handler GET aliases exist but are not scheduled by vercel.json.

Configured default hold of 600 seconds and earlier-slot offers of 600 seconds can be affected by delayed five-minute cleanup. Availability reads, booking creation, and payment settlement enforce wall-clock expiry independently of the scheduled sweep. The hold sweeper processes at most 100 expired holds per invocation. Outbox retry/delivery guarantees and alerting still need operational verification.

GitHub only runs scheduled workflows from the default branch and can delay or drop scheduled runs during high load. For production, confirm the active workflow is enabled on the default branch and that `APP_URL` and `CRON_SECRET` are configured as repository secrets. The committed schedule does not establish live uptime or alert delivery. Use **Actions → Scheduled jobs → Run workflow** against staging to confirm the endpoints return HTTP 200. In staging, create a payment hold, leave it unpaid, wait past its expiry, and confirm the appointment transitions to `EXPIRED`, its slot appears again, and any pending Stripe checkout is closed. Review the workflow run and application logs; a committed schedule alone does not prove that repository secrets, workflow permissions, or production reachability are configured.

## Operations still required

DB connection budget/TLS, backup/PITR/restore, restricted logs/audit, secret rotation, provider currency/account availability, external messaging, refund/overpayment reconciliation, document quarantine/retention, runbook rehearsals and clinical/privacy release approval. No hosting uptime, recovery time, or legal compliance is certified here.
