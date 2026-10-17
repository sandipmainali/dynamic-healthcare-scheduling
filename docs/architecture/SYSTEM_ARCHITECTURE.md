# System architecture

Baseline: [documentation home](../README.md). Deployed behavior: **IMPLEMENTED ? UNVERIFIED**.

## Architectural shape

A **hybrid layered monolith**: Next.js pages/layouts, React client forms, HTTP route handlers, domain services, and direct Prisma/PostgreSQL access. Some routes/pages bypass services. There is no enforced Clean Architecture boundary, separately deployed worker, or ML service.

Evidence: [layout](../../app/layout.tsx), [patient layout](../../app/(clinic)/layout.tsx), [API](../../app/api/v1), [services](../../src/server/services), [database adapter](../../src/server/db.ts), [Next config](../../next.config.ts).

```mermaid
flowchart TD
  Browser[React browser UI] --> Auth[Supabase Auth]
  Browser --> Session[Next middleware session refresh]
  Session --> Pages[Server pages and layouts]
  Session --> API[Route handlers /api/v1]
  Pages --> Guards[Identity + application status / roles]
  API --> Guards
  Guards --> MFA[TOTP / trusted-device gate on selected paths]
  API --> Services[Domain services and validators]
  Pages --> DB[Prisma 7 / pg adapter]
  Guards --> DB
  MFA --> DB
  Services --> DB
  DB --> PG[(PostgreSQL)]
  Services --> Storage[Supabase Storage]
  Services --> Stripe[Stripe Checkout / webhook / sync]
  Services --> Esewa[eSewa test checkout / status]
  Jobs[GitHub scheduled HTTP calls] --> API
  Services --> Outbox[(Notification / outbox)]
  Outbox --> Stub[Processor marks SENT without delivery adapter]
```

## Request lifecycle

[Middleware](../../middleware.ts) refreshes the Supabase session and redirects selected anonymous page prefixes. It does not authorize resources. [Server guards](../../src/server/auth/require-user.ts) call `auth.getUser()`, load `User.authSubject`, and enforce status/roles. Patient guards add email verification; doctor/role guards generally add staff MFA. Generic user guards omit MFA. [Exceptions](../security/ACCESS_CONTROL.md).

Pages read Prisma for initial state; interactive components use fetch or [the API helper](../../src/lib/api.ts). State is local React state/hooks; no Redux/Zustand/query-cache dependency was found. [Notifications poll](../../src/components/notification-bell.tsx); no Realtime subscription was found. Time display often uses Asia/Kathmandu while queue/date paths sometimes use UTC.

## Persistence and service boundaries

Booking uses a serializable transaction and doctor row lock; PostgreSQL overlap/status guards require supplemental SQL outside Prisma migrations. Other workflows use different transaction boundaries. Supabase identity and application tables must share the trigger-backed database. Prisma connects directly and does not automatically adopt browser `auth.uid()`. RLS cannot replace route guards.

See [data flow](DATA_FLOW.md) and [integrity](../database/DATA_INTEGRITY.md).

## Errors, observability, background work

[Domain errors](../../src/server/errors.ts) map via [jsonError](../../src/server/http.ts); unknown exceptions become generic HTTP 500, but are logged raw. Redirect exceptions become 403 MFA_REQUIRED. Some bootstrap/validation paths differ. No tracing SDK, structured correlation middleware, redaction pipeline, or metrics exporter was found.

Four job handlers expire holds, expire waitlist offers, enqueue reminders, and process outbox rows. [The scheduled workflow](../../.github/workflows/scheduled-jobs.yml) requests them every five scheduled minutes. Outbox processing is a database status stub; no external messaging worker exists.

## Architectural issues

| Issue | Source evidence | Follow-up |
| --- | --- | --- |
| Display availability is not authoritative at insertion | BookingService.create vs AvailabilityService.listSlots | APT-001 |
| Guards differ on sensitive paths | Generic user guards on document/appointment reads | RBAC-001 |
| Provider and DB changes have recovery gaps | PaymentService, invitation flows | PAY-002, AUTH-002 |
| Lifecycle changes span independent writes | Transfer, check-in, consultation, document attachment | SCH-003, DB-003, PAT-003 |
| Two scheduling editors share rows | WeeklyTemplateService.saveDay deletes a weekday's rules | DOC-003 |
| Operational config differs from older docs | main-only CI; no Vercel cron entries | DEVOPS-001 |

Keep the monolith while centralizing invariants and adding focused tests. Deployment separation alone would not fix these issues.
