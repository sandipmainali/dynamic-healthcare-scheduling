# Local setup and environment reference

Sources: [scripts](../../package.json), [config](../../prisma.config.ts), [db](../../src/server/db.ts), [env schema](../../src/server/env.ts), [Compose](../../docker-compose.yml), [template](../../.env.example). Commands below are instructions; only checks in [verification report](../testing/TEST_COVERAGE.md) were executed.

## Prerequisites and installation

Node 22 is the Docker/CI baseline; audit host 22.17.1/npm 10.9.2. No package engines declaration was found. Use the committed npm lockfile.

~~~powershell
npm ci
Copy-Item .env.example .env
~~~

Do not overwrite an existing environment file. Every template assignment is commented: enable the required names manually and use your own values. Do not copy real secrets into documentation or commits. Next reads .env.local/.env; tooling imports dotenv/config (normally .env). Confirm the application, migration, SQL tools and seed target the intended disposable database.

Prisma 7.10.1 currently pins a vulnerable `mysql2` patch, although this project uses PostgreSQL. `package.json` overrides only Prisma CLI's transitive `mysql2` to patched 3.27.0; retain the override until Prisma publishes a compatible fixed dependency, then reassess it. The CLI remains a development dependency, and `npm audit --omit=dev` should be checked separately from the full development-tool audit.

## Choose the development database topology

**Local PostgreSQL only:**

~~~powershell
docker compose up -d postgres
npm run db:generate
npm run db:migrate:deploy
npm run db:integrity
~~~

Compose is a development-only PostgreSQL 16 service with persistent named volume and exposed port 5432. It has no Auth schema/provider. Database-only service tests can be designed here; full patient login requires a corresponding Supabase environment, not an unrelated hosted Auth project writing somewhere else.

**Supabase-backed full app:** use a disposable Supabase project, application DATABASE_URL and direct migration DIRECT_URL to the **same database**, then generate, apply Prisma migrations, integrity SQL, and:

~~~powershell
npm run db:supabase
~~~

This requires Supabase auth.users and sufficient SQL privileges; apply-supabase replays every SQL file without its own migration ledger. Configure Auth Site URL/redirect allow-list, email confirmation/SMTP and MFA in that test project. Those provider settings were not verified in the audit. Newest SQL seeds PATIENT; privileged onboarding provisions other role rows through its endpoints; use reviewed non-destructive operational fixtures for staff/demo data.

Clean replay/upgrade caveats are documented in [integrity review](../database/DATA_INTEGRITY.md). Do not substitute db push or reset for migration review. For development of a new change the script is `npm run db:migrate -- --name <descriptive_name>`; it may create a shadow database and should not target production.

## Environment reference

Only names/purposes/conditional requirements are listed; no values are disclosed.

| Name | Purpose / requirement | Evidence |
| --- | --- | --- |
| DATABASE_URL | Required Prisma runtime pg connection; direct application queries | src/server/db.ts |
| DIRECT_URL | Preferred migration/SQL connection; fallback DATABASE_URL in Prisma config/apply scripts; current seed specifically uses DIRECT_URL | prisma.config.ts, apply tools, seed.ts |
| NEXT_PUBLIC_SUPABASE_URL | Required identity/browser/server/storage project URL | src/lib/supabase/* |
| NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY | Public provider key, required browser/SSR identity | src/lib/supabase/* |
| SUPABASE_SERVICE_ROLE_KEY | Secret server-only invitation/bootstrap/storage administrative operations | src/lib/supabase/admin.ts |
| IDEMPOTENCY_HASH_SECRET | Optional server-only key (minimum 32 characters) for booking request HMAC fingerprints; if omitted, DATABASE_URL supplies the key. Keep the selected key stable while booking request IDs may be retried. | src/server/services/booking-service.ts, src/server/env.ts |
| NEXT_PUBLIC_APP_URL | Payment return origin (PaymentService requires it); smoke URL fallback; env helper default does not cover direct PaymentService reads | payment-service.ts, api-smoke.ts |
| SUPERADMIN_BOOTSTRAP_SECRET | Temporary protected bootstrap key; remove/rotate after reviewed initial admin operation | bootstrap/route.ts |
| CRON_SECRET | Required production job authentication; optional/unprotected when absent outside production | auth/cron.ts |
| NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY | Browser Stripe Elements; public build-time config | stripe-card-payment.tsx |
| STRIPE_SECRET_KEY | Server Stripe SDK secret | payment-service.ts |
| STRIPE_WEBHOOK_SECRET | Raw-body Stripe event authenticity | payment-service.ts |
| ESEWA_MERCHANT_CODE | eSewa signing/status merchant code | payment-service.ts |
| ESEWA_SECRET | eSewa HMAC secret | payment-service.ts |
| ESEWA_STATUS_URL | Optional status API endpoint override; absent from template/env schema; checkout host is separately hard-coded test endpoint | payment-service.ts |
| HOLD_TTL_SECONDS | Hold TTL default 600; BookingService Number reads at module load, not validated through getEnv | booking-service.ts |
| CASH_PAYMENT_GRACE_MINUTES | Clinic cash reservation deadline after scheduled start; default 30 minutes, validated from 0 to 1440 | env.ts, payment-service.ts |
| REMINDER_LEAD_MINUTES | Reminder horizon default 60, positive integer in getEnv | env.ts/outbox-service.ts |
| NO_SHOW_GRACE_MINUTES | Minutes after scheduled appointment end before reception attendance review; default 15, range 0–1440 | env.ts, reception-service.ts |
| BREVO_API_KEY | Optional server-only Brevo transactional API key; required by the outbox email worker | env.ts, email/brevo.ts |
| BREVO_SENDER_EMAIL | Verified sender address for Brevo transactional messages | env.ts, email/brevo.ts |
| BREVO_SENDER_NAME | Sender display name for Brevo transactional messages | env.ts, email/brevo.ts |
| DEFAULT_TIMEZONE | Env schema default Asia/Kathmandu; no central runtime consumption found beyond parsed value | env.ts |
| SEED_PASSWORD | Optional demo identity password override; seed has fallback and prints password | seed.ts; do not use production |
| API_BASE_URL | Optional HTTP smoke target; overrides app URL/default localhost | scripts/api-smoke.ts |
| NODE_ENV | Framework runtime mode; affects cookie/cron behavior | auth/cron.ts, trusted-device.ts |
| APP_URL | GitHub repository secret used only by scheduled workflow (different from runtime NEXT_PUBLIC_APP_URL) | scheduled-jobs.yml |
| PORT | Standalone image listening port configured by Docker | Dockerfile |
| NEXT_TELEMETRY_DISABLED | Build/runtime telemetry setting in Dockerfile | Dockerfile |

Feature-specific provider variables are optional in env.ts but required by actual feature code. getEnv is used by reminder enqueue; it is not a comprehensive startup validation layer. Public Next variables are embedded during build; supplying them only after building the image may not configure browser bundles.

### Brevo notification email

The outbox worker uses Brevo's REST API (`/v3/smtp/email`); `BREVO_API_KEY` must be a transactional API key, not an SMTP login/password. Verify the sender address in Brevo and set the three variables above in the server/runtime environment (never prefix them with `NEXT_PUBLIC_`). The API key currently shown as a placeholder in local configuration is not usable. The worker retries provider failures and moves messages to `DEAD_LETTER` after eight attempts; inspect `outbox_messages.last_error` and replay only after correcting the provider/configuration issue. Do not send a test email to production patients; use a controlled test recipient.

The existing scheduled GitHub Actions workflow invokes `expire-waitlist` and `process-outbox` every five minutes on a best-effort basis. Its repository secrets `APP_URL` and `CRON_SECRET` must be configured. This is not a hard latency guarantee; choose a Vercel plan that supports a five-minute Cron schedule or configure `pg_cron`/`pg_net` with the job secret stored in Supabase Vault when stronger scheduling guarantees are required. No Supabase Database Webhook is required for application-originated appointment or waitlist changes because their outbox records are written in the same transaction.

### Medical document uploads

Malware scanning is temporarily disabled. The application still limits uploads to structurally validated PDF/JPEG/PNG files, 3 MiB each, enforces multipart body limits, and verifies that the Supabase bucket is private and restricts allowed MIME types. New database rows are explicitly marked `NOT_SCANNED`; the uploader warns patients to upload only files from sources they trust. This is not equivalent to malware scanning and must not be described as virus-approved or malware-free. Restore a maintained private malware scanner before treating these uploads as malware-screened.

The migration marks pre-existing documents `REJECTED` because their scan history cannot be established. They are not downloadable, visible to clinicians, or attachable. Patients can upload a fresh copy; unshared legacy rows can be removed. Do not manually mark legacy rows approved without scanning the exact stored bytes first.

## Optional demo data

`npm run db:seed` is **destructive**: it deletes application tables, creates test Auth identities when service-role config exists, and prints its password. It is not transactional and does not comprehensively clear newer restricted tables, so populated modern schemas may fail after partial deletion. Do not run on shared/real data. The audit did not run it.

The existing DB tests assume seed-specific IDs. Prepare fixtures in a purpose-built disposable database and fix test isolation before relying on these tests. No seed credential/account values are repeated here.

## Run and verify

~~~powershell
npm run dev
~~~

Open /login or /signup. Process probe: /api/v1/health/live. DB probe: /api/v1/health (503 when query fails). A liveness 200 says nothing about Auth/storage/payment configuration.

~~~powershell
npm run lint
npm run typecheck
npx --no-install prisma validate
npx --no-install vitest run tests/unit
~~~

`npm test` includes DB mutations. `npm run test:api` contacts its configured target and assumes demo fixtures. Never run either blindly against existing environment settings.
