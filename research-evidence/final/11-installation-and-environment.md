# Safe installation and environment guide

**Status:** instructions for later isolated development/evaluation, **NOT EXECUTED** during documentation. A successful clean setup has not been demonstrated by this package. Do not apply these steps to an existing database/project or production service.

## 1. Prerequisites and boundaries

- Use a new disposable checkout/workspace and dedicated synthetic development/evaluation targets. Do not copy existing private .env or production credentials.
- Node major 22 is configured in Docker/CI; lockfile pins dependencies. Full UI additionally requires a dedicated Supabase Auth/Storage project or independently provisioned compatible local stack. Plain Compose PostgreSQL is not the complete Supabase environment.
- PostgreSQL 16 is the configured local/CI major. Migrations require appropriate **development migrator** privileges; runtime least privilege is not provisioned in source and must be verified separately.
- Provider payment testing requires Stripe test mode and eSewa sandbox, never real money. Configure redirect/webhook URLs for only the approved test origin. Provider settings are external prerequisites.
- Preserve logs with no credentials/tokens/clinical data. This task did not inspect private configuration or contact those services.

Evidence: [Dockerfile:1–32](../../Dockerfile#L1-L32), [docker-compose.yml:1–20](../../docker-compose.yml#L1-L20), [src/lib/supabase/browser.ts:3–8](../../src/lib/supabase/browser.ts#L3-L8), [src/lib/supabase/admin.ts:3–10](../../src/lib/supabase/admin.ts#L3-L10).

## 2. Configuration placeholders

These are **names and placeholders only**, not values from any actual environment. Replace them privately for a verified disposable project before using commands. Never publish the completed file.

```dotenv
DATABASE_URL=<DISPOSABLE_RUNTIME_POSTGRESQL_URL>
DIRECT_URL=<DISPOSABLE_MIGRATION_POSTGRESQL_URL>
NEXT_PUBLIC_APP_URL=<APPROVED_LOCAL_OR_TEST_HTTP_ORIGIN>
NEXT_PUBLIC_SUPABASE_URL=<DISPOSABLE_SUPABASE_PROJECT_URL>
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<TEST_PROJECT_PUBLISHABLE_KEY>
SUPABASE_SERVICE_ROLE_KEY=<TEST_PROJECT_SERVER_ONLY_SERVICE_KEY>
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=<STRIPE_TEST_PUBLISHABLE_KEY>
STRIPE_SECRET_KEY=<STRIPE_TEST_SERVER_KEY>
STRIPE_WEBHOOK_SECRET=<TEST_WEBHOOK_SIGNING_SECRET>
ESEWA_MERCHANT_CODE=<SANDBOX_MERCHANT_CODE>
ESEWA_SECRET=<SANDBOX_SIGNING_SECRET>
ESEWA_STATUS_URL=<APPROVED_SANDBOX_STATUS_ENDPOINT>
CRON_SECRET=<RANDOM_DEVELOPMENT_JOB_SECRET>
SUPERADMIN_BOOTSTRAP_SECRET=<TEMPORARY_RANDOM_DEVELOPMENT_BOOTSTRAP_SECRET>
HOLD_TTL_SECONDS=<APPROVED_POSITIVE_INTEGER>
CASH_PAYMENT_GRACE_MINUTES=<APPROVED_INTEGER_IN_SUPPORTED_RANGE>
REMINDER_LEAD_MINUTES=<APPROVED_POSITIVE_INTEGER>
DEFAULT_TIMEZONE=<APPROVED_IANA_TIMEZONE>
```

| Configuration group | Actual consumer / important distinction |
|---|---|
| DB runtime/CLI | [src/server/db.ts:7–15](../../src/server/db.ts#L7-L15), [prisma.config.ts:4–12](../../prisma.config.ts#L4-L12); CLI prefers DIRECT_URL, runtime DATABASE_URL. Explicitly set both; do not rely on fallbacks. |
| Public Supabase values | Browser/server/middleware factories; public publishable key is not the service-role key. |
| Service role | Server admin wrapper only; never NEXT_PUBLIC or a browser bundle value. |
| Stripe keys/webhook | Browser publishable vs server/signing secrets, [src/components/stripe-card-payment.tsx:1–20](../../src/components/stripe-card-payment.tsx#L1-L20), [src/server/services/payment-service.ts:14–20](../../src/server/services/payment-service.ts#L14-L20), [src/server/services/payment-service.ts:355–362](../../src/server/services/payment-service.ts#L355-L362). |
| eSewa | [src/server/services/payment-service.ts:119–174](../../src/server/services/payment-service.ts#L119-L174), [src/server/services/payment-service.ts:188–207](../../src/server/services/payment-service.ts#L188-L207); current checkout URL remains hardcoded UAT. Changing only status URL does not implement a production mode. |
| Cron | [src/server/auth/cron.ts:3–18](../../src/server/auth/cron.ts#L3-L18); missing secret allowed outside production, rejected in production. Set a secret in development too. |
| Bootstrap | [app/api/v1/bootstrap/route.ts:7–35](../../app/api/v1/bootstrap/route.ts#L7-L35); not part of env.ts schema. Temporary setup authority, not a normal user token. |
| Timing/timezone | [src/server/env.ts:3–30](../../src/server/env.ts#L3-L30); some consumers read process.env directly. Validate zone and deadline policy beyond parsing. |

Additional script-only names: API_BASE_URL in smoke script; SEED_PASSWORD in seed. No seed password/default user is included here. ESEWA_STATUS_URL and SUPERADMIN_BOOTSTRAP_SECRET are direct consumers not covered by the central env schema. Placeholder text is not a usable configuration.

## 3. Isolated dependency preparation

Inspect package scripts/lockfile first. `npm ci` runs repository postinstall `prisma generate` ([package.json:13–21](../../package.json#L13-L21)). An explicit review-first sequence in the disposable workspace is:

```text
npm ci --ignore-scripts
npm run db:generate
```

This avoids automatically running all lifecycle scripts before review. If a platform dependency needs an install/build script, inspect and enable that requirement in the isolated workspace; this sequence has not been proven to work on every OS. Do not substitute unpinned installs or upgrade dependencies to make a tutorial work.

No database connection is intended for schema client generation, but configuration imports/readiness must still be checked. Never rely on that as a reason to leave production URLs in the environment.

## 4. Fresh development database / Supabase preparation

**Gate before any database command:** independently verify the resolved destination, disposable project identity, empty/synthetic data and development-only migrator. Current scripts do not enforce this gate. They read configuration and connect directly.

For a full UI use a dedicated Supabase environment with Auth schema/roles/storage present. The Compose service supplies bare Postgres only; Supabase auth/RLS migrations reference auth.users/auth.uid/authenticated and cannot be assumed to run on bare Postgres unchanged.

Current separate commands, only after target/SQL review on a new disposable environment:

```text
npm run db:migrate:deploy
npm run db:integrity
npm run db:supabase
```

- Prisma migrations create relational schema/history.
- Integrity runner reads supplemental exclusion/check/trigger SQL.
- Supabase runner reapplies sorted auth/RLS files without a comprehensive shared migration ledger.
- Inspect actual constraints/triggers/policies/grants afterward. The commands' existence is not evidence of successful fresh/upgrade application. Resolve/rehearse errors rather than edit already applied migration history.
- Do not use `migrate dev` or reset commands against existing environments.

Sources: [prisma/apply-integrity.ts:6–14](../../prisma/apply-integrity.ts#L6-L14), [prisma/apply-supabase.ts:6–20](../../prisma/apply-supabase.ts#L6-L20), [prisma/sql/postgres_integrity.sql:47–96](../../prisma/sql/postgres_integrity.sql#L47-L96). Proper tracked deployment/privilege setup is PLANNED RM03/RM05.

**Do not run the current seed on an existing database:** it deletes domain/audit tables and may create Auth users ([prisma/seed.ts:98–118](../../prisma/seed.ts#L98-L118)). Safe fixture lifecycle is planned, not supplied. Use approved synthetic initialization in a verified fresh target.

## 5. Synthetic application initialization

After Auth SQL is verified installed, create synthetic patient identity through signup/verification in the test project. Initialize a synthetic superadmin only in the isolated project using the source bootstrap contract: POST /api/v1/bootstrap, x-bootstrap-secret header and email/password/displayName fields. Do not put a password in shell history or evidence; use privately generated test credentials. Endpoint checks “no superadmin” but provisioning is not fully atomic, so inspect/reconcile partial failure before retrying. Remove its temporary configured secret afterward.

Use admin workflows to establish active department, invited/approved doctor membership/license profile, staff MFA, effective positive fees and doctor sessions. New booking requires all of these source conditions; a blank schema alone cannot produce usable slots. There is no verified turnkey synthetic setup script in the safe harness yet.

Evidence: [app/api/v1/bootstrap/route.ts:7–35](../../app/api/v1/bootstrap/route.ts#L7-L35), [src/server/services/booking-service.ts:70–186](../../src/server/services/booking-service.ts#L70-L186), [src/server/services/invitation-service.ts:16–33](../../src/server/services/invitation-service.ts#L16-L33). No real account, licensed clinician or institutional deployment is implied by a populated test profile.

## 6. Development/check commands

Only with isolated configuration:

```text
npm run dev
```

UI/auth/provider actions can write data; do not point a development server to an existing private project. Review test mode/storage access before submitting forms.

Explicit static/unit/build checks in the same safe workspace:

```text
npm run lint
npm run typecheck
npx --no-install prisma validate
npx --no-install vitest run tests/unit
npm run build
```

**Do not run npm test or the integration file against an arbitrary configured DB.** It includes tests/integration and the DATABASE_URL-only gate can delete rows. `npm run test:api` also uses configurable URL/fixed seed fixtures and can target a remote service; inspect it before use. No command here was executed for this package.

Next font imports may need build-time network access ([app/layout.tsx:1–13](../../app/layout.tsx#L1-L13)); offline build not verified. Docker/CI lack explicit public browser build configuration, while NEXT_PUBLIC values may be embedded at build time. Do not assume runtime-only injection will fix the client or embed service secrets as build arguments.

## 7. Smoke evidence and troubleshooting

Use synthetic-only checks: liveness/readiness, public catalogue, slot date, verified patient booking/own detail, staff MFA/assignment, sandbox checkout, cash pending versus received, private document access and expiry. Record failures/unknowns. Never label successful readiness SELECT 1 as proof Auth/Storage/payments/jobs/RLS all work.

Missing config, fees, role/status/profile, sessions, supplemental integrity and Supabase trigger can each block the app. Diagnose against source error codes and catalog rather than bypass controls. [Quality](08-testing-and-quality.md), [limitations](12-limitations-and-future-work.md) and [remediation acceptance](../04-test-acceptance-criteria.md) define unresolved work.

No production deployment, credential access, migration, package install or runtime verification was performed while writing this guide.

