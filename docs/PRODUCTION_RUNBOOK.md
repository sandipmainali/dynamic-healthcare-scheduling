# Production release runbook

This application handles appointment and health-record data. A green build is not approval to
store real patient data. Production release requires the operational, clinical, security, and
legal owners to sign off the gates below.

## Recommended architecture: Vercel + Supabase

For this Next.js application, the recommended first production deployment is:

- Vercel for the Next.js application, API route handlers, preview deployments, and HTTPS.
- Supabase for managed PostgreSQL, Auth, storage, backups, and database operations.
- Scheduled jobs: Vercel Hobby only allows daily crons, so `.github/workflows/scheduled-jobs.yml` calls the four job endpoints every 5 minutes (set repo secrets `APP_URL` and `CRON_SECRET`). On Vercel Pro, add per-minute `crons` entries to `vercel.json` (Bearer auth is already supported) and delete the workflow.
- Stripe/eSewa and a separate email/SMS provider for external delivery.

Do not run PostgreSQL inside Vercel or commit a database container to production. Use the Docker
path below for local development and portable non-Vercel hosting.

## Architecture baseline

- Run the Next.js container from the repository `Dockerfile` behind a managed HTTPS load balancer.
- Use managed PostgreSQL/Supabase with point-in-time recovery, encrypted storage, TLS-only
  connections, and a separate migration connection (`DIRECT_URL`).
- Keep Supabase Auth, Stripe/eSewa, email/SMS, and the scheduler in separate managed services.
- Store all secrets in the deployment platform's secret manager. Never put production values in
  GitHub Actions variables, Docker layers, logs, or `.env` files.
- Configure the load balancer liveness probe as `GET /api/v1/health/live` and the readiness probe
  as `GET /api/v1/health`. Readiness returns `503` when PostgreSQL is unavailable.
- For Vercel, configure `CRON_SECRET`; Vercel sends it as `Authorization: Bearer ...` and the job
  handlers accept that format as well as the local `x-cron-secret` header.

## Required prerequisites

### Product and clinical operations

- A named clinic owner, clinical safety owner, privacy officer, and on-call engineer.
- Written workflows for booking, cancellation, refunds, doctor substitution, no-shows, and
  downtime/manual recovery.
- UAT evidence for patient, doctor, receptionist, admin, and super-admin role paths.
- Accessibility review (keyboard, screen reader, contrast, errors) and supported browser matrix.

### Infrastructure and data

- Separate development, staging, and production projects, databases, Supabase Auth tenants, and
  payment credentials.
- PostgreSQL backups with a tested restore and recovery-point/recovery-time objective.
- Network access controls, TLS certificates, DNS, domain/email sender, and timezone policy.
- Monitoring, alert routing, log retention, and an incident response procedure.
- Data retention, deletion/export, consent, breach response, and applicable Nepal privacy/legal
  review. Do not claim HIPAA compliance without an actual legal and control assessment.

### Secrets

At minimum, production needs `DATABASE_URL`, `DIRECT_URL`, Supabase URL and publishable key,
`SUPABASE_SERVICE_ROLE_KEY`, `CRON_SECRET`, `NEXT_PUBLIC_APP_URL`, and payment/webhook secrets
for the enabled payment methods. Rotate the one-time `SUPERADMIN_BOOTSTRAP_SECRET` immediately
after first bootstrap, or remove it from the environment.

### Medical document uploads

- Malware scanning is temporarily disabled. Uploads are structurally validated and stored privately but are explicitly marked `NOT_SCANNED`; this is a temporary risk acceptance, not malware approval.
- Confirm the Supabase `medical-documents` bucket is private and limited to PDF/JPEG/PNG and 3 MiB objects. The application rechecks privacy and MIME restrictions before upload and issuing a signed URL.
- Add distributed per-user and per-IP upload rate limits at the ingress/gateway; application size and file-count checks do not replace abuse throttling.
- Apply both document-status migrations before rollout. Existing files marked `REJECTED` remain unavailable; do not make those legacy files accessible without revalidation and the clinic's acceptance of the malware risk.
- Verify staging behavior for valid, malformed, oversized, and unauthorized uploads. Ensure status `NOT_SCANNED` remains visible and the UI clearly warns users that files are not virus-scanned.

## Vercel deployment procedure

1. Create separate Supabase projects for staging and production. Enable Auth settings, email
   redirects, MFA policy, storage policies, RLS, backups, and the required database migrations.
2. Create a Vercel project from this GitHub repository. Set the framework to Next.js and keep the
   root directory at the repository root.
3. Add environment variables separately for Preview, Development, and Production. At minimum set
   `DATABASE_URL` to the Supabase transaction pooler URL, `DIRECT_URL` to the direct migration
   URL, Supabase keys, `CRON_SECRET`, `NEXT_PUBLIC_APP_URL`, and enabled payment secrets.
4. Apply migrations from a controlled operator environment with:

   ```bash
   npx prisma migrate deploy
   npm run db:integrity
   ```

   Use `DIRECT_URL` for both commands. Do not run `prisma migrate dev` against production.
   The rate-limit bucket table is created by the Prisma migrations. Keep the scheduled
   `expire-holds` job enabled; it releases expired appointment holds and removes old rate-limit
   buckets.
5. Deploy a Preview branch and run smoke tests. Promote the same commit to Production only after
   UAT and release-gate approval.
6. Confirm the scheduled-jobs workflow (or Vercel Cron on Pro) succeeds and inspect first invocations in
   Vercel logs.
7. Configure Stripe and eSewa webhook URLs against the production domain and verify signatures
   with test events before accepting live payments.

Vercel's Git integration creates preview deployments for changes and production deployments for
the production branch. The repository workflow remains useful as an independent quality gate;
Vercel should only promote commits that pass the required checks.

## CI/CD flow

1. Every pull request runs ESLint, TypeScript, Prisma validation, migration application, integrity
   SQL, and unit tests.
2. A merge to `main` builds an immutable image tagged with the commit SHA and publishes it to
   GHCR. The `latest` tag is only a convenience pointer; deploy by SHA.
3. The deployment platform promotes that image to staging, injects staging secrets, and runs
   smoke tests against `/api/v1/health/live` and `/api/v1/health`.
4. A production approval promotes the same image digest. Do not rebuild between staging and
   production.
5. Run `npm run db:migrate:deploy` once, using `DIRECT_URL`, before starting the new application
   revision. Migrations must be backward-compatible with the currently running revision.
6. Run post-deploy smoke tests, inspect error rate and database health, then announce the release.

The workflow intentionally does not contain provider-specific deployment credentials. For Vercel,
use the repository integration and protected Production environment. For container platforms,
connect the GHCR image to the chosen platform (for example Kubernetes, ECS, Cloud Run, or a
managed container service) and require an explicit production environment approval there.

## Release gates

- No unresolved critical/high security findings.
- All migrations applied successfully in staging from a clean database and against a production
  clone/snapshot.
- Booking concurrency, payment webhook idempotency, authorization, and audit-log tests pass.
- Stripe/eSewa test webhooks, refund paths, reminder jobs, and cron authentication are verified.
- Restore drill completed and rollback image identified.
- Dashboards and alerts are tested, including database down, webhook failure, and elevated 5xx.

## Rollback

1. Stop promotion and route traffic to the last known-good image SHA.
2. If the migration is backward-compatible, keep it and roll back only the application image.
3. Never run an ad-hoc destructive down migration in production. Use a forward fix for schema
   changes, or restore to a verified point-in-time only under the incident procedure.
4. Reconcile payments, appointments, notifications, and outbox records after recovery.
5. Record the incident, affected records, user communication, and corrective action.

## Next mandatory hardening before real patient data

Complete resource-level authorization tests, rate limiting, comprehensive RLS validation,
structured redacted logs, metrics/tracing/alerting, notification outbox delivery and retries,
eSewa callback verification, field-level encryption/key management where required, and a formal
privacy/security assessment. These are release blockers, not optional future enhancements.
