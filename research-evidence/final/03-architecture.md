# Application architecture

## Structure

The system is a layered monolith built with the Next.js App Router. It has no separately deployed application API service. Pages, route handlers, server-side services, and database access are part of one application repository.

| Layer | Responsibility |
| --- | --- |
| `app/` | Patient and staff pages, layouts, and versioned HTTP route handlers |
| `src/components/` | Interactive booking, profile, schedule, queue, and administration interfaces |
| `src/server/auth/` | Session identity, local role/status checks, patient/doctor contexts, and MFA policy |
| `src/server/validation/` | Request and domain input validation using Zod |
| `src/server/services/` | Booking, availability, payment, waitlist, notes, documents, and other workflows |
| `src/server/db.ts` and Prisma | PostgreSQL client and persistence model |
| Supabase | Browser/server identity integration and private object storage |
| Payment providers | Stripe and eSewa integration paths; cash is recorded through reception |

Server-rendered pages can query Prisma directly; browser components call the application's route handlers. The split supports a small deployment footprint, but it also means authorization and data selection must be reviewed in both page and API paths.

## Booking and data boundaries

Availability shown to a user is advisory. The server revalidates a booking inside a database transaction, locks the doctor row, derives the duration, checks active availability, blocks, and open offers, and creates the hold and related records. A PostgreSQL exclusion constraint provides same-doctor overlap protection when the supplemental integrity SQL is installed.

Supabase Auth establishes browser identity. The application loads its own role/status context and performs server-side authorization. Prisma currently uses a server-only database-owner connection that bypasses PostgreSQL RLS. A separate Supabase migration denies direct browser-role access to public application tables; this protects the Data API boundary but does not replace authorization in application routes. Deployment evidence and remaining role tests are documented in the [data access model](../../docs/security/DATA_ACCESS_MODEL.md).

External provider calls cannot share an atomic transaction with PostgreSQL. Payment intent creation, webhook processing, file storage, and database updates can fail independently; retry and reconciliation behavior therefore needs operational testing. The project does not claim a complete distributed transaction or fully automated recovery process.

## Deployment artifacts

The repository includes a Node 22 Dockerfile, PostgreSQL 16 local Compose service, GitHub Actions workflows, and Vercel metadata. These are deployment definitions, not evidence of a running production environment. The local Compose service does not include Supabase Auth or Storage. See the [deployment guide](../../docs/deployment/DEPLOYMENT_GUIDE.md) for the environment requirements and operational checks.

## Architecture limits

The monolith has not been evaluated under a defined production workload. No service split, cache, external ML service, video integration, or independent message worker is implemented. These should be introduced only when a measured need and a reviewed design justify their additional operational complexity.

