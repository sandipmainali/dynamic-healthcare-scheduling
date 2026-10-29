# Architecture report

Evidence date: 2026-10-29 (Asia/Katmandu). Branch: `v1`. Source HEAD: `60a23510395aee3bc7b3c80818ea002736eab06e`. The audited working tree contains pre-existing modified and untracked source; HEAD alone does not reproduce it.

This is a static source assessment. No application, database, identity, payment, storage, scheduler or production service was exercised. No product tests were run. Classification definitions and the claim register are in [implementation-evidence.md](implementation-evidence.md). All source line references are one-based and relative to the repository root; links open source files, with ranges stated in adjacent text.

## Implemented structure

**IMPLEMENTED AND VERIFIED, static structure only:** a Next.js App Router application combines server-rendered layouts, client components, versioned HTTP handlers, service classes and a PostgreSQL data layer. It is one application codebase, not evidence of independently deployed microservices.

| Layer | Direct implementation evidence | What remains unknown |
| --- | --- | --- |
| Pages and client UI | [app/layout.tsx](../app/layout.tsx), `RootLayout`, lines 1–26; [booking-wizard.tsx](../src/components/booking-wizard.tsx), `BookingWizard`, lines 72–504 | Rendered behavior, browser compatibility and completed user journeys |
| HTTP boundary | [appointments/route.ts](../app/api/v1/appointments/route.ts), `GET/POST`, lines 14–67; 67 route files inventoried under `app/api/v1/` | Deployed route availability and comprehensive authorization behavior |
| Identity and application roles | [require-user.ts](../src/server/auth/require-user.ts), lines 14–98; [mfa.ts](../src/server/auth/mfa.ts), lines 31–56 | Actual identity-provider policies and session behavior |
| Business logic | [booking-service.ts](../src/server/services/booking-service.ts), `BookingService`, lines 55–474; [waitlist-service.ts](../src/server/services/waitlist-service.ts), lines 46–461 | Business-rule correctness under failures and concurrent requests |
| Database access | [db.ts](../src/server/db.ts), `createPrismaClient`, lines 1–15; [schema.prisma](../prisma/schema.prisma), lines 1–8 | Effective database role, migrations, grants, RLS and live constraints |
| External integrations | [payment-service.ts](../src/server/services/payment-service.ts), lines 119–225,253–459; [medical-document-service.ts](../src/server/services/medical-document-service.ts), lines 28–40,56–92,143–160 | Operational configuration, provider responses and reconciliation |
| Scheduled processing | [scheduled-jobs.yml](../.github/workflows/scheduled-jobs.yml), lines 5–8,30–37; [expire-holds/route.ts](../app/api/v1/jobs/expire-holds/route.ts), lines 10–21 | Whether scheduling runs, its delays, monitoring and recovery |

Application APIs use Prisma directly; there is no demonstrated per-request propagation of Supabase identity into the PostgreSQL connection in `src/server/db.ts`. Therefore Supabase RLS must not be assumed to protect every Prisma operation. Supabase administrative operations use a separate client in [admin.ts](../src/lib/supabase/admin.ts), `createAdminSupabase`, lines 3–10.

## Framework and dependencies actually used

Installed package manifests inspected during the audit identify Next 16.4.1, React 19.2.8, Prisma Client 7.10.0, Supabase SSR 0.12.5, Stripe 22.6.2 and Vitest 4.1.11. These are local installed versions, not proof that a deployed build uses them.

Usage is supported by imports and calls, not package names alone: React hooks in `BookingWizard`; Next layout/response APIs in `app/layout.tsx` and appointment routes; PrismaPg in `src/server/db.ts`; Supabase SSR and `getUser()` in `require-user.ts`; Stripe session/webhook methods in `PaymentService`; Zod schemas in [appointment.ts](../src/server/validation/appointment.ts), lines 1–21; date-fns timezone conversion in `AvailabilityService.listSlots`; and the Tailwind import in [globals.css](../app/globals.css), line 1. TypeScript strict checking is configured in [tsconfig.json](../tsconfig.json). Dependency vulnerability status and reproducibility of a fresh install are **UNKNOWN**.

## Architecture diagram source

The diagram represents observed code connections, not a verified hosting topology. Each edge is supported by the source table above. The job caller is workflow configuration, not proof of live execution.

```mermaid
flowchart LR
  Browser["Browser: React client components"]
  Pages["Next.js pages and server layouts"]
  API["Next.js API route handlers"]
  Guards["Application role and MFA guards"]
  Services["Booking, availability, waitlist and other services"]
  Prisma["Prisma Client with PostgreSQL adapter"]
  DB[("PostgreSQL: schema plus supplemental SQL")]
  Auth["Supabase Auth"]
  Storage["Supabase Storage"]
  Stripe["Stripe checkout and signed callbacks"]
  Esewa["eSewa checkout and status verification"]
  Jobs["Configured scheduled workflow"]

  Browser --> Pages
  Browser --> API
  Browser --> Auth
  Pages --> Guards
  Pages --> Prisma
  API --> Guards
  Guards --> Auth
  Guards --> Prisma
  API --> Services
  API --> Prisma
  Services --> Prisma
  Prisma --> DB
  Services --> Storage
  Services --> Stripe
  Services --> Esewa
  Stripe --> API
  Esewa --> API
  Jobs --> API
```

Mermaid source was reviewed; no diagram renderer was executed.

## Architectural limits

**PARTIALLY IMPLEMENTED:** availability listing and booking acceptance are separate paths; creation does not revalidate recurring rules (`BookingService.create`, lines 62–245). Some writers use different locking strategies; transfer/reschedule operations are not one atomic transaction (`DoctorStatusService.decideTransfer`, lines 304–372). The outbox processor changes local delivery states without external delivery (`OutboxService.processPending`, lines 10–36).

**PLANNED:** a learned duration service is explicitly deferred in [duration-estimator.ts](../src/server/services/duration-estimator.ts), line 31. Current inference is deterministic arithmetic, lines 38–43.

**UNKNOWN:** actual deployment topology, active release, infrastructure controls, backup recovery, scale, performance, clinical fitness and compliance. [Dockerfile](../Dockerfile), lines 20–32, and [next.config.ts](../next.config.ts) describe build/runtime intentions only.
