# Actual application architecture

## Pattern and module boundaries

**IMPLEMENTED:** a layered modular monolith / browser-facing backend in one Next.js App Router application. Route handlers validate/authenticate and invoke domain services; server pages also query Prisma directly. This is not a separately deployed REST backend or a microservice architecture. [app/api/v1/appointments/route.ts:14–67](../../app/api/v1/appointments/route.ts#L14-L67), [app/(clinic)/appointments/[appointmentId]/page.tsx:22–43](../../app/(clinic)/appointments/[appointmentId]/page.tsx#L22-L43), [src/server/db.ts:1–15](../../src/server/db.ts#L1-L15).

| Area | Actual responsibility and evidence |
|---|---|
| `app/` pages/layouts | Route rendering, guard calls and server-side data selection; examples [app/doctor/layout.tsx:1–30](../../app/doctor/layout.tsx#L1-L30), [app/(clinic)/appointments/[appointmentId]/page.tsx:15–58](../../app/(clinic)/appointments/[appointmentId]/page.tsx#L15-L58). |
| `src/components/` | Interactive forms, calendars, queues and auth/payment UI; client boundaries/hook usage at [src/components/booking-wizard.tsx:1–30](../../src/components/booking-wizard.tsx#L1-L30), [src/components/auth/mfa-flow.tsx:1–25](../../src/components/auth/mfa-flow.tsx#L1-L25). |
| `app/api/v1/` | 67 source route files: public catalogue, patient/staff/admin mutations/queries, payment callbacks and cron jobs. Inventory below. |
| `src/server/auth/` | Verified identity, app status/roles, patient/doctor context, MFA/trust and cron authentication: [src/server/auth/require-user.ts:14–98](../../src/server/auth/require-user.ts#L14-L98), [src/server/auth/mfa.ts:31–56](../../src/server/auth/mfa.ts#L31-L56). |
| `src/server/validation/` | Zod operation payloads: [src/server/validation/appointment.ts:4–149](../../src/server/validation/appointment.ts#L4-L149), [src/server/validation/availability.ts:1–51](../../src/server/validation/availability.ts#L1-L51). |
| `src/server/services/` | Booking/availability/payments/waitlist/clinical notes/files/admin operations; actual selected classes in [diagrams](07-uml-and-diagrams.md). |
| `src/lib/` | Browser HTTP helper, Supabase factories and shared UI/policy helpers: [src/lib/api.ts:1–27](../../src/lib/api.ts#L1-L27), [src/lib/refund-policy.ts:6–33](../../src/lib/refund-policy.ts#L6-L33). |
| `prisma/`, `supabase/migrations/` | ORM schema, ordered migrations, supplemental checks/exclusion/trigger and auth/RLS SQL. Installed state UNKNOWN. |

## Server/client and rendering

Server component examples await cookies/guards and load Prisma data, then render/pass props to interactive components. Browser `api` uses fetch with credentials include. No authored server actions were found; HTTP route handlers are the implemented mutation boundary. `use client` does not prove absence of server prerendering. Actual static/dynamic build output, SSR/SSG coverage and hydration correctness are **UNKNOWN**; no build/browser run was made.

[src/lib/api.ts:1–14](../../src/lib/api.ts#L1-L14), [app/(clinic)/appointments/[appointmentId]/page.tsx:22–58](../../app/(clinic)/appointments/[appointmentId]/page.tsx#L22-L58). Root/legal pages are statically eligible in principle, not verified generated static artifacts.

Legacy `middleware.ts` delegates session refresh/selected page redirects ([middleware.ts:4–11](../../middleware.ts#L4-L11), [src/lib/supabase/middleware.ts:4–45](../../src/lib/supabase/middleware.ts#L4-L45)). It is not global API RBAC. Installed Next guide deprecates the middleware filename in favor of proxy ([node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/middleware.md:11–13](../../node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/middleware.md#L11-L13)); no authored proxy file exists. Migrating it is **PLANNED**, not performed here.

## Persistence and external responsibilities

Prisma generated client + Pg adapter uses server DATABASE_URL; no end-user JWT is installed into each Prisma transaction ([src/server/db.ts:7–15](../../src/server/db.ts#L7-L15)). Auth identity/session/TOTP are Supabase calls; private/public objects use Supabase Storage admin SDK; card/wallet processing uses Stripe/eSewa while cash receipt is a local authorized event. These are external responsibilities, not application-implemented cryptography, storage encryption or bank settlement.

Payment HTTP calls cannot be atomic with PostgreSQL. Current code writes attempt state before/after provider calls; reconciliation is incomplete. Storage upload has compensation but attachment follows booking commit. These are actual architecture limits, not solved distributed transactions.

## Deployment/configuration: definitions, not deployment proof

| Artifact | What exists | Unknown / gap |
|---|---|---|
| [next.config.ts:3–16](../../next.config.ts#L3-L16) | Security headers, standalone output, external Prisma/Pg packages | No CSP; runtime delivery not inspected. |
| [Dockerfile:1–32](../../Dockerfile#L1-L32) | Node 22 multi-stage build, non-root runner | Public browser config not passed by build arguments; build/boot success UNKNOWN. |
| [docker-compose.yml:1–20](../../docker-compose.yml#L1-L20) | PostgreSQL 16 local service/volume | Not a complete local Supabase Auth/Storage stack, not a backup. |
| [.github/workflows/ci-cd.yml:35–79](../../.github/workflows/ci-cd.yml#L35-L79) | Install/lint/type/schema/migrate/integrity/unit/image pipeline | Integration/Supabase/browser/SCA gaps; no current CI outcome. |
| [.github/workflows/scheduled-jobs.yml:5–38](../../.github/workflows/scheduled-jobs.yml#L5-L38) | Five-minute schedule definition calls four bearer-authenticated jobs | Actual activation/delivery/latency UNKNOWN; no SLA. |
| [vercel.json:1](../../vercel.json#L1) | Schema reference only | No proof of production deployment/configured cron. |
| [prisma.config.ts:4–12](../../prisma.config.ts#L4-L12), [src/server/env.ts:3–30](../../src/server/env.ts#L3-L30) | CLI/runtime config names and validation | Values not inspected; TLS/network/roles/secret rotation UNKNOWN. |

## Error, freshness and observation boundaries

Domain errors map to JSON, MFA redirects to 403, unknown errors to generic 500 with raw console logging ([src/server/http.ts:8–17](../../src/server/http.ts#L8-L17)). No global authored error/loading boundary, tracing/monitoring integration or structured redaction system was found. Audit writes cover selected events, not every clinical read.

Current persistent record caching was not found. Document responses explicitly no-store; generic API responses do not. Session middleware drops installed SDK privacy-header argument. Dashboard polling/router.refresh and revalidatePath calls are freshness/invalidation tools, not proof of transaction safety or complete private cache isolation. See [security](05-security-design.md).

## Architectural weaknesses and proposals

**PARTIAL:** source services provide useful separation but pages/API duplicate query shaping; command/state/history boundaries vary; identity/MFA policy is inconsistent; PostgreSQL integrity deployment is split; payment/file operations lack durable complete recovery. No measured scalability/maintainability score exists.

**RECOMMENDED, not implemented:** centralized action/resource policy, authoritative schedule commands, versioned integrity SQL, one lock protocol, durable financial reconciliation and private-response baseline. Keep the monolith; justify optional technology from measured needs ([plan](../02-production-remediation-plan.md)).

## Actual versioned API route inventory

Each row points to source with exported method declaration line. This is not a completed OpenAPI contract, live URL probe or proof of authorization testing. Path segment brackets denote dynamic identifiers.

| Route source | Methods @ source line |
|---|---|
| [app/api/v1/admin/branding/route.ts](../../app/api/v1/admin/branding/route.ts) | GET@17, PUT@27, POST@41, DELETE@57 |
| [app/api/v1/admin/departments/[departmentId]/route.ts](../../app/api/v1/admin/departments/[departmentId]/route.ts) | PATCH@10 |
| [app/api/v1/admin/departments/route.ts](../../app/api/v1/admin/departments/route.ts) | GET@21, POST@43 |
| [app/api/v1/admin/doctors/[doctorId]/departments/[departmentId]/route.ts](../../app/api/v1/admin/doctors/[doctorId]/departments/[departmentId]/route.ts) | DELETE@8 |
| [app/api/v1/admin/doctors/[doctorId]/route.ts](../../app/api/v1/admin/doctors/[doctorId]/route.ts) | PATCH@12 |
| [app/api/v1/admin/doctors/route.ts](../../app/api/v1/admin/doctors/route.ts) | GET@12, POST@39 |
| [app/api/v1/admin/fees/[feeId]/route.ts](../../app/api/v1/admin/fees/[feeId]/route.ts) | DELETE@8 |
| [app/api/v1/admin/fees/route.ts](../../app/api/v1/admin/fees/route.ts) | POST@33 |
| [app/api/v1/admin/invitations/[id]/route.ts](../../app/api/v1/admin/invitations/[id]/route.ts) | POST@9, DELETE@17 |
| [app/api/v1/admin/invitations/route.ts](../../app/api/v1/admin/invitations/route.ts) | GET@10, POST@18 |
| [app/api/v1/admin/staff/[userId]/status/route.ts](../../app/api/v1/admin/staff/[userId]/status/route.ts) | PATCH@10 |
| [app/api/v1/admin/staff/route.ts](../../app/api/v1/admin/staff/route.ts) | GET@7 |
| [app/api/v1/appointments/[appointmentId]/cancel/route.ts](../../app/api/v1/appointments/[appointmentId]/cancel/route.ts) | POST@24 |
| [app/api/v1/appointments/[appointmentId]/check-in/route.ts](../../app/api/v1/appointments/[appointmentId]/check-in/route.ts) | POST@9 |
| [app/api/v1/appointments/[appointmentId]/confirm-attendance/route.ts](../../app/api/v1/appointments/[appointmentId]/confirm-attendance/route.ts) | POST@11 |
| [app/api/v1/appointments/[appointmentId]/route.ts](../../app/api/v1/appointments/[appointmentId]/route.ts) | GET@8 |
| [app/api/v1/appointments/[appointmentId]/transfer/route.ts](../../app/api/v1/appointments/[appointmentId]/transfer/route.ts) | POST@11 |
| [app/api/v1/appointments/route.ts](../../app/api/v1/appointments/route.ts) | GET@14, POST@28 |
| [app/api/v1/auth/mfa-status/route.ts](../../app/api/v1/auth/mfa-status/route.ts) | GET@7 |
| [app/api/v1/auth/trusted-device/route.ts](../../app/api/v1/auth/trusted-device/route.ts) | POST@9, DELETE@22 |
| [app/api/v1/bootstrap/route.ts](../../app/api/v1/bootstrap/route.ts) | POST@7 |
| [app/api/v1/departments/route.ts](../../app/api/v1/departments/route.ts) | GET@6 |
| [app/api/v1/doctors/[doctorId]/availability/calendar/route.ts](../../app/api/v1/doctors/[doctorId]/availability/calendar/route.ts) | GET@9 |
| [app/api/v1/doctors/[doctorId]/availability/route.ts](../../app/api/v1/doctors/[doctorId]/availability/route.ts) | GET@10 |
| [app/api/v1/doctors/[doctorId]/route.ts](../../app/api/v1/doctors/[doctorId]/route.ts) | GET@8 |
| [app/api/v1/doctors/[doctorId]/status/route.ts](../../app/api/v1/doctors/[doctorId]/status/route.ts) | GET@21, PATCH@32 |
| [app/api/v1/doctors/route.ts](../../app/api/v1/doctors/route.ts) | GET@7 |
| [app/api/v1/documents/[documentId]/view/route.ts](../../app/api/v1/documents/[documentId]/view/route.ts) | GET@9 |
| [app/api/v1/health/live/route.ts](../../app/api/v1/health/live/route.ts) | GET@5 |
| [app/api/v1/health/route.ts](../../app/api/v1/health/route.ts) | GET@6 |
| [app/api/v1/invitations/accept/route.ts](../../app/api/v1/invitations/accept/route.ts) | POST@9 |
| [app/api/v1/jobs/expire-holds/route.ts](../../app/api/v1/jobs/expire-holds/route.ts) | POST@10, GET@21 |
| [app/api/v1/jobs/expire-waitlist/route.ts](../../app/api/v1/jobs/expire-waitlist/route.ts) | POST@9, GET@19 |
| [app/api/v1/jobs/process-outbox/route.ts](../../app/api/v1/jobs/process-outbox/route.ts) | POST@8, GET@18 |
| [app/api/v1/jobs/send-reminders/route.ts](../../app/api/v1/jobs/send-reminders/route.ts) | POST@8, GET@18 |
| [app/api/v1/me/doctor/appointments/[appointmentId]/consult/route.ts](../../app/api/v1/me/doctor/appointments/[appointmentId]/consult/route.ts) | PATCH@11 |
| [app/api/v1/me/doctor/appointments/[appointmentId]/note/route.ts](../../app/api/v1/me/doctor/appointments/[appointmentId]/note/route.ts) | GET@10, PUT@21 |
| [app/api/v1/me/doctor/appointments/[appointmentId]/transfer/route.ts](../../app/api/v1/me/doctor/appointments/[appointmentId]/transfer/route.ts) | POST@11 |
| [app/api/v1/me/doctor/appointments/route.ts](../../app/api/v1/me/doctor/appointments/route.ts) | GET@7 |
| [app/api/v1/me/doctor/availability/[ruleId]/route.ts](../../app/api/v1/me/doctor/availability/[ruleId]/route.ts) | PUT@11, DELETE@45 |
| [app/api/v1/me/doctor/availability/route.ts](../../app/api/v1/me/doctor/availability/route.ts) | GET@10, POST@23 |
| [app/api/v1/me/doctor/availability/week/[dayOfWeek]/copy/route.ts](../../app/api/v1/me/doctor/availability/week/[dayOfWeek]/copy/route.ts) | POST@12 |
| [app/api/v1/me/doctor/availability/week/[dayOfWeek]/route.ts](../../app/api/v1/me/doctor/availability/week/[dayOfWeek]/route.ts) | PUT@21, PATCH@36 |
| [app/api/v1/me/doctor/availability/week/route.ts](../../app/api/v1/me/doctor/availability/week/route.ts) | GET@13 |
| [app/api/v1/me/doctor/photo/route.ts](../../app/api/v1/me/doctor/photo/route.ts) | POST@11, DELETE@27 |
| [app/api/v1/me/doctor/schedule-blocks/[blockId]/route.ts](../../app/api/v1/me/doctor/schedule-blocks/[blockId]/route.ts) | DELETE@9 |
| [app/api/v1/me/doctor/schedule-blocks/route.ts](../../app/api/v1/me/doctor/schedule-blocks/route.ts) | GET@28, POST@49 |
| [app/api/v1/me/doctor/visit-durations/route.ts](../../app/api/v1/me/doctor/visit-durations/route.ts) | GET@17, PUT@39 |
| [app/api/v1/me/documents/[documentId]/route.ts](../../app/api/v1/me/documents/[documentId]/route.ts) | DELETE@8 |
| [app/api/v1/me/documents/route.ts](../../app/api/v1/me/documents/route.ts) | GET@45, POST@54 |
| [app/api/v1/me/profile/route.ts](../../app/api/v1/me/profile/route.ts) | GET@22, PATCH@31 |
| [app/api/v1/me/route.ts](../../app/api/v1/me/route.ts) | GET@10, PATCH@27 |
| [app/api/v1/notifications/[notificationId]/read/route.ts](../../app/api/v1/notifications/[notificationId]/read/route.ts) | POST@8 |
| [app/api/v1/notifications/read-all/route.ts](../../app/api/v1/notifications/read-all/route.ts) | POST@7 |
| [app/api/v1/notifications/route.ts](../../app/api/v1/notifications/route.ts) | GET@7 |
| [app/api/v1/payments/checkout/route.ts](../../app/api/v1/payments/checkout/route.ts) | POST@11 |
| [app/api/v1/payments/stripe/sync/route.ts](../../app/api/v1/payments/stripe/sync/route.ts) | POST@12 |
| [app/api/v1/payments/webhooks/esewa/route.ts](../../app/api/v1/payments/webhooks/esewa/route.ts) | POST@8, GET@18 |
| [app/api/v1/payments/webhooks/stripe/route.ts](../../app/api/v1/payments/webhooks/stripe/route.ts) | POST@8 |
| [app/api/v1/reception/cash/route.ts](../../app/api/v1/reception/cash/route.ts) | POST@10 |
| [app/api/v1/reception/queue/route.ts](../../app/api/v1/reception/queue/route.ts) | GET@9 |
| [app/api/v1/reception/walk-in/route.ts](../../app/api/v1/reception/walk-in/route.ts) | POST@10 |
| [app/api/v1/recommendations/route.ts](../../app/api/v1/recommendations/route.ts) | GET@9 |
| [app/api/v1/waitlist/[waitlistId]/confirm/route.ts](../../app/api/v1/waitlist/[waitlistId]/confirm/route.ts) | POST@8 |
| [app/api/v1/waitlist/[waitlistId]/decline/route.ts](../../app/api/v1/waitlist/[waitlistId]/decline/route.ts) | POST@8 |
| [app/api/v1/waitlist/[waitlistId]/route.ts](../../app/api/v1/waitlist/[waitlistId]/route.ts) | DELETE@8 |
| [app/api/v1/waitlist/route.ts](../../app/api/v1/waitlist/route.ts) | GET@10, POST@35 |

The additional non-versioned [app/auth/callback/route.ts](../../app/auth/callback/route.ts) exchanges auth code/session and validates the redirect target; it is separate from the 67 versioned API files. Provider callbacks and cron endpoints have non-browser authentication contracts; basic cookie role checking is not their expected mechanism.

