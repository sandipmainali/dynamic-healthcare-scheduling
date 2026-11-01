# Technology stack and version evidence

Versions below are **locked and locally installed**, verified by package-lock and package metadata reads. They are not production runtime versions. Declared semver ranges may allow later updates; the lockfile is the snapshot evidence. No package installation/update was performed.

| Dependency | Locked / installed version | Lock evidence | Observed use |
|---|---|---|---|
| `next` | 16.4.1 / 16.4.1 | [package-lock.json:7557–7558](../../package-lock.json#L7557-L7558) | App Router pages/handlers, headers/navigation and standalone build; app/layout.tsx, app/api/v1/**, next.config.ts |
| `react` | 19.2.8 / 19.2.8 | [package-lock.json:8276–8277](../../package-lock.json#L8276-L8277) | Interactive components/hooks and server-component rendering; src/components/booking-wizard.tsx |
| `react-dom` | 19.2.8 / 19.2.8 | [package-lock.json:8285–8286](../../package-lock.json#L8285-L8286) | Next React DOM rendering dependency; no independent rendering architecture inferred |
| `typescript` | 5.9.3 / 5.9.3 | [package-lock.json:9375–9376](../../package-lock.json#L9375-L9376) | Strict/noEmit compiler configuration and application types; tsconfig.json |
| `tailwindcss` | 4.3.3 / 4.3.3 | [package-lock.json:9111–9112](../../package-lock.json#L9111-L9112) | Utility styles / app/globals.css import |
| `@tailwindcss/postcss` | 4.3.3 / 4.3.3 | [package-lock.json:2940–2941](../../package-lock.json#L2940-L2941) | postcss.config.mjs plugin |
| `prisma` | 7.10.0 / 7.10.0 | [package-lock.json:8158–8159](../../package-lock.json#L8158-L8159) | Schema/client generation and migration scripts; prisma.config.ts, package.json |
| `@prisma/client` | 7.10.0 / 7.10.0 | [package-lock.json:1888–1889](../../package-lock.json#L1888-L1889) | Generated client runtime backing local generated client |
| `@prisma/adapter-pg` | 7.10.0 / 7.10.0 | [package-lock.json:1876–1877](../../package-lock.json#L1876-L1877) | PrismaPg runtime adapter in src/server/db.ts |
| `@supabase/ssr` | 0.12.5 / 0.12.5 | [package-lock.json:2613–2614](../../package-lock.json#L2613-L2614) | Browser/server clients and session middleware |
| `@supabase/supabase-js` | 2.112.4 / 2.112.4 | [package-lock.json:2638–2639](../../package-lock.json#L2638-L2639) | Admin Auth/Storage client in src/lib/supabase/admin.ts |
| `@stripe/react-stripe-js` | 6.12.0 / 6.12.0 | [package-lock.json:2535–2536](../../package-lock.json#L2535-L2536) | CheckoutProvider/payment interface in stripe-card-payment.tsx |
| `@stripe/stripe-js` | 9.17.0 / 9.17.0 | [package-lock.json:2549–2550](../../package-lock.json#L2549-L2550) | Browser Stripe loader in stripe-card-payment.tsx |
| `stripe` | 22.6.2 / 22.6.2 | [package-lock.json:9045–9046](../../package-lock.json#L9045-L9046) | Server checkout/webhook/status SDK in payment-service.ts |
| `pg` | 8.23.0 / 8.23.0 | [package-lock.json:7929–7930](../../package-lock.json#L7929-L7930) | PostgreSQL adapter dependency and supplemental SQL runners |
| `zod` | 4.4.3 / 4.4.3 | [package-lock.json:10175–10176](../../package-lock.json#L10175-L10176) | Actual payload/env schemas in src/server/validation and env.ts |
| `date-fns` | 4.4.0 / 4.4.0 | [package-lock.json:4847–4848](../../package-lock.json#L4847-L4848) | Date helpers for schedule/day computations |
| `date-fns-tz` | 3.2.0 / 3.2.0 | [package-lock.json:4857–4858](../../package-lock.json#L4857-L4858) | Clinic-zone conversion in wall-time/availability/booking |
| `dotenv` | 17.4.2 / 17.4.2 | [package-lock.json:4989–4990](../../package-lock.json#L4989-L4990) | Environment loading in DB/Prisma scripts; private values not inspected |
| `vitest` | 4.1.11 / 4.1.11 | [package-lock.json:9895–9896](../../package-lock.json#L9895-L9896) | Actual unit/integration test definitions and vitest.config.ts |
| `eslint` | 9.39.5 / 9.39.5 | [package-lock.json:5352–5353](../../package-lock.json#L5352-L5353) | Lint command/configuration |
| `eslint-config-next` | 16.4.1 / 16.4.1 | [package-lock.json:5413–5414](../../package-lock.json#L5413-L5414) | Next web-vitals/TypeScript lint configuration |
| `tsx` | 4.23.13 / 4.23.13 | [package-lock.json:9265–9266](../../package-lock.json#L9265-L9266) | Script runner for migration/seed/smoke commands |

## Runtime and platform

| Item | Source/observation | Meaning and limit |
|---|---|---|
| Local Node | `node --version` observed v22.17.1 during this documentation task | Actual local CLI observation only; no application executed. |
| Build/CI Node | [Dockerfile:1–20](../../Dockerfile#L1-L20), [.github/workflows/ci-cd.yml:37–41](../../.github/workflows/ci-cd.yml#L37-L41) | Node major 22 configured; exact image digest/production version UNKNOWN. |
| PostgreSQL | [docker-compose.yml:1–20](../../docker-compose.yml#L1-L20), CI service definition in [.github/workflows/ci-cd.yml:21–34](../../.github/workflows/ci-cd.yml#L21-L34) | Major 16 configured locally/CI; live server version UNKNOWN. |
| Supabase Auth / Storage | Actual SDK calls, [src/lib/supabase/admin.ts:3–10](../../src/lib/supabase/admin.ts#L3-L10), [src/lib/supabase/browser.ts:3–8](../../src/lib/supabase/browser.ts#L3-L8) | Service implementation/configuration/hosted version UNKNOWN. |
| Stripe / eSewa / cash | [src/server/services/payment-service.ts:25–174](../../src/server/services/payment-service.ts#L25-L174), [src/server/services/payment-service.ts:253–390](../../src/server/services/payment-service.ts#L253-L390) | Actual branches; eSewa checkout is UAT URL, no production settlement verified. |
| Docker/GitHub Actions | Repository Docker/workflows | Tool/deployment definitions, not active hosting proof. |
| Vercel | [vercel.json:1](../../vercel.json#L1) | Schema reference only, no verified deployed project. |
| Redis / external ML / video SDK / enterprise SSO | No authored integration found | Not implemented because a package/platform might support it. |

## Reasons for use: evidence versus interpretation

**Documented configuration/usage:** Prisma schema and generated client support typed PostgreSQL access; Pg adapter is explicitly selected. Supabase factories handle identity/storage. Stripe components/server service handle provider checkout. Zod schemas perform actual validation. Tailwind import/plugin and utility classes implement styles. These are code-observed responsibilities.

**Original technology-selection rationale: UNKNOWN unless a code/document statement explicitly records it.** Do not invent interviews, comparative experiments, cost justifications or benchmark superiority. “Chosen for scalability/security/ease of use” is not a research result. TypeScript strictness or modular services can be discussed as engineering characteristics, not proven maintainability improvement.

The duration file explicitly describes deterministic estimation pending a future ML service, but no service integration exists ([src/server/services/duration-estimator.ts:31–43](../../src/server/services/duration-estimator.ts#L31-L43)). This is comment-level planned intent only.

## Compatibility and configuration notes

Next 16 local guides govern caching/proxy/CSP conventions, not recalled older-version assumptions. [node_modules/next/dist/docs/01-app/01-getting-started/15-route-handlers.md:49–51](../../node_modules/next/dist/docs/01-app/01-getting-started/15-route-handlers.md#L49-L51), [node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/middleware.md:11–13](../../node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/middleware.md#L11-L13). The current project does not enable Cache Components in next.config.ts; do not document newer defaults as configured features.

Prisma commands use prisma.config.ts, and legacy package seed metadata differs ([package.json:13–25](../../package.json#L13-L25), [prisma.config.ts:4–12](../../prisma.config.ts#L4-L12)). Current runtime uses Prisma 7 APIs; no ORM/framework upgrade was performed.

Dependency advisories, licenses/compliance review, runtime platform hardening and reproducible successful builds remain UNKNOWN. [Quality](08-testing-and-quality.md) records definitions, [installation](11-installation-and-environment.md) describes unexecuted isolated setup.

