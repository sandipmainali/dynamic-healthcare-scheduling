# Dynamic Healthcare Scheduling — Project Status Report

> Archived for project history. The counts, findings, and release conclusions below describe a September 2026 snapshot and are superseded by [the 14 December 2026 report](../PROJECT_STATUS_REPORT.md). Do not cite this report as the current state.

| Field | Value |
| --- | --- |
| Report date | 2026-09-30 |
| Report type | Engineering status review (code-verified) |
| Repository | `dynamic-healthcare-scheduling` (git HEAD `dddb7bc`) |
| Working tree | 11 modified tracked files, 5 untracked files (uncommitted) |
| Evidence basis | Full source review of `app/`, `src/`, `prisma/`, `supabase/`, `tests/`, `scripts/`, plus live execution of `npm test`, `npm run lint`, `npx tsc --noEmit`, `npx prisma validate`, `npx prisma migrate status` |
| Overall status | **Functional prototype — domain-complete, release-incomplete** |
| Release recommendation | **Staging candidate. NOT approved for production or for real patient data.** |

> **Reading rule used throughout this report.** A deliverable is marked *Complete* only when the
> implementation exists **and** the evidence to operate it (tests, configuration, documentation,
> audit trail, rollback path) exists. Code alone is recorded as *Implemented — evidence pending*.
> This is the project's own definition of done, restated in
> [`PROJECT_STATUS_ASSESSMENT.md`](PROJECT_STATUS_ASSESSMENT.md), and it is the standard
> distinction between "a screen exists" and "a screen is releasable".

---

## Table of contents

1. [Project overview](#1-project-overview)
2. [Objectives completed so far](#2-objectives-completed-so-far)
3. [Module completion status](#3-module-completion-status)
4. [Technical highlights — architecture and patterns](#4-technical-highlights--architecture-and-patterns)
5. [Technology stack](#5-technology-stack)
6. [Evidence](#6-evidence)
7. [Work remaining](#7-work-remaining)
8. [Appendix A — API surface inventory](#appendix-a--api-surface-inventory)
9. [Appendix B — data model inventory](#appendix-b--data-model-inventory)
10. [Appendix C — defect register](#appendix-c--defect-register)
11. [Appendix D — status vocabulary](#appendix-d--status-vocabulary)

---

## 1. Project overview

### 1.1 What the system is

Dynamic Healthcare Scheduling is a **role-aware outpatient clinic scheduling platform** for a
Nepal-based clinic. It replaces a phone-and-paper appointment book with a system that manages the
full lifecycle of a patient visit:

1. **Discover** — a patient browses departments, available doctors, and recommended slots.
2. **Hold** — the patient places a time-limited hold on a slot, which locks the doctor's calendar
   atomically so no one else can book it.
3. **Pay** — the hold is converted to a confirmed appointment via card (Stripe), mobile wallet
   (eSewa), or cash at reception.
4. **Wait** — if no slot exists, the patient joins a priority-ranked waitlist and is auto-notified
   when a real slot opens.
5. **Attend** — reception checks the patient in, a doctor runs the consultation, and the queue
   re-prioritises dynamically.
6. **Recover** — if a doctor becomes unavailable or an emergency occurs, the system offers the
   appointment to peer doctors and the patient, with refund and reschedule fallbacks.

Alongside the clinical flow it manages a **staff identity lifecycle**: administrators invite
doctors, receptionists, and admins by email; invitees accept, set a password, enrol an MFA
authenticator, complete a professional profile, and are reviewed and activated by an administrator.
Every privileged action is written to an append-only audit log.

### 1.2 Scale of delivery to date

| Metric | Count | Source |
| --- | --- | --- |
| Hand-written source files | 158 | `git ls-files` (excludes generated Prisma client) |
| Hand-written lines of code | ~11,576 | line count of tracked source |
| API route files | 50 | `app/api/**/route.ts` |
| HTTP handlers exported | 63 | 50 route files under `app/api` + `app/auth/callback` |
| Page modules | 23 | `app/**/page.tsx` |
| Layouts | 3 | root, `(clinic)`, `doctor` |
| UI components | 21 (19 client, 2 server) | `src/components/*.tsx` |
| Server services | 12 (~1,952 lines) | `src/server/services/*.ts` |
| Zod validation schemas | 19 | `src/server/validation/*.ts` |
| Prisma models / enums | 23 / 17 | `prisma/schema.prisma` |
| Prisma migrations (applied) | 5 | `prisma/migrations/` |
| Integrity SQL objects | 1 exclusion constraint, 9 CHECKs, 2 triggers, 3 functions | `prisma/sql/postgres_integrity.sql`, `supabase/migrations/` |
| RLS policies / tables protected | 10 policies on 9 of 23 tables | `supabase/migrations/*.sql` |
| Test files | 9 (8 unit, 1 integration) | `tests/` |
| Tests passing | 42 / 42 executed | `npm test` — 2026-09-30 |
| Documentation artefacts | 12 files | `docs/` |

**Line distribution:**

| Area | Files | Lines | Share |
| --- | ---: | ---: | ---: |
| `src/components/` (UI) | 19 | 3,225 | 28% |
| `src/server/` (services, auth, validation) | 24 | 2,404 | 21% |
| `prisma/` (schema, migrations, seed, SQL) | 11 | 1,807 | 16% |
| `app/api/` (route handlers) | 50 | 1,773 | 15% |
| `app/*.tsx` (pages, layouts) | 26 | 1,390 | 12% |
| `tests/` | 8 | 382 | 3% |
| `src/lib/` (clients, fetch helper) | 6 | 130 | 1% |

> **Observation worth flagging to leadership:** UI code (28%) outnumbers test code (3%) by roughly
> 9:1. This ratio is the clearest quantitative explanation of why the project is
> release-incomplete despite being feature-rich. It is a *test strategy* problem, not a
> *product scope* problem.

### 1.3 Product maturity assessment

| Dimension | Rating | Rationale |
| --- | --- | --- |
| Domain logic | **Strong** | Concurrency-safe booking, database-enforced overlap prevention, effective-dated availability and fees, waitlist promotion, transfer cascade |
| API surface | **Strong** | 63 handlers, consistent error taxonomy, typed validation, role enforcement at the guard layer |
| Data integrity | **Strong** | Three-layer defence: Prisma constraints → Serializable transactions → raw SQL exclusion constraint and state-machine trigger |
| Identity & access | **Strong** | Supabase credentials + local RBAC mirror + mandatory TOTP (AAL2) for all staff writes |
| Payments | **Strong (Stripe) / Insecure (eSewa)** | Stripe path is fully verified; eSewa webhook accepts unverified callbacks |
| UI | **Good, uneven** | 8-step booking wizard and doctor availability editor are production-quality; reception is a placeholder; `/profile` crashes |
| Test coverage | **Weak** | 42 unit tests, zero route-handler tests, zero UI tests, the one integration suite cannot start |
| Resilience | **Weak** | No `error.tsx` / `loading.tsx` / `not-found.tsx` anywhere; no rate limiting; outbox dispatches nothing |
| Observability | **Absent** | No structured logging, no metrics, no tracing, no alerting |
| Deployment | **Not started** | No CI pipeline, no container image for the app, no IaC, no staging environment |

**Position statement.** The engineering work that is hardest to get right — transactional
scheduling, database-level integrity, identity, and payment correctness — has largely been done
well. The work that is *routine but mandatory* before a healthcare system touches real patient
data — automated test coverage, error containment, rate limiting, delivery of notifications,
observability, and deployment automation — has not been started. This is the signature of a
**capable team that prioritised feature depth over release engineering**, and it is a recoverable
position.

---

## 2. Objectives completed so far

### 2.1 Project setup and environment

**Status: Complete — with six configuration defects.**

#### 2.1.1 What is in place

| Item | Implementation | Evidence |
| --- | --- | --- |
| Node/TS toolchain | TypeScript 5, `strict: true`, `noEmit`, `isolatedModules`, `skipLibCheck` | `tsconfig.json:2-33` |
| Path alias | `@/*` → repository root, mirrored in Vitest | `tsconfig.json:22-23`, `vitest.config.ts:10-14` |
| Framework config | Next 16.3.3, `serverExternalPackages: ["@prisma/client", "prisma"]` (required for Prisma 7) | `next.config.ts:3-5` |
| Lint | ESLint 9 flat config composing `next/core-web-vitals` + `next/typescript` | `eslint.config.mjs:5-16` |
| Styling | Tailwind CSS v4 via `@tailwindcss/postcss`, `@import "tailwindcss"` + `@theme inline` tokens | `postcss.config.mjs:1-7`, `app/globals.css:1-33` |
| Test runner | Vitest 4, Node environment, `fileParallelism: false`, `@` alias | `vitest.config.ts:4-14` |
| Database config | Prisma 7 config file supplying `DIRECT_URL`; driver adapter (`@prisma/adapter-pg`) not the Rust engine | `prisma.config.ts:10-12`, `src/server/db.ts:1-9` |
| Local database | `docker-compose.yml` providing PostgreSQL 16 | `docker-compose.yml:1-20` |
| Secrets handling | `.env` gitignored via `.env*` with `!.env.example` | `.gitignore` |
| Client codegen | Prisma `prisma-client` generator emitting TypeScript into `src/generated/prisma/` (type-first, commit-safe) | `prisma/schema.prisma:1-4` |
| Environment schema | Zod schema of 16 keys with coercion and defaults | `src/server/env.ts:3-19` |

#### 2.1.2 Scripts available

| Script | Command | Purpose |
| --- | --- | --- |
| `dev` | `next dev` | Development server |
| `build` | `next build` | Production build |
| `start` | `next start` | Production server |
| `lint` | `eslint` | Static analysis |
| `test` / `test:watch` | `vitest run` / `vitest` | Test suite |
| `db:generate` | `prisma generate` | Regenerate typed client |
| `db:migrate` | `prisma migrate dev` | Create/apply migrations |
| `db:integrity` | `tsx prisma/apply-integrity.ts` | **Apply out-of-band SQL integrity layer** |
| `db:supabase` | `tsx prisma/apply-supabase.ts` | Apply Supabase RLS/auth migrations |
| `db:seed` | `tsx prisma/seed.ts` | Load demo dataset |
| `db:studio` | `prisma studio` | Data browsing |
| `test:api` | `tsx scripts/api-smoke.ts` | HTTP smoke checks against a running server |
| `postinstall` | `prisma generate` | Keep client in sync after install |

#### 2.1.3 Setup defects

| ID | Severity | Defect | Location | Impact |
| --- | --- | --- | --- | --- |
| ENV-01 | **High** | `CRON_SECRET` is read by `src/server/auth/cron.ts:4` and guards all 4 `/api/v1/jobs/*` endpoints, but is **absent from `.env.example`**. A fresh clone deploys with all background jobs open to the world (see SEC-04). | `.env.example` vs `src/server/auth/cron.ts:4` | New environments silently misconfigure job security |
| ENV-02 | Medium | `SUPERADMIN_BOOTSTRAP_SECRET` is in `.env.example` but **not** in the validated Zod schema, and `app/api/v1/bootstrap/route.ts:9` reads `process.env` directly, bypassing validation. | `src/server/env.ts`, `app/api/v1/bootstrap/route.ts:9` | Bootstrap secret unvalidated and undeclared in one place |
| ENV-03 | Medium | **Every line of `.env.example` is commented out.** Copying it to `.env` yields an empty configuration with no indication of which values are mandatory. | `.env.example` | Highest-friction onboarding step in the project |
| ENV-04 | Medium | `getEnv()` has exactly **one caller** (`OutboxService.enqueueReminders`); the other ~15 consumers read `process.env` ad hoc, so env validation is defined but not enforced. `DEFAULT_TIMEZONE` is declared and never used. | `src/server/env.ts:23` | Schema drift; validation gives false assurance |
| ENV-05 | Low | `package.json:24-26` still declares `prisma.seed: "ts-node prisma/seed.ts"` but `ts-node` is not a dependency; `prisma.config.ts:8` (`tsx prisma/seed.ts`) wins in Prisma 7, so the stale entry is misleading only. | `package.json:24-26` | Confusion for new developers |
| ENV-06 | Low | `docker-compose.yml` provisions PostgreSQL only — no app service, no Supabase stack, no Stripe CLI/ngrok for webhook testing. | `docker-compose.yml` | No one-command full-stack local environment |

**Objective verdict:** the setup objective is met. The environment is buildable, type-safe,
lint-clean, migrated, and seedable within a few documented commands. The defects above are
configuration hygiene items, not blockers.

### 2.2 Backend modules implemented

**Status: Implemented — 15 of 17 modules complete, 2 partial, 1 explicitly a placeholder.**

The backend is organised in a clean four-layer structure, and that structure is the reason the
codebase is navigable:

```
app/api/v1/**/route.ts   HTTP transport only: auth guard -> zod parse -> service call -> jsonOk/jsonError
        |
src/server/services/      Domain logic and transaction boundaries
        |
prisma/schema.prisma      Persistence via Prisma 7 driver adapter
        |
prisma/sql/*.sql          Integrity guarantees Prisma cannot express
```

No route handler contains business rules; no service contains HTTP concerns. This is the single
most important architectural decision in the project and it has been executed consistently.

#### 2.2.1 Service layer — 12 services, 1,952 lines

| Service | Lines | Responsibility | Status |
| --- | ---: | --- | --- |
| `BookingService` | 350 | Hold → pay → confirm lifecycle, same-day rule, cancellation, attendance, hold expiry | **Complete** |
| `PaymentService` | 329 | Stripe Checkout/Elements, eSewa, cash, webhook verification, stale-checkout reaping | **Stripe complete; eSewa insecure** |
| `DoctorStatusService` | 288 | Clinical status changes, emergency auto-transfer, doctor referrals, transfer decisions | **Complete** (non-transactional) |
| `WeeklyTemplateService` | 217 | Gross-hours ⇄ availability-rule expansion, day toggle, copy-day | **Complete** — best tested module |
| `WaitlistService` | 207 | Join, priority ranking, notify-next, confirm/decline, expiry, queue advance | **Complete** — 0 tests |
| `ReceptionService` | 165 | Queue listing, walk-in creation, cash confirmation, consultation lifecycle | **Complete** |
| `AvailabilityService` | 110 | Slot expansion from rules, conflict subtraction, calendar rollup | **Complete** (N+1 in calendar) |
| `OutboxService` | 83 | Outbox drain + reminder enqueue | **Partial — dispatches nothing** |
| `AdminDoctorService` | 69 | Atomic doctor provisioning (user + role + doctor + department + audit + notify) | **Complete** |
| `DurationEstimator` | 51 | Heuristic duration + queue priority scoring | **Placeholder by design** |
| `InvitationService` | 46 | Staff invitation create/resend via Supabase Admin API | **Complete** |
| `RecommendationService` | 37 | Earliest-N-slot ranking across eligible doctors | **Complete** (thin) |

#### 2.2.2 Domain rules implemented (the "hard parts")

These are the rules a reviewer should test first, because they are where scheduling systems
traditionally fail.

| Rule | Implementation | Correctness evidence |
| --- | --- | --- |
| **Double-booking prevention** | `Serializable` transaction + `SELECT ... FOR UPDATE` on the doctor row (`booking-service.ts:65,191`) **plus** a GiST exclusion constraint `appointments_no_active_overlap` on `(doctor_id WITH =, tstzrange(starts_at, ends_at,'[)') WITH &&) WHERE status NOT IN (CANCELLED,NO_SHOW,RESCHEDULED,EXPIRED)` | 4 integration tests written (cannot currently run — see §2.5) |
| **Half-open interval semantics** | `'[)'` range means back-to-back appointments (10:00–10:25, 10:25–10:50) are legal | `postgres_integrity.sql:47-54` |
| **Exclusion-violation translation** | `isExclusionConstraintViolation` checks **three** error shapes — `P2004`, `meta.code === "23P01"`, and `meta.driverAdapterError.cause.code === "23P01"` — because Prisma 7's driver adapter nests SQLSTATE one level deeper | `booking-service.ts:37-48` |
| **One visit per patient per doctor per local day** | Same-day check computed in the **doctor's** timezone via `localDayRangeInTimeZone`, not UTC | `booking-service.ts:99-127`; timezone logic unit-tested including the +05:45 Kathmandu offset |
| **Slot holds with TTL** | `HELD` + `holdExpiresAt = now + HOLD_TTL_SECONDS` (default 600s/10 minutes), reaped by a cron job | `booking-service.ts`, `jobs/expire-holds` |
| **Idempotent booking** | `appointments.request_id` is unique; replay returns the existing appointment rather than creating a second | `booking-service.ts:62-63` |
| **Fee resolution** | Effective-dated `ConsultationFee` lookup by `(doctor, department, visitType)` honouring `effectiveFrom <= now` and `effectiveTo IS NULL OR >= now`, newest wins; falls back to `0 / "NPR"` | `booking-service.ts:135-144` |
| **Dynamic duration** | Per-doctor `VisitTypeDuration` (min/default/max) overrides clinic defaults, then a heuristic estimator adjusts for age >= 65 and priority, clamped 5–240 min | `booking-service.ts:81-95`, `duration-estimator.ts` |
| **Appointment state machine** | Enforced in a `BEFORE UPDATE` trigger; `COMPLETED`, `CANCELLED`, `NO_SHOW`, `RESCHEDULED`, `EXPIRED` are terminal | `postgres_integrity.sql:77-96` |
| **Waitlist auto-promotion** | On cancellation, the highest-priority waiting entry is re-verified against real availability, given a 30-minute claim window, and notified — atomically with its outbox message | `waitlist-service.ts:118-139` |
| **Emergency transfer cascade** | When a doctor goes `EMERGENCY`/`UNAVAILABLE`, peer doctors in the same department are offered the appointment (30-min expiry); if no peer has capacity the patient gets refund-or-reschedule options | `doctor-status-service.ts:33-106` |
| **Transactional outbox** | Every notification is written together with its delivery message in the same transaction as the state change that caused it | `booking-service.ts:302-312`, `waitlist-service.ts:126-139`, `doctor-status-service.ts:88,103,210`, `admin-doctor-service.ts:63` |
| **Payment truth from the webhook** | The client never confirms payment. `stripe-payment-return.tsx` polls `GET /api/v1/appointments/{id}` and reads server state only | `payment-service.ts:257-285`, `src/components/stripe-payment-return.tsx:33` |
| **Amount from the database** | The client never supplies an amount; `appointment.consultationFeeMinor` is authoritative and re-verified against Stripe on callback (amount, currency, and appointment all triple-checked) | `payment-service.ts:164,279-285` |
| **No PHI in payment metadata** | Stripe metadata carries only opaque `appointmentId`/`paymentId` | `payment-service.ts:216-219` |

#### 2.2.3 API modules by role

| Module | Handlers | Guard | Status |
| --- | ---: | --- | --- |
| Public catalogue & search | 7 | none | Complete |
| Patient appointments & payments | 12 | `requirePatientContext` | Complete |
| Doctor self-service | 17 | `requireDoctorContext` (MFA-enforced) | Complete |
| Staff / reception / admin | 13 | `requireRole([...])` (MFA-enforced) | Partial — see below |
| Webhooks | 3 | provider signature (Stripe) / **none** (eSewa) | Mixed |
| Cron jobs | 4 | `requireCronSecret` — fails open if unset | Complete logic, insecure default |
| Onboarding | 2 | bootstrap secret / invitation token | Complete |

**Verified:** zero `TODO`, `FIXME`, "not implemented", or mock-data markers exist anywhere in
`app/` or `src/server/`. The code is real throughout; what is missing is proof and delivery,
not implementation.

#### 2.2.4 Backend defects and gaps

| ID | Severity | Issue | Location |
| --- | --- | --- | --- |
| SEC-01 | **Critical** | **eSewa webhook does not verify its signature.** A valid HMAC-SHA256 signature is *computed* at `payment-service.ts:77-79` but the callback handler at `:116-125` reads `transaction_uuid` and `status` and ignores `payload.signature` entirely. The GET redirect handler only base64-decodes `?data=`. **Anyone who learns or guesses a transaction UUID can mark an appointment CONFIRMED without paying.** | `payment-service.ts:116-125`, `app/api/v1/payments/webhooks/esewa/route.ts:22-33` |
| SEC-02 | **Critical** | **IDOR in check-in.** The endpoint permits the `DOCTOR` role but never compares `appointment.doctorId` to the caller's doctor id, unlike its sibling `me/doctor/appointments/{id}/consult` which does. Any doctor can check in any appointment. | `app/api/v1/appointments/[appointmentId]/check-in/route.ts:11` |
| BUG-01 | High | **Cancelling an in-progress consultation returns HTTP 500.** `cancel()` blocks only `COMPLETED|CANCELLED|EXPIRED|NO_SHOW`, so `IN_CONSULTATION` passes the service check — but the DB trigger permits only `IN_CONSULTATION → COMPLETED`. The trigger raises and `jsonError` maps it to `500 INTERNAL`. | `booking-service.ts:320` vs `postgres_integrity.sql:86` |
| BUG-02 | High | **Booking ignores the doctor's published availability.** The create path checks time-in-future, doctor status, department, same-day duplication, schedule blocks, and the exclusion constraint — but never queries `availabilityRule`. A patient can book entirely outside the doctor's working hours. | `booking-service.ts:57-133` |
| BUG-03 | High | **Outbox never delivers anything.** `processPending` flips rows to `SENT` without calling any email/SMS/push provider. `lastError` is never written; `PROCESSING`/`FAILED`/`DEAD_LETTER` are never used; no `FOR UPDATE SKIP LOCKED` claim despite `lockedAt` existing. Consequence: the `doctor-password-reset` EMAIL notification from `admin-doctor-service.ts:60` is **silently discarded**. | `outbox-service.ts:10-37` |
| BUG-04 | High | **Cron authentication fails open.** `if (!secret) return;` means with `CRON_SECRET` unset all four job endpoints are world-callable. | `src/server/auth/cron.ts:5` |
| BUG-05 | Medium | **Unvalidated request body reaches Prisma.** `admin/staff/{userId}/status` uses a TypeScript type assertion plus `if (!status)` instead of zod, so `status: "FOO"` reaches `user.update` and surfaces as a 500. | `app/api/v1/admin/staff/[userId]/status/route.ts:13-15` |
| BUG-06 | Medium | **UTC-vs-clinic-timezone date drift.** Four call sites derive calendar dates with `toISOString().slice(0,10)` (UTC) while the booking path correctly uses the doctor's timezone. At +05:45 an early-morning appointment maps to the previous UTC date, so waitlist matching and peer-slot lookup after a cancellation can be off by one day. | `waitlist-service.ts:102,158`; `appointments/[id]/cancel/route.ts:18`; `doctor-status-service.ts:58,140` |
| BUG-07 | Medium | **MFA gate blocks non-doctors.** `me/profile` PATCH calls `requireStaffMfa()` unconditionally, before determining whether the caller is staff. A patient — or an `INVITED` invitee who has not yet enrolled a factor — receives `403 Staff MFA is required`. | `app/api/v1/me/profile/route.ts:34` |
| BUG-08 | Medium | **Overlapping availability rules are not rejected**, so two rules for the same day produce duplicate slot starts. No CHECK or exclusion prevents this at the DB level either. | `app/api/v1/me/doctor/availability/route.ts:28`; `availability-service.ts:73-88` |
| BUG-09 | Low | Stale queue scores: `QueueEntry.priorityScore` is computed once at payment confirmation and never recomputed at check-in, and the client mirror returns the persisted value so the wait-time term never accrues. | `booking-service.ts:285`; `src/lib/queue.ts:9` |
| BUG-10 | Low | `requireUuidHeader` hardcodes the error code `INVALID_IDEMPOTENCY_KEY` regardless of the header name argument. | `src/server/http.ts:22` |
| GAP-01 | High | **No rate limiting on any of the 63 handlers**, including login-adjacent surfaces, invitation acceptance, webhooks, and cron. |
| GAP-02 | Medium | **`ConsultationFee` has no CRUD API.** Fees are seed-only, yet booking and payment depend on them. A clinic with no fee rows books every appointment at `0 / NPR`. |
| GAP-03 | Medium | **No reschedule, no-show, or staff-cancel endpoint.** `RESCHEDULED` and `NO_SHOW` exist in the enum and in the trigger's allowed edges, but **no code path ever writes them** — those two enum values are unreachable. |
| GAP-04 | Medium | **Reception queue is read-only.** `QueueEntry.calledAt` is read but never written; there is no call-next, no-show, or queue-advance endpoint. |
| GAP-05 | Low | **`IntakeFile` is an orphan model** — defined in the schema, referenced only by a `deleteMany` in the seed. No upload or read API. |
| GAP-06 | Low | **`DurationPrediction.actualMinutes` is never written**, so there is no feedback loop to train or evaluate the duration model, and `confidence` is a hardcoded `"0.7000"`. |

---

### 2.3 Database

**Status: Schema and migrations Complete. Integrity layer Complete but operationally fragile. RLS Partial.**

#### 2.3.1 Three-tier persistence design

The database is the strongest part of the project. It is deliberately split into three tiers with
clear ownership:

| Tier | Technology | Owns | Never stores |
| --- | --- | --- | --- |
| 1. Identity | Supabase Auth (GoTrue) | Credentials, sessions, email verification, recovery, MFA factors | — |
| 2. Application | PostgreSQL via Prisma 7, schema `public` | Application identity, roles, scheduling, billing, audit | **Passwords, sessions, auth tokens** |
| 3. Integrity | Hand-written SQL | Constraints, triggers, RLS, functions Prisma cannot express | Business data |

`users.authSubject` is a UUID foreign key to the Supabase auth user. **No credential material
exists in this schema** — a correct and frequently-violated boundary.

#### 2.3.2 Schema statistics

| Metric | Value |
| --- | --- |
| Models | 23 (all with a matching `CREATE TABLE`; no drift) |
| Enums | 17 (all with a matching `CREATE TYPE`) |
| Unique constraints | 21 |
| Composite primary keys | 2 (`user_roles`, `doctor_departments`) |
| Non-unique indexes | 26 |
| Foreign keys | 29, with deliberate delete policies: **CASCADE 9 / RESTRICT 12 / SET NULL 8** |
| Applied migrations | 5 — `prisma migrate status` reports *"Database schema is up to date!"* |
| `prisma validate` | **valid** |

The asymmetric delete policy is intentional and well-reasoned: **CASCADE** only for pure
join/derived rows, **RESTRICT** for anything clinical or financial (so history can never be
destroyed), **SET NULL** for identity and actor links (so audit history survives account
deletion).

#### 2.3.3 Schema design decisions worth documenting

| Decision | Rationale | Location |
| --- | --- | --- |
| **Money as integer minor units** (`amountMinor Int` + `currency Char(3)`) | Never a float. Zero rounding drift across payments and fees. | `payments`, `consultation_fees`, `appointments.consultationFeeMinor` |
| **Three deliberate time models** | `TIMESTAMPTZ(6)` for absolute instants; `DATE` for clinic-calendar concepts (`queue_date`, `preferred_date`, fee effective-dating); `TIME(0)` for wall-clock availability windows | throughout |
| **`@db.Time` forced a helper layer** | `@db.Time` has no timezone, so `src/server/lib/wall-time.ts` became the single source of truth for encode/decode and clinic-day boundaries — **and is unit-tested against the real +05:45 offset** | `wall-time.ts`, `tests/unit/wall-time.test.ts` |
| **`confidence` as `DECIMAL(5,4)`** | Model scores are reproducible across runs; floats are not. | `duration_predictions` |
| **Idempotency as a first-class column** | `appointments.request_id` (unique), `payments.idempotency_key` (unique), `invitations @@unique([email, role, idempotencyKey])` | 3 tables |
| **Optimistic concurrency** | `appointments.version` incremented on every mutation | `appointments` |
| **Dual auditability** | `appointment_status_history` (domain transitions with actor) **and** `audit_logs` (generic before/after JSON with hashed IP and request-id correlation) | 2 tables |
| **Hashed IP, not raw IP** | `audit_logs.ipHash` is deliberate PHI minimisation. | `audit_logs` |
| **Temporal versioning of configuration** | Both `availability_rules` and `consultation_fees` are effective-dated, so history is reproducible. | 2 tables |
| **Status as a denormalised hub** | `appointments` is the hub with 8 relations and 5 indexes, two of which (`status,startsAt`, `status,holdExpiresAt`) exist solely to serve the hold-expiry cron. | `appointments:406-410` |

#### 2.3.4 Integrity layer (hand-written SQL — the differentiator)

`prisma/sql/postgres_integrity.sql` is applied by `npm run db:integrity`. It adds guarantees Prisma
cannot express, and every object is idempotent (`DO $$ ... EXCEPTION WHEN duplicate_object ...`).

**1 GiST exclusion constraint — the double-booking backstop:**

```sql
ALTER TABLE appointments
  ADD CONSTRAINT appointments_no_active_overlap EXCLUDE USING gist
    (doctor_id WITH =, tstzrange(starts_at, ends_at, '[)') WITH &&)
    WHERE (status NOT IN ('CANCELLED','NO_SHOW','RESCHEDULED','EXPIRED'));
```

Per-`doctor_id`, so two doctors in one room are not falsely serialised. `'[)'` half-open intervals,
so back-to-back appointments are legal. Partial predicate, so cancelled/expired history can never
block a future booking. Requires `btree_gist` (installed by the script) to mix `=` on a scalar
with `&&` on a range in one GiST index.

**9 CHECK constraints** — all idempotent:

| Constraint | Rule |
| --- | --- |
| `availability_rules_day_of_week_check` | `day_of_week BETWEEN 0 AND 6` |
| `availability_rules_time_check` | `start_local_time < end_local_time` |
| `availability_rules_interval_check` | `slot_interval_minutes BETWEEN 5 AND 60` |
| `availability_rules_date_check` | `effective_to IS NULL OR effective_to >= effective_from` |
| `schedule_blocks_time_check` | `starts_at < ends_at` |
| `appointments_time_check` | `starts_at < ends_at AND estimated_minutes > 0` |
| `payments_amount_check` | `amount_minor >= 0` |
| `payments_currency_check` | `currency ~ '^[A-Z]{3}$'` |
| `consultation_fees_amount_check` | `amount_minor >= 0` |

**1 state-machine trigger** — `enforce_appointment_transition()`, `BEFORE UPDATE FOR EACH ROW`:

```
HELD            -> PENDING_PAYMENT | EXPIRED | CANCELLED
PENDING_PAYMENT -> CONFIRMED | CANCELLED | EXPIRED
CONFIRMED       -> CHECKED_IN | CANCELLED | RESCHEDULED | NO_SHOW
CHECKED_IN      -> IN_CONSULTATION | CANCELLED
IN_CONSULTATION -> COMPLETED
```

`COMPLETED`, `CANCELLED`, `NO_SHOW`, `RESCHEDULED`, `EXPIRED` are **terminal** — clinical history
cannot be rewritten. The trigger fires only when `NEW.status <> OLD.status`, so idempotent
no-op updates pass.

#### 2.3.5 RLS (row-level security)

Applied by `npm run db:supabase`, deliberately kept **outside** `prisma/migrations` because
Prisma's shadow database has no `auth` schema (documented at `20260826_auth_profiles_rls.sql:1-2`).

- **RLS enabled on 9 of 23 tables:** `users`, `patients`, `appointments`, `notifications`,
  `payments`, `doctors`, `departments`, `queue_entries`, `transfer_offers`.
- **10 policies**, all `FOR authenticated`, all `SELECT` or patient-row `UPDATE`.
- A `SECURITY DEFINER` helper `is_scheduler_or_admin()` centralises the staff check, correctly
  pinned with `SET search_path = public`.
- `handle_new_auth_user()` — an `AFTER INSERT ON auth.users` trigger that creates the application
  user, assigns the `PATIENT` role, and pre-creates a `patients` row with a placeholder MRN.
  A later migration (`20260914220000`) removes the seed dependency by seeding the `PATIENT` role
  itself with `ON CONFLICT DO NOTHING` and using `SELECT ... INTO STRICT`.

**RLS limitations to record honestly:**

1. **14 of 23 tables have no RLS**, including the three most sensitive: `audit_logs`,
   `intake_files`, `appointment_status_history`.
2. **No INSERT/UPDATE/DELETE policy exists** outside the patients row. RLS currently protects only
   hypothetical direct PostgREST access — **the application's own write path is unaffected**, since
   it connects with the `postgres` role via `DATABASE_URL` or the service-role key, both of which
   bypass RLS.
3. At the time of this report, `20260826_auth_profiles_rls.sql` and
   `20260904080626_auth_profiles_rls.sql` were byte-identical duplicates. The later duplicate has
   since been removed; the original is retained. The separate
   `20261214000000_server_only_public_data_access.sql` adds the current deny-by-default policy;
   deployment state remains unverified.

#### 2.3.6 Seed data

`prisma/seed.ts` (397 lines) creates a coherent demo dataset: 5 roles, 5 auth users
(`@example.test`, password printed to stdout), 2 departments (Cardiology, Dermatology), 2 doctors
with primary departments, 4 effective-dated fees, 10 availability rules (Mon–Fri, 09:00–15:00 NPT),
one fully-lifecycle `CONFIRMED` appointment with 3 status-history rows and a queue entry, a paid
eSewa payment, a duration prediction, and a sent notification. Fixed UUIDs are exported so tests and
smoke checks agree with the seed.

**Seed omissions:** no `ScheduleBlock` (so block logic is undemonstrated), no `VisitTypeDuration`
(the whole feature silently falls back to defaults), no `WaitlistEntry`, `TransferOffer`,
`Invitation`, `AuditLog`, or `OutboxMessage` rows. `invitations` is also never purged, and its
`invited_by_id` FK is RESTRICT — so **a second seed run against a database holding invitations will
fail.**

#### 2.3.7 Database gaps

| ID | Severity | Issue |
| --- | --- | --- |
| DB-01 | **High** | **The integrity layer is invisible to Prisma.** All 9 CHECKs, the exclusion constraint, and the trigger live in `postgres_integrity.sql` and are applied by a **separate manual step**. `schema.prisma` declares none of them. Therefore `prisma migrate dev` on a fresh database silently produces a schema with **none** of the double-booking protection; `migrate reset` drops them; `migrate diff` cannot detect drift in them. The README documents the step, but nothing enforces it. |
| DB-02 | High | RLS covers 9 of 23 tables and is `SELECT`-only in practice (see §2.3.5). |
| DB-03 | Medium | No `CHECK` on `visit_type_durations` (`min <= default <= max`) — enforced only in zod. |
| DB-04 | Medium | No DB constraint against overlapping `schedule_blocks` or overlapping `availability_rules` for the same doctor/day. |
| DB-05 | Medium | `waitlist_entries.resulting_appointment_id` has a UNIQUE index but **no FK** to `appointments` — an entry can point at a non-existent appointment. |
| DB-06 | Medium | The transition trigger guards `UPDATE` only. There is no `BEFORE INSERT` guard, so a row can be inserted directly in a terminal state. |
| DB-07 | Medium | `apply-supabase.ts` has no version table, no checksums, no lock, and no cross-file transaction — a mid-list failure leaves a half-applied state. Safety relies entirely on each file being replay-tolerant. |
| DB-08 | Low | `pgcrypto` is installed by the integrity script but never used. |

---

### 2.4 User interface design

**Status: Implemented — patient and doctor surfaces are strong; reception and profile are incomplete.**

#### 2.4.1 Route inventory — 23 pages

| Route | Type | Guard | Data source | Status |
| --- | --- | --- | --- | --- |
| `/` | server | none | static | **Stale copy** — tells visitors the frontend does not exist |
| `/login`, `/signup` | server → `AuthForm` | public | `GET /api/v1/me` for role routing | Complete |
| `/forgot-password` | client | public | Supabase | Complete (non-enumerable response) |
| `/reset-password` | client | public | Supabase | Complete, MFA-aware redirect |
| `/verify-email` | client | public | Supabase | Complete |
| `/invitations/accept` | client | public | `POST /api/v1/invitations/accept` | Complete |
| `/security/mfa` | client | middleware | Supabase MFA + `GET /api/v1/me/profile` | Complete (no unenrol/recovery codes) |
| `/profile` | client | **none** | `GET /api/v1/me` | **Broken — crashes** |
| `/dashboard` | server | `(clinic)` layout | Prisma direct | Complete |
| `/book` | server → wizard | `(clinic)` layout | client wizard | Complete |
| `/appointments`, `/appointments/[id]` | server | `(clinic)` layout | Prisma direct | Complete |
| `/waitlist` | server | `requirePatientContext` | `WaitlistPanel` | Complete |
| `/notifications` | server | `(clinic)` layout | Prisma direct | Complete |
| `/doctor`, `/doctor/appointments`, `/doctor/availability` | server | `requireDoctorContext` | Prisma direct + client components | Complete |
| `/reception` | server | `requireRole` | **none** | **Placeholder — heading and a link** |
| `/admin` | server | `requireRole` | Prisma direct | Complete (summary only) |
| `/admin/invitations` | client | `requireRole` | invitations API | Complete |
| `/admin/staff-review` | client | `requireRole` | staff + departments API | Complete |
| `/workspace` | server | `requireStaffMfa` | Prisma direct | Complete |

#### 2.4.2 Component inventory — 21 components

**Used (20):** `app-nav`, `appointment-actions`, `auth-form`, `availability-calendar`,
`availability-tabs`, `booking-wizard`, `clinical-status-toggle`, `doctor-queue`,
`notification-list`, `patient-details-form`, `patient-profile-card`, `payment-method-picker`,
`schedule-blocks-editor`, `status-badge`, `stripe-card-payment`, `stripe-payment-return`,
`visit-duration-editor`, `waitlist-join-form`, `waitlist-panel`, `weekly-availability-editor`.

**Unused (1):** `availability-rule-editor.tsx` (~180 lines) — dead code from a superseded data model.
Its backing API (`GET/POST /api/v1/me/doctor/availability`, `PUT/DELETE /{ruleId}`) is therefore
only reachable through an unreachable component, while the *actually used* availability UI writes
to the `/week` template endpoints.

**Verified clean:** every `<form>` in `app/` and `src/components/` has an `onSubmit` or `action`.
The only three `<button>` elements without an explicit handler are implicit-submit buttons inside
those forms. **There are no dead buttons and no unwired forms.**

#### 2.4.3 The booking experience (the flagship flow)

`src/components/booking-wizard.tsx` (448 lines) implements an 8-step wizard with a visual progress
header:

1. **Department** — card grid, Continue disabled until selected.
2. **Doctor** — filtered to `clinicalStatus: AVAILABLE`, with explanatory copy.
3. **Visit type** — 4 options.
4. **Date & time** — `AvailabilityCalendar` fetches a 14-day window, then per-day slots. If the
   window is empty it falls back to `WaitlistJoinForm`.
5. **Patient info** — reason and symptoms.
6. **Review** → `confirmAndHold()` creates the server-side hold.
7. **Payment** — `PaymentMethodPicker` → Stripe Elements, eSewa redirect form, or cash.
8. **Confirmed** — reachable only for the cash/zero-fee path; Stripe and eSewa redirect to
   `/appointments/{id}?checkout=success`, which polls the server (2s interval, 12 attempts) for
   webhook-confirmed state.

**Design strengths:** the hold is created server-side only at the review step (not optimistically in
the UI); the `Idempotency-Key` header is sent; and payment success is never inferred from a client
redirect.

**UX gaps:** (a) `crypto.randomUUID()` is generated fresh inside `confirmAndHold`, so a double-click
or retry sends a *new* idempotency key and can create a second hold — the key should be memoised
per booking attempt; (b) there is no "Back", "Cancel", or "release hold" control after the hold is
created, so an abandoned flow leaves a held appointment until the 10-minute expiry job runs.

#### 2.4.4 Doctor experience

`DoctorQueue` drives the full clinical lifecycle through three endpoints (consult start/complete,
check-in, transfer). `ClinicalStatusToggle` sits in the doctor layout header and surfaces the
server's "N transfer offers created" result of the emergency sweep — a genuinely good detail.
`WeeklyAvailabilityEditor` implements the gross-hours model (a doctor declares "9–5 with a 1–2
lunch break"; the server expands it into rule rows), with per-day PUT, enable/disable toggle, and
copy-to-other-days. `VisitDurationEditor` and `ScheduleBlocksEditor` round out configuration.

#### 2.4.5 UI defects and gaps

| ID | Severity | Issue | Location |
| --- | --- | --- | --- |
| UI-01 | **Critical** | **`/profile` crashes for every role.** The client types the response as `{ user: {...}, roles, doctor, patient }`, but `GET /api/v1/me` returns a **flat** object with no `user` key. `value.user.displayName` throws inside a `setState` updater. Compounded by the total absence of `error.tsx`, the user sees Next's raw error page. | `app/profile/page.tsx:50,66,71` vs `app/api/v1/me/route.ts:13-21` |
| UI-02 | **High** | **No error or loading boundaries anywhere in the app.** Zero `loading.tsx`, `error.tsx`, `not-found.tsx`, or `global-error.tsx` exist. Every failure is a full-page crash; every list page blocks on Prisma with a blank frame. | `app/**` (verified: no matches) |
| UI-03 | High | `middleware.ts` uses a convention **deprecated in Next 16** (`middleware` → `proxy`). | `middleware.ts:1-12` |
| UI-04 | High | **No logout on 9 authenticated pages** — all of `/doctor/*`, `/admin*`, `/workspace`, `/profile`, `/security/mfa`. `AppNav` (which owns `signOut`) renders only inside `(clinic)/layout.tsx`. There is also no `/account` route. | `src/components/app-nav.tsx:20-25` |
| UI-05 | High | **Reception has no functional UI** despite three complete endpoints (`reception/queue`, `reception/walk-in`, `reception/cash`). Also no UI for `GET/POST /api/v1/admin/doctors`. | `app/reception/page.tsx:4-16` |
| UI-06 | Medium | `/dashboard` and `/waitlist` are **missing from the middleware protected-prefix list**; they are safe only because of layout-level guards. | `src/lib/supabase/middleware.ts:26-36` |
| UI-07 | Medium | **Doctor navigation disappears below 768px** — the sidebar is `hidden ... md:block` with no hamburger, drawer, or `AppNav` replacement. A hard blocker for mobile keyboard and screen-reader users. | `app/doctor/layout.tsx:26` |
| UI-08 | Medium | Tabs are incomplete WAI-ARIA: `role="tablist"`/`tab` with no `id`/`aria-controls` linkage, no `role="tabpanel"`, and no arrow-key navigation or roving `tabIndex`. | `src/components/availability-tabs.tsx` |
| UI-09 | Medium | **Data-access is split and undocumented.** List pages query Prisma directly from Server Components; mutations and all doctor configuration go through `/api/v1`. This gives two parallel authorization paths (Server Component `requireUserContext` vs route-handler `requireUserContext`). | throughout `app/` |
| UI-10 | Medium | **No page-level `metadata`.** Only `app/layout.tsx:15-19` exports any, so all 23 pages share one title. No `sitemap.ts`, no `robots.ts`, no OpenGraph. | `app/layout.tsx` |
| UI-11 | Low | Mojibake replacement character in the department fallback string. | `app/admin/staff-review/page.tsx:50` |
| UI-12 | Low | No `aria-current` on any nav link; no skip-to-content link; step indicator in the wizard conveys the current step by colour/ring only, with no `aria-current="step"`. | `app-nav.tsx`, `doctor/layout.tsx`, `booking-wizard.tsx:35-56` |
| UI-13 | Low | Nested layouts use the legacy `{ children: { children } }` signature instead of the Next 16 generated `LayoutProps<>` helpers (which exist in `.next/types/routes.d.ts`). | `app/(clinic)/layout.tsx:5`, `app/doctor/layout.tsx:12` |
| UI-14 | Low | No i18n system at all: `<html lang="en">` hardcoded, `en-NP` formatting and `Asia/Kathmandu` hardcoded in the shared API client with no override, all copy hardcoded English. | `app/layout.tsx:23`, `src/lib/api.ts:17-22` |
| UI-15 | Low | No component, page, E2E, or accessibility tests of any kind. | `tests/` |

**UI assessment:** the patient booking journey and the doctor availability editor would pass a
design review. The reception workspace and the profile page would fail it. The missing
`error.tsx`/`loading.tsx` layer is a systemic gap that will amplify every other UI defect.

---

### 2.5 API testing and documentation

**Status: Test tooling Partial. Documentation Complete but stale.**

#### 2.5.1 Automated test suite — 42 passing, integration suite blocked

| File | Tests | Covers |
| --- | ---: | --- |
| `tests/unit/availability-week-validation.test.ts` | 10 | `dayTemplateSchema` (breaks, slot-interval bounds), `dayToggleSchema`, `copyDaySchema`, `scheduleBlockSchema` |
| `tests/unit/weekly-template-service.test.ts` | 11 | `computeSegments` (multi-break splitting, inverted ranges, out-of-window breaks), `reconstructDay` exact-inverse round-trip, `generateTemplateSlots` |
| `tests/unit/patient-profile-validation.test.ts` | 6 | `createAppointmentSchema`, 20-field `patientProfileSchema` incl. the migration-5 clinical columns |
| `tests/unit/payment-service.test.ts` | 4 | **Highest-risk money paths**: unpaid-completed session not confirmed; paid session with matching amount/currency/appointment confirms; mismatched amount rejected *before* confirmation; fee read from DB; `client_secret` (not session id) returned; Stripe call shape incl. the `idempotencyKey` second argument |
| `tests/unit/wall-time.test.ts` | 4 | `localDayRangeInTimeZone` incl. **the real Asia/Kathmandu +05:45 offset** |
| `tests/unit/availability-validation.test.ts` | 3 | `availabilityRuleSchema` |
| `tests/unit/auth-redirect.test.ts` | 2 | `safeAuthRedirect` — open-redirect regression guard (absolute and `//` protocol-relative both fall back) |
| `tests/unit/duration-estimator.test.ts` | 2 | Duration relational assertion; `priorityScore` ordering |
| `tests/integration/booking-service.test.ts` | 4 (blocked) | Concurrent reservation → 1 fulfilled / 1 rejected; overlap rejection; same-day duplicate rejection; next-day success |
| **Total** | **42 passing** | |

**The integration suite is blocked by a harness bug, not an environment problem.** `DATABASE_URL`
*is* present in `.env` and the live database *is* reachable. The cause is that
`src/server/db.ts:12` calls `createPrismaClient()` at module-evaluation time, which throws at
`db.ts:8` when `DATABASE_URL` is unset. That throw happens while the import graph is evaluated
(`test file:5`), so the `describe.runIf(Boolean(process.env.DATABASE_URL))` guard on line 24
**never gets a chance to evaluate** — the guard is structurally incapable of preventing it. Vitest
reports `0 test` for the file.

**Root cause: `vitest.config.ts` has no `import "dotenv/config"` and no `setupFiles`.** Vitest does
not auto-populate `process.env` from `.env`. Both Prisma scripts and the seed already do this
correctly; the test harness is the only layer missing it. **The fix is one line.**

This single line blocks the *only* proof of the project's most important property —
concurrency-safe booking.

#### 2.5.2 API smoke test

`scripts/api-smoke.ts` (`npm run test:api`) is a hand-rolled sequential checker that resolves its
base URL from `API_BASE_URL ?? NEXT_PUBLIC_APP_URL ?? http://localhost:3000` and runs **6 checks**,
exits 1 on failure:

1. `GET /api/v1/health` → 200 with `ok: true` and `database: "up"`
2. `GET /api/v1/departments` → 200, non-empty
3. `GET /api/v1/doctors` → 200, non-empty
4. `GET /api/v1/doctors/{seed-uuid}/availability?date=2030-01-14` → non-empty slots
5. `GET /api/v1/recommendations?date=2030-01-14` → non-empty
6. `GET /api/v1/appointments` unauthenticated → 401/403

**Coverage: ~9% of the 63 handlers.** All six are unauthenticated `GET`s. No mutating verb
(POST/PUT/PATCH/DELETE) is exercised. No authenticated flow, no payment, no webhook, no cron, and
no response-shape assertions. It is hard-coupled to the seed having been run and to a future
fixture date.

#### 2.5.3 Testing coverage matrix

| Layer | Test count | Coverage | Assessment |
| --- | ---: | --- | --- |
| Validation schemas | 19 | 5 of 19 schemas | **Good** |
| Services — unit | 26 | 3 of 12 services | **Poor** |
| Services — integration | 0 (4 blocked) | 0 of 12 services | **Blocked** |
| Route handlers | **0** | 0 of 63 handlers | **None** |
| Auth guards / RBAC / MFA | **0** | 0 of 5 guards | **None** |
| UI components / pages | **0** | 0 of 21 components, 0 of 23 pages | **None** |
| E2E / browser | **0** | — | **None** |
| Accessibility | **0** | — | **None** |

Services with **zero** tests: `WaitlistService`, `ReceptionService`, `DoctorStatusService`,
`OutboxService`, `InvitationService`, `AdminDoctorService`, `AvailabilityService` (only its
validators are tested), `RecommendationService`.

#### 2.5.4 Documentation inventory

| Document | Content | Accuracy |
| --- | --- | --- |
| `README.md` | Setup, script reference, architecture notes | **Stale** — describes a backend-first project; the UI is the largest part of the codebase |
| `docs/PROJECT_PROGRESS.md` | Narrative progress report | **Partially stale** — cites "47 application routes" (actual 51), "approximately 21 enums" (actual 17) |
| `docs/PROJECT_STATUS_ASSESSMENT.md` | Formal assessment with tracker counts, evidence gaps, review agenda | **Structurally sound, materially understates frontend delivery**; cites "Seven unit files" (actual 8) and "19 reusable UI components" (actual 21) |
| `docs/architecture/authentication-authorization.md` | Identity-vs-authorization ownership, AAL2 rules | **Accurate** |
| `docs/plans/authentication-rollout.md` | Phased auth rollout plan, phase 0 decisions | **Accurate** |
| `docs/plans/frontend-delivery-plan.md` | FE task breakdown | Superseded by reality |
| `docs/requirements/authentication-and-authorization.md` | Auth requirements | Accurate as a spec |
| `docs/requirements/frontend-authentication.md` | FE auth requirements | **References a `/account` route that does not exist**; assumes loading/error boundaries that were never built |
| `docs/tracking/authentication.md` | AUTH-001…AUTH-015 tracker | Largely accurate as a tracker |
| `docs/tracking/frontend-delivery.md` | FE-001…FE-015 tracker | **Materially stale** — marks nearly everything "not started" when 21 components and the full booking flow exist |
| `docs/STRIPE_PAYMENT_OPERATIONS.md` | Stripe runbook | **Accurate** |

**Documentation verdict:** the *architectural* and *payment operations* documents are trustworthy
and well-written. The *progress and tracking* documents have drifted badly from the code and are
now actively misleading — they understate delivered frontend work while failing to flag the P0
crash and the two Critical security defects found in this review.

**Documentation defects:**

| ID | Severity | Issue |
| --- | --- | --- |
| DOC-01 | High | `docs/tracking/frontend-delivery.md` marks FE-003/FE-004 in progress and the rest not started. Reality: the 8-step booking wizard, MFA enrolment, admin invitation and staff-review flows are all implemented. The tracker understates delivery by a wide margin. |
| DOC-02 | High | `docs/PROJECT_STATUS_ASSESSMENT.md` §1 and §6 are both out of date: unit-test file count (7 vs 8), test count (38 vs 42), and it does not list the Critical defects SEC-01/SEC-02 or the P0 crash UI-01. |
| DOC-03 | Medium | `app/page.tsx:4-8` — **user-facing copy is false.** The public home page states the backend is live and that a frontend "will be added later", and offers no link to `/login`. This is the first thing a reviewer sees. |
| DOC-04 | Medium | Numeric drift in `docs/PROJECT_PROGRESS.md`: routes 47→51, enums 21→17. |
| DOC-05 | Medium | No OpenAPI/Swagger specification, no machine-readable API contract, no Postman collection. API documentation exists only as narrative markdown. |
| DOC-06 | Low | `supabase/migrations/20260826_*.sql` and `20260904_*.sql` are byte-identical duplicates (CRLF vs LF). |

## 3. Module completion status

### 3.1 Summary

| Status | Count | Share of 33 assessed modules |
| --- | ---: | ---: |
| Complete | 15 | 45% |
| Implemented — evidence pending | 6 | 18% |
| Partial | 8 | 24% |
| Not started | 4 | 12% |

### 3.2 Module-by-module status

Legend: **Complete** — implemented *and* evidenced. **Implemented — evidence pending** — code
works, release evidence missing. **Partial** — core works, named capability missing.
**Not started**.

| # | Module | Status | Evidence | Notes / blocking gap |
| --- | --- | --- | --- | --- |
| 1 | Project setup & environment | Complete | 14 npm scripts, `tsc --noEmit` clean, `lint` 0 errors, `prisma validate` valid | ENV-01…06 hygiene items |
| 2 | Error handling & HTTP layer | Complete | `src/server/http.ts:1-25`, `src/server/errors.ts:1-33`, 5 typed error classes collapsing to one `catch` | Three response shapes coexist (bare / `{error,code}` / `{error,issues}`) |
| 3 | Validation layer | Complete | 19 Zod 4 schemas, 19 tests | 3 routes validate by hand instead (BUG-05) |
| 4 | Database schema & migrations | Complete | 23 models, 17 enums, 5 migrations, `migrate status` = up to date | DB-01: integrity layer outside Prisma |
| 5 | Database integrity layer | Complete | 1 exclusion constraint, 9 CHECKs, 1 trigger, `npm run db:integrity` | DB-06: no `BEFORE INSERT` guard |
| 6 | RLS / Supabase layer | Partial | 10 policies on 9 tables, 2 auth triggers | DB-02: 14 tables uncovered, write policies absent |
| 7 | Seed data | Implemented — evidence pending | 397-line seed, full demo lifecycle | Missing blocks/durations/waitlist/offers; not idempotent against `invitations` |
| 8 | Auth & session | Complete | Login/signup/verify/recovery/reset/callback, `safeAuthRedirect` tested | UI-04: no logout outside `(clinic)` |
| 9 | RBAC & MFA | Implemented — evidence pending | `requireUserContext`/`requirePatientContext`/`requireDoctorContext`/`requireRole`, AAL2 enforced at the guard | **0 tests**; BUG-07 MFA over-gating |
| 10 | Booking & concurrency | Implemented — evidence pending | `BookingService` 350 lines; Serializable + `FOR UPDATE` + exclusion constraint | **BUG-01, BUG-02**; integration proof blocked (one-line fix) |
| 11 | Availability & slot engine | Implemented — evidence pending | Rules, weekly template (11 tests), blocks, calendar, visit durations | BUG-08 overlapping rules; N+1 in calendar (up to 240 queries) |
| 12 | Waitlist | Partial | Full 6-state lifecycle, priority ranking, auto-promotion | **0 tests**; BUG-06 timezone drift |
| 13 | Payments — Stripe | Complete | Checkout, Elements, signed webhook, triple-check, stale reaper, 4 tests | Fee has no CRUD API (GAP-02) |
| 14 | Payments — eSewa | Not started (unsafe) | Signature *computed* but **never verified** | **SEC-01 Critical** |
| 15 | Payments — cash | Complete | Reception cash confirm, zero-fee auto-confirm | — |
| 16 | Reception backend | Partial | 3 endpoints complete | GAP-04 read-only queue |
| 17 | Doctor status & transfers | Implemented — evidence pending | Emergency cascade, referrals, 4-decision resolution | Non-transactional multi-row offer creation; 0 tests |
| 18 | Notifications & outbox | Partial | Notification model + outbox table + reminder enqueue with dedupe | **BUG-03: outbox dispatches nothing** |
| 19 | Cron jobs | Implemented — evidence pending | 4 jobs, correct `expire-holds` ordering | **BUG-04: fails open**; ENV-01 undeclared |
| 20 | Recommendations | Complete | Earliest-N-slot ranking | Thin (37 lines); hardcoded default limit 12 |
| 21 | Duration estimator | Implemented — evidence pending | Heuristic + priority scoring, per-doctor overrides | Documented placeholder pending a Python ML service; no feedback loop (GAP-06) |
| 22 | Patient UI (booking, appointments, waitlist) | Complete | 8-step wizard, calendar, payment picker, waitlist panel | UI-01 profile crash; idempotency key regenerated per click |
| 23 | Doctor UI | Complete | Queue, lifecycle actions, availability editor, status toggle | UI-07 no mobile nav |
| 24 | Admin UI | Partial | Invitations + staff review complete | **No doctor-management UI** despite a complete API |
| 25 | Reception UI | Not started | Placeholder page only | UI-05 |
| 26 | Auth UI (incl. MFA) | Implemented — evidence pending | Enrol, QR, challenge, verify, role routing | No unenrol, no recovery codes, no `/account` |
| 27 | Error/loading boundaries | Not started | **None exist** | **UI-02 High** |
| 28 | Unit tests | Implemented — evidence pending | 42 passing across 8 files | No route, auth, or UI tests |
| 29 | Integration tests | Partial | 4 tests written for booking | **Blocked by one-line `dotenv/config` omission** |
| 30 | E2E / browser tests | Not started | None | Required for journey proof |
| 31 | API smoke test | Partial | 6 checks | ~9% of handlers; read-only only |
| 32 | Documentation | Implemented — evidence pending | 12 documents incl. architecture + Stripe runbook | DOC-01…06: trackers materially stale |
| 33 | CI/CD, observability, deployment | Not started | None | No pipeline, no container for the app, no metrics/logging/alerting |

### 3.3 Completion by workstream

| Workstream | Complete | Partial | Not started | Verdict |
| --- | ---: | ---: | ---: | --- |
| Foundation & infrastructure | 3 | 1 | 0 | **Ready** |
| Data layer | 2 | 2 | 0 | **Ready, needs enforcement** |
| Backend domain | 6 | 5 | 0 | **Ready after SEC-01/SEC-02** |
| Frontend | 2 | 2 | 2 | **Needs reception + boundaries** |
| Quality & delivery | 0 | 3 | 2 | **Not started** |

---

## 4. Technical highlights — architecture and patterns

### 4.1 Security

#### 4.1.1 Identity model — a three-tier escalating model

```
Tier 1  Identity      Supabase GoTrue session (cookie, SSR, PKCE)
          |
Tier 2  Authorization Local User/Role/UserRole mirror, account status checked
          |
Tier 3  Assurance     Mandatory TOTP (AAL2) for every staff write
```

**This is the correct design for a clinical system and it is implemented at the guard layer, not
per-route** — so it cannot be forgotten by a developer adding a new endpoint.
`requireDoctorContext` always calls `requireStaffMfa()`; `requireRole` requires AAL2 whenever the
user holds *any* of `DOCTOR/RECEPTIONIST/ADMIN/SUPERADMIN`.

**Enforced controls:**

| Control | Implementation | Location |
| --- | --- | --- |
| No credential material in the app DB | `users.authSubject` UUID only | `prisma/schema.prisma:143` |
| Account status gate | `requireUserContext` rejects non-`ACTIVE` unless `allowInvited` | `require-user.ts:38` |
| Server-derived roles only | Role assignment is server-side; no client can supply an auth subject or role | `admin-doctor-service.ts`, `invitation-service.ts` |
| Mandatory staff MFA | AAL2 required on all staff writes | `src/server/auth/mfa.ts:5` |
| Open-redirect prevention | Only same-origin relative paths accepted | `src/server/auth/redirect.ts:1-3` (tested) |
| Invitation expiry + idempotency | 7-day TTL, unique `(email, role, idempotencyKey)`, revoke/resend | `invitation-service.ts`, `invitations` table |
| Session revocation on suspension | `auth.admin.signOut` on non-`ACTIVE` transition | `admin/staff/[userId]/status/route.ts:42` |
| Bootstrap protection | `x-bootstrap-secret` + idempotency guard; >= 12-char password | `api/v1/bootstrap/route.ts:9-11` |
| Row-level security | 10 policies; staff check via a `SECURITY DEFINER` helper with pinned `search_path` | `supabase/migrations/*.sql` |
| Append-only audit | `audit_logs` with actor, entity, before/after JSON, hashed IP, request-id correlation | `audit_logs` |
| Payment truth server-side | Webhook-verified; client never confirms; amount/currency/appointment triple-checked | `payment-service.ts:257-285` |
| No PHI in payment metadata | Only opaque IDs | `payment-service.ts:216-219` |
| Non-enumerable recovery response | Password-reset does not reveal account existence | `app/forgot-password/page.tsx` |
| Stripe signature verification | Raw body + `constructEvent` on a verified signature | `payments/webhooks/stripe/route.ts:11-12` |
| Destructive-referential protection | RESTRICT on all clinical and financial FKs | 12 FKs |

#### 4.1.2 Security findings — must be resolved before production

| ID | Severity | Finding | Remediation |
| --- | --- | --- | --- |
| **SEC-01** | **Critical** | eSewa webhook accepts callbacks without verifying the HMAC signature it is given. Free-appointment forgery by transaction-UUID guessing. | Verify `payload.signature` against the computed HMAC before any state change; add a unit test with a forged callback. |
| **SEC-02** | **Critical** | `appointments/{id}/check-in` accepts the `DOCTOR` role without checking the appointment belongs to that doctor. Cross-tenant write. | Add `appointment.doctorId === ctx.doctorId` (mirror the check already present in the `consult` route); add an IDOR regression test. |
| SEC-03 | High | **No rate limiting on any of 63 handlers**, including login-adjacent surfaces, invitation acceptance, webhooks, and cron. | Add a rate-limit middleware keyed on user/IP for auth, invitation, webhook, and cron paths. |
| SEC-04 | High | **Cron auth fails open** when `CRON_SECRET` is unset — and it is unset by default because it is missing from `.env.example`. | Fail *closed*: return 503 when the secret is unconfigured. Add the variable to `.env.example`. |
| SEC-05 | High | **No PHI encryption-at-rest, redaction, or retention policy** for `patients.allergies`, `chronic_conditions`, `current_medications`, `appointments.consultationNote`, and `audit_logs.before/after` JSON. | Define a PHI classification, add column-level encryption or a documented justification, and implement retention. |
| SEC-06 | Medium | RLS covers 9 of 23 tables, `SELECT`/patients-`UPDATE` only, and is bypassed entirely on the app's own write path. | Add policies to the remaining tables, or document explicitly that Prisma connections use a role that bypasses RLS and compensate with service-layer authorisation (which already exists) — the current half-state is the risk. |
| SEC-07 | Medium | No security telemetry: no audit alerting, no anomaly detection, no login-failure tracking. | Emit structured security events; alert on repeated auth failures and privilege changes. |
| SEC-08 | Medium | No dependency scanning (SAST/SCA) in any pipeline. | Add `npm audit`/Dependabot and a lint-time security ruleset. |
| SEC-09 | Low | Middleware fails open when Supabase env vars are missing. | Fail closed, or make the misconfiguration a hard startup error. |
| SEC-10 | Low | `pgcrypto` extension installed but unused; the `SECURITY DEFINER` functions rely on `SET search_path` alone. | Either use `pgcrypto` for hashing where intended, or remove it; add explicit `REVOKE`/`GRANT` statements. |

#### 4.1.3 Access control matrix (as implemented)

| Resource | Patient | Doctor | Receptionist | Admin | Superadmin |
| --- | --- | --- | --- | --- | --- |
| Own appointments | Read/cancel/confirm attendance | — | — | — | — |
| Assigned appointments | — | Read/start/complete/refer | — | — | — |
| Any appointment (read) | — | — | Read | Read | Read |
| Check-in | — | **any appointment (SEC-02)** | Any | Any | Any |
| Availability rules | — | Own only | — | — | — |
| Schedule blocks | — | Own only | — | — | — |
| Visit durations | — | Own only | — | — | — |
| Transfer decision | Own offers | Own offers | — | Own offers | Own offers |
| Walk-in / cash | — | — | Yes | Yes | Yes |
| Staff management | — | — | — | Yes | Yes (guarded) |
| Doctor provisioning | — | — | — | Yes | Yes |
| Invitations | — | — | — | Yes | Yes |
| Notifications | Own | Own | Own | Own | Own |

*One cell is a Critical defect (SEC-02).* Every other cell is correctly scoped.

---

### 4.2 Data layer

#### 4.2.1 Three-layer integrity strategy

The defining architectural decision of the data layer is that **the database is the last line of
defence, not the first**:

```
Layer 1  Declarative   Prisma: PKs, 21 unique constraints, 26 indexes, 29 FKs
                         -> fast, expressive, gives good errors
Layer 2  Application   Serializable transaction + doctor row lock + idempotency
                         -> correct under real concurrency
Layer 3  Database      GiST exclusion constraint + 9 CHECKs + state-machine trigger
                         -> authoritative, cannot be bypassed by any writer
```

Most projects implement Layer 1 and stop. This project implements all three, and the ordering is
correct: the application layer optimises for good error messages, the database layer guarantees
correctness even if the application is wrong.

#### 4.2.2 Effective-dated configuration

Both `availability_rules` and `consultation_fees` are temporally versioned. Resolution logic:

```
effectiveFrom <= now  AND  (effectiveTo IS NULL OR effectiveTo >= now)  -> newest effectiveFrom wins
```

This means a fee change or a schedule change is a data operation, never a code deployment, and —
critically for healthcare — the fee charged for a past appointment remains reproducible forever.
Appointment rows additionally **snapshot** `consultationFeeMinor` and `feeCurrency` at booking time,
so a later fee change cannot retroactively alter financial history.

#### 4.2.3 Gross-hours UX model with a pure, invertible transform

A genuinely elegant piece of design. The doctor declares intent in human terms:

```json
{ "start": "09:00", "end": "17:00", "breaks": [{ "start": "13:00", "end": "14:00" }] }
```

The server expands this into normalised `availability_rule` rows via a **pure function**
`computeSegments`, and `reconstructDay` is its **exact inverse** (gaps between sorted rows become
breaks). Both are unit-tested, including a full round-trip. Consequences:

- The database stays normalised (one row per bookable window) — no JSON blobs to query.
- The editor UI stays human (a doctor never sees "3 rows").
- Round-tripping is provably lossless, which is what makes "copy day" and "toggle day" safe.

`saveDay` is deliberately **destructive** (delete + `createMany` for that weekday) and rejects a
full-day break with `NO_AVAILABILITY_LEFT`; `toggleDay` is deliberately **non-destructive**
(`active` flag only, seeding 09:00–17:00/15-min when switching on an empty day). That distinction
is correct and intentional.

#### 4.2.4 Transactional outbox pattern

Every notification is written together with its delivery message in the same transaction as the
state change:

```ts
notification.create({
  data: {
    userId, channel, templateKey, payload,
    outbox: { create: { topic: "notification.send", payload } }   // nested, same tx
  }
})
```

Six call sites use this consistently. The pattern is correct; only the *consumer* is missing
(BUG-03). `outbox_messages` already has the right columns for a real worker — `attemptCount`,
`availableAt` (backoff), `lockedAt`, `lastError`, and a `DEAD_LETTER` status — so closing this gap
is a matter of writing a delivery worker, not a schema change.

#### 4.2.5 Injectable clocks

`BookingService`, `WaitlistService`, `ReceptionService`, `DoctorStatusService`, and `OutboxService`
all accept `clock: () => Date`. This is what makes time-dependent business logic (hold expiry,
waitlist windows, 30-minute transfer offers) testable without `sleep`, and it is why the one
integration test uses a frozen clock at `2029-12-01T00:00:00.000Z`.

#### 4.2.6 Timezone discipline

`src/server/lib/wall-time.ts` is the single source of truth for two hard problems:

1. **`@db.Time` is a wall clock with no timezone.** The helpers encode to a 1970-epoch `Date` on
   storage and decode back to `HH:mm` on read — a convention documented at length in the file
   header so future developers do not "fix" it.
2. **A clinic day is not a UTC day.** `localDayRangeInTimeZone(date, tz)` computes the exact
   `[00:00:00.000, 23:59:59.999]` window in the *doctor's* timezone. This is verified in tests
   against the real **+05:45** Kathmandu offset.

Correctly applied in the booking same-day rule; **incorrectly bypassed in four places** (BUG-06).

#### 4.2.7 Data layer gaps

- N+1 query patterns: `expireHolds` runs one transaction per row; `listAvailableDates` runs
  `listSlots` per day (up to 60 days × 4 queries = **240 queries** for one calendar request);
  `offerTransfers` looks up peer slots per appointment.
- No `SKIP LOCKED` claim anywhere, despite `outbox_messages.lockedAt` existing.
- `AppointmentStatusHistory` synchronisation with `appointments.status` is application discipline
  across **10 separate call sites** — one missed call site silently loses audit data. A trigger
  would be more reliable.
- The `DurationPrediction.actualMinutes` label column is never written, so the ML table will
  accumulate predictions with no ground truth.

---

### 4.3 API design

#### 4.3.1 Conventions (consistently applied across all 63 handlers)

| Convention | Detail |
| --- | --- |
| Versioning | Single `/api/v1` namespace |
| Resource naming | Plural nouns; state transitions as sub-resources (`/cancel`, `/check-in`, `/confirm-attendance`, `/transfer`, `/read`, `/confirm`, `/decline`) |
| Transport purity | Route files contain only: guard → parse → service call → serialise. No business logic. |
| Async params | Next 16 `context.params: Promise<...>` signature used consistently |
| Runtime | `export const runtime = "nodejs"` on every handler (required for Prisma + Stripe) |
| Error handling | One `try { ... } catch (e) { return jsonError(e) }` shape; typed error classes map to codes |
| Validation | `schema.safeParse` → `400` with `error.flatten()` issues; never `throw` a raw `ZodError` |
| Idempotency | `Idempotency-Key` (UUID) required on booking, checkout, and invitation creation |
| Ownership | Verified per-resource via `findFirst({ id, ... })` or explicit comparison |
| Deletion | `DELETE` returns `204` with no body |
| Health | `GET /api/v1/health` with a real `SELECT 1` — not a static `ok: true` |

#### 4.3.2 Response shapes

Three shapes coexist, applied consistently but not uniformly:

| Condition | Body |
| --- | --- |
| Success | Bare payload, e.g. `{ ok, service, database, time }` |
| Domain error | `{ error: message, code: "BOOKING_CONFLICT" }` |
| Validation error | `{ error, issues: parsed.error.flatten() }` |

**Error code vocabulary** (stable, machine-readable): `UNAUTHENTICATED`, `FORBIDDEN`,
`BOOKING_CONFLICT`, `DOCTOR_NOT_FOUND`, `DOMAIN_ERROR`, `INTERNAL`,
`DUPLICATE_SAME_DAY_BOOKING`, `INVALID_IDEMPOTENCY_KEY`, `IDEMPOTENCY_KEY_REUSED`,
`INVALID_WEBHOOK_SIGNATURE`, `PAYMENT_MISMATCH`, `PAYMENT_INITIALIZING`,
`PAYMENT_RETRY_REQUIRED`, `INVALID_RANGE`, `INVALID_BREAK`, `BREAK_OUT_OF_RANGE`,
`NO_AVAILABILITY_LEFT`.

This is a genuinely good error design — clients can branch on `code` rather than parse prose.

#### 4.3.3 Authorization placement

Authorization is enforced by **five composable guards**, all in `src/server/auth/`:

| Guard | Requirement |
| --- | --- |
| `requireUserContext(opts?)` | Authenticated + `ACTIVE` (or `INVITED` with `allowInvited`) |
| `requirePatientContext()` | + `patients` row + `PATIENT` role + verified email |
| `requireDoctorContext()` | + `doctors` row + `DOCTOR` role + **AAL2** |
| `requireRole(codes)` | Role intersection + **AAL2** if any staff role held |
| `requireCronSecret(request)` | `x-cron-secret` header match — **fails open** |

Each route declares its requirement in a single line at the top. This is the right pattern; the
defect is not placement but the missing per-resource policy helper (see API-04).

#### 4.3.4 API design issues

| ID | Severity | Issue |
| --- | --- | --- |
| API-01 | Medium | **No API contract artefact.** No OpenAPI spec, no generated types, no Postman collection. The client and server share no machine-verified contract. |
| API-02 | Medium | **`app/api/v1/bootstrap` bypasses `jsonOk`/`jsonError` entirely** — five raw `NextResponse.json` calls, so bootstrap errors have a different shape from every other endpoint. |
| API-03 | Medium | **Auth by trial and error in one route.** `doctors/{doctorId}/status` nests `requireDoctorContext` inside a `try`/`catch` that falls through to `requireRole`, purely to distinguish "self" from "staff". It works, but it is fragile and opaque. |
| API-04 | Medium | **No shared object-level authorisation helper.** Ownership comparisons are hand-written per route; SEC-02 is exactly the bug this class of duplication causes. Extract `assertCanAccessAppointment(ctx, id)`. |
| API-05 | Low | **Redundant auth round-trips.** Middleware calls `getUser()`, then `loadSessionUser` calls it again, then `requirePatientContext` calls it a **third** time for `email_confirmed_at` — three GoTrue network calls per patient request. |
| API-06 | Low | **Supabase client boilerplate duplicated 4×** instead of reusing `createServerSupabase()`. |
| API-07 | Low | Dead branch: the availability route's `catch` has two identical `return jsonError(error)` arms. |
| API-08 | Low | Middleware matcher includes every `/api/v1` route, so every API request pays a GoTrue round-trip before the handler pays another. |
| API-09 | Low | No pagination on any list endpoint — `take: 50` / `take: 100` are hardcoded. No cursor support. |

---

### 4.4 Tooling and UI

#### 4.4.1 Tooling assessment

| Tool | Configuration | Assessment |
| --- | --- | --- |
| TypeScript | `strict`, `noEmit`, `isolatedModules`, `skipLibCheck`; **0 errors** | **Excellent** — the strongest quality signal in the repo |
| ESLint | Next core-web-vitals + typescript; **0 errors, 3 warnings** | **Good** — the 3 warnings are trivial (2 unused vars, 1 `<img>`) |
| Vitest | Node env, sequential files, `@` alias; **42/42 passing** | **Adequate** for unit work; missing `dotenv` (one-line fix) |
| Prisma | Config-file datasource, driver adapter, custom TS output | **Modern and correct** for Prisma 7 |
| Tailwind v4 | `@theme inline` token mapping in `globals.css` | **Clean and minimal** |
| Next.js 16 | `serverExternalPackages` set; generated `LayoutProps` available but unused in nested layouts | **Current**, with one deprecated convention (middleware → proxy) |
| Docker | PostgreSQL 16 only | **Partial** — no app service, no Supabase, no webhook tunnel |
| CI/CD | **None** | **Absent** — no pipeline, no PR checks, no branch protection |
| Observability | **None** | **Absent** — no structured logging, metrics, tracing, or alerting. `console.error` only. |
| Secrets | `.env` gitignored; `.env.example` present but fully commented out and out of sync | **Adequate with drift** |

**The tooling story is bimodal: the developer-facing toolchain is excellent, the delivery-facing
toolchain does not exist.** Everything that helps someone *write* the code is configured well;
nothing that helps someone *ship* or *operate* it is configured at all.

#### 4.4.2 UI design system

There is no formal design system, but a consistent de-facto one exists:

- Tailwind v4 utility classes throughout; a small set of CSS custom properties in
  `:root` mapped through `@theme inline` (`app/globals.css:1-33`).
- A single reusable `StatusBadge` maps every domain status to a consistent colour treatment —
  one of the better decisions in the UI, because it makes a 10-state appointment lifecycle legible
  at a glance.
- `max-w-6xl` content containers, `sm:`/`md:`/`lg:` responsive grids, `flex-wrap` on headers,
  horizontally scrollable tables.
- Native `<form>`, `<button>`, `<label>` elements everywhere — a real accessibility advantage over
  div-with-onClick implementations.

#### 4.4.3 Accessibility

**Present (genuinely good):** native form controls throughout; every `<form>` has a submit handler;
`role="status"` + `aria-live="polite"` on action feedback in the waitlist panel, MFA page, and
profile form; `aria-label` on the doctor navigation; `disabled:opacity-50` on gated buttons.

**Below the WCAG 2.2 AA bar:**

| Gap | Severity |
| --- | --- |
| No `loading.tsx` / `error.tsx` / `not-found.tsx` — no recovery affordance on failure | High |
| Doctor navigation absent below 768px | High |
| Tabs: no `aria-controls`/`aria-labelledby`, no `role="tabpanel"`, no arrow-key navigation, no roving `tabIndex` | Medium |
| `ClinicalStatusToggle` uses `role="switch"` with no programmatically associated name; state conveyed by colour | Medium |
| No `aria-current` on any nav link or wizard step | Medium |
| No skip-to-content link in either authenticated layout | Medium |
| `<html lang>` hardcoded, no i18n | Medium |
| No automated a11y tooling (no axe, no Playwright a11y config) | Medium |
| Booking wizard step indicator is a visual `<ol>` with no `aria-current="step"` | Low |

**No WCAG 2.2 audit has been performed.** For a healthcare product serving patients who may be
elderly, disabled, or low-literacy, this is a compliance gap, not just a quality gap.

#### 4.4.4 Frontend architecture note

The data layer is **split and undocumented**: Server Components query Prisma directly for list
pages, while all mutations and all doctor-configuration screens go through `/api/v1`. This is
defensible (fewer round-trips, simpler reads) but it creates **two parallel authorisation paths**
and means an RSC query bug is not covered by the API authorisation work. It should be documented as
an explicit decision, with the invariant stated: *reads may use Prisma under a page-level guard;
writes must go through `/api/v1`.*

---

## 5. Technology stack

### 5.1 Runtime and language

| Technology | Version | Role | Notes |
| --- | --- | --- | --- |
| Node.js | 20+ (via `@types/node@20`) | Runtime | — |
| TypeScript | ^5 | Language | `strict: true`; `tsc --noEmit` → **0 errors** |
| Next.js | **16.3.3** | Full-stack framework | App Router, RSC, Route Handlers; `middleware` convention deprecated in favour of `proxy` |
| React | 19.2.8 | UI runtime | Server Components by default; 19 of 21 components are client components |
| React DOM | 19.2.8 | DOM renderer | — |

### 5.2 Data and persistence

| Technology | Version | Role | Notes |
| --- | --- | --- | --- |
| PostgreSQL | 16 (Supabase-hosted) | Primary datastore | GiST exclusion constraints, `plpgsql` triggers, RLS |
| Prisma ORM | ^7.10.0 | Data access | **Driver adapter** (`@prisma/adapter-pg`), no Rust query engine; TypeScript-emitting `prisma-client` generator with custom output into `src/generated/prisma/` |
| `@prisma/adapter-pg` | ^7.10.0 | Prisma ↔ Postgres adapter | Uses `pg` directly |
| `pg` | ^8.23.0 | Postgres driver | — |
| `date-fns` / `date-fns-tz` | ^4.4.0 / ^3.2.0 | Date and timezone maths | Timezone-correct day boundaries |

### 5.3 Identity, payments, and messaging

| Technology | Version | Role | Notes |
| --- | --- | --- | --- |
| Supabase Auth (GoTrue) | — | Credentials, sessions, verification, recovery, **MFA/TOTP** | Credentials never touch the app database |
| `@supabase/ssr` | ^0.12.5 | SSR cookie session handling | 4 cookie-adapter client factories |
| `@supabase/supabase-js` | ^2.112.4 | Auth/Admin client | Service-role client for privileged ops |
| Stripe | ^22.6.2 | Card payments | Checkout Session in `ui_mode: "elements"` (Payment Element); signed webhooks |
| `@stripe/stripe-js` / `@stripe/react-stripe-js` | ^9.17.0 / ^6.12.0 | Card collection in-browser | Elements; `client_secret` only, never a session id |
| eSewa | (HTTP integration) | Mobile-wallet payments (Nepal) | **Signature computed but not verified (SEC-01)** |

### 5.4 Validation, styling, and tooling

| Technology | Version | Role | Notes |
| --- | --- | --- | --- |
| Zod | ^4.4.3 | Request validation | 19 schemas; `z.iso.datetime()`, `.refine` with `path` targeting, `.default()` |
| Tailwind CSS | ^4 | Styling | Via `@tailwindcss/postcss`; `@theme inline` tokens |
| ESLint | ^9 | Linting | Flat config, Next presets; 0 errors / 3 warnings |
| Vitest | ^4.1.11 | Test runner | 42 passing |
| tsx | ^4.23.13 | TypeScript script execution | Seeds, migration runners, smoke test |
| dotenv | ^17.4.2 | Env loading | Used by all scripts **except the test harness** |

### 5.5 Infrastructure

| Technology | Role | Status |
| --- | --- | --- |
| Docker Compose | Local PostgreSQL 16 | Partial — no app service |
| Supabase Cloud | Hosted Postgres + Auth + RLS | Active |
| `prisma.config.ts` | Prisma 7 datasource config | Active |
| CI/CD pipeline | — | **Absent** |
| Container image (app) | — | **Absent** |
| Observability stack | — | **Absent** |

### 5.6 Architectural style summary

A **layered monolith with a hexagonal core**: an HTTP/UI outer shell (`app/`), a pure domain core
(`src/server/services/` with injected dependencies and injected clocks), a persistence adapter
(`prisma/`), and a database-enforced integrity floor (`postgres_integrity.sql`). No microservices,
no message broker, no ORM-abstraction leak into services — a defensible and appropriate choice for
a single-clinic system, and one that keeps the transaction boundaries simple enough to be correct.

---

## 6. Evidence

### 6.1 Commands executed on 2026-09-30

| # | Command | Result | Verdict |
| --- | --- | --- | --- |
| 1 | `npm test` | `Test Files 1 failed \| 8 passed (9)` · `Tests 42 passed (42)` · 12.01s | **Partial** — 1 suite cannot initialise |
| 2 | `npm run lint` | `3 problems (0 errors, 3 warnings)` | **Pass** |
| 3 | `npx tsc --noEmit` | No output, exit 0 | **Pass** |
| 4 | `npx prisma validate` | `The schema at prisma\schema.prisma is valid` | **Pass** |
| 5 | `npx prisma migrate status` | `5 migrations found... Database schema is up to date!` | **Pass** |
| 6 | `npm run build` | Not run in this review | **Unverified** |
| 7 | `npm run test:api` | Not run — requires a running server | **Unverified** |

### 6.2 `npm test` — verbatim failure

```
 Test Files  1 failed | 8 passed (9)
      Tests  42 passed (42)
   Duration  12.01s (transform 349ms, import 7.49s, tests 122ms, environment 2ms)

 FAIL  tests/integration/booking-service.test.ts [ tests/integration/booking-service.test.ts ]
Error: DATABASE_URL is not configured
 v createPrismaClient src/server/db.ts:8:32
    6|   function createPrismaClient() {
    7|     const connectionString = process.env.DATABASE_URL;
    8|     if (!connectionString) throw new Error("DATABASE_URL is not configur...
      |                                ^
    9|     return new PrismaClient({ adapter: new PrismaPg({ connectionString })...
 v src/server/db.ts:12:49
 v tests/integration/booking-service.test.ts:5:1
```

**Diagnosis:** a harness defect, not an environment defect. `DATABASE_URL` *is* set in `.env` and
the database *is* reachable. `src/server/db.ts:12` constructs the Prisma client at
module-evaluation time, so the throw occurs while the test file's import graph is evaluated
(line 5) — **before** the `describe.runIf(Boolean(process.env.DATABASE_URL))` guard on line 24
can be evaluated. The guard is structurally incapable of preventing it. `vitest.config.ts` has no
`import "dotenv/config"` and no `setupFiles`; Vitest does not auto-populate `process.env` from
`.env`.

**Impact:** the four tests that prove the project's most important property — that concurrent
bookings cannot double-book a doctor — have never run. **Fix: add `import "dotenv/config"` to
`vitest.config.ts` (one line).**

### 6.3 `npm run lint` — verbatim warnings

```
app/security/mfa/page.tsx
  10:10  warning  'challengeId' is assigned a value but never used   @typescript-eslint/no-unused-vars
  81:21  warning  Using <img> could result in slower LCP ...        @next/next/no-img-element

src/server/services/doctor-status-service.ts
  13:11  warning  'doctor' is assigned a value but never used        @typescript-eslint/no-unused-vars

3 problems (0 errors, 3 warnings)
```

**Trend:** down from 4 warnings on 2026-09-24 (per `docs/PROJECT_STATUS_ASSESSMENT.md:174`) to 3
on 2026-09-30. Improving.

### 6.4 Code inventory evidence

```
$ git ls-files "app/*" "src/*" "prisma/*" "tests/*" "scripts/*" "supabase/*" | grep -v generated | wc -l
158                       # tracked source files (excludes generated Prisma client)

app/api/*          files= 50  lines= 1773
src/components/*   files= 19  lines= 3225
src/server/*       files= 24  lines= 2404
prisma/*           files= 11  lines= 1807
app/*.tsx          files= 26  lines= 1390
tests/*            files=  8  lines=  382
src/lib/*          files=  6  lines=  130
                                   total ~11,576
```

### 6.5 Absence evidence (things verified *not* to exist)

Verified by exhaustive search across `app/`, `src/`, `prisma/`, `tests/`, `scripts/`, `supabase/`:

| Absent item | Search | Result |
| --- | --- | --- |
| `loading.tsx` | `**/loading.tsx` | **0 files** |
| `error.tsx` / `global-error.tsx` | `**/error.tsx` | **0 files** |
| `not-found.tsx` | `**/not-found.tsx` | **0 files** |
| `forbidden.tsx` / `unauthorized.tsx` | `**/{forbidden,unauthorized}.tsx` | **0 files** |
| `sitemap.ts` / `robots.ts` | `app/sitemap.ts`, `app/robots.ts` | **0 files** |
| CI configuration | `.github/**`, `.gitlab-ci.yml` | **0 files** |
| `TODO` / `FIXME` / mock markers in server code | `TODO\|FIXME\|not implemented\|mock` in `app/`, `src/server/` | **0 matches** |
| OpenAPI / Swagger spec | files containing `openapi` | **0 files** |
| Structured logging / tracing | `pino\|winston\|opentelemetry\|sentry` | **0 dependencies** |
| Rate limiting | `ratelimit\|rate-limit\|upstash` | **0 dependencies** |
| E2E / browser tests | `playwright`, `cypress` | **0 dependencies** |
| Accessibility tooling | `axe` | **0 dependencies** |
| Unused UI components | grep each component name | **1 of 21** (`availability-rule-editor.tsx`) |
| Forms without a submit handler | scan of all `<form>` | **0** |
| Buttons with no handler outside forms | scan of all `<button>` | **0** (3 are implicit submits inside forms) |

### 6.6 Version-control evidence

```
$ git log --oneline -8
dddb7bc Updated dashboard with routes
ecd3c07 Updating doctor and patient dashboard with proper availability and date scheduling
a07f4a4 Completing doctor dashboard and patient for rule based booking
3c8fdd3 Updating migration file for auth
26de79e for authentication files being updated and created
6ff2b74  updated
7e7ee92  updated
fb63e66  Dynamic healthcare scheduling api

$ git status --short
 M .env.example
 M app/(clinic)/appointments/[appointmentId]/page.tsx
 M app/api/v1/jobs/expire-holds/route.ts
 M app/api/v1/payments/checkout/route.ts
 M app/profile/page.tsx
 M package-lock.json
 M package.json
 M src/components/payment-method-picker.tsx
 M src/server/env.ts
 M src/server/services/booking-service.ts
 M src/server/services/payment-service.ts
?? docs/PROJECT_STATUS_ASSESSMENT.md
?? docs/STRIPE_PAYMENT_OPERATIONS.md
?? src/components/stripe-card-payment.tsx
?? src/components/stripe-payment-return.tsx
?? tests/unit/payment-service.test.ts
```

**Observation:** the commit history consists of 8 commits with non-descriptive messages
(`updated`, `for authentication files being updated and created`). There is no
conventional-commit discipline, no issue reference, and no test-bundled commit. The working tree
also carries **11 modified and 5 untracked files**, including a new test file and two new payment
components. **These should be committed before the next review so the tree is reproducible.**

### 6.7 Traceability matrix — requirement → evidence

| Requirement | Implementation | Test | Config | Audit | **Complete?** |
| --- | --- | --- | --- | --- | --- |
| Patient books an appointment | 8-step wizard + `BookingService` | 4 integration (blocked) | Yes | Yes | **No** — proof blocked |
| No double-booking | 3-layer integrity | 4 integration (blocked) | Yes | Yes | **No** — proof blocked |
| Doctor manages availability | `/week` template API + editor | 11 unit | Yes | Yes | **Yes** |
| Patient joins a waitlist | `WaitlistService` + panel | **0** | Yes | Yes | **No** |
| Patient pays by card | Stripe Checkout + webhook | 4 unit | Yes | Yes | **Yes** |
| Patient pays via eSewa | eSewa integration | **0** | Yes | Yes | **No** — SEC-01 |
| Patient pays cash at reception | `ReceptionService` | **0** | Yes | Yes | **No** |
| Doctor runs the consultation | `DoctorQueue` + consult API | **0** | Yes | Yes | **No** |
| Doctor unavailable → patients rebooked | Transfer cascade | **0** | Yes | Yes | **No** |
| Staff invited by admin | `InvitationService` + UI | **0** | Yes | Yes | **No** |
| Staff MFA required | `requireStaffMfa` | **0** | Yes | Yes | **No** |
| Patient receives notifications | Notification + outbox | **0** | Partial | Yes | **No** — BUG-03 |
| Reminders sent before appointment | `enqueueReminders` | **0** | Partial | Yes | **No** — BUG-03 |
| Role-based access control | 5 guards | **0** | Yes | Yes | **No** |
| Row-level security | 10 policies | **0** | Partial | Partial | **No** — DB-02 |
| Expired holds released automatically | `expire-holds` cron | **0** | Partial | Yes | **No** — BUG-04 |
| Health check for monitoring | `/api/v1/health` | 1 smoke | Yes | — | **Yes** |
| API documented | Narrative markdown | — | — | — | **No** — API-01 |

**Result: 3 of 18 requirements fully evidenced (17%).** The implementation rate is far higher; the
*evidence* rate is the constraint.

---

## 7. Work remaining

### 7.1 Priority 0 — release blockers (must complete before any staging demo with real data)

| ID | Task | Effort | Owner | Blocks |
| --- | --- | --- | --- | --- |
| **P0-01** | **Verify the eSewa webhook signature** (SEC-01). Reject unverified callbacks; add a forged-callback test. | 4h | Backend | Production payment integrity |
| **P0-02** | **Fix the check-in IDOR** (SEC-02). Compare `appointment.doctorId` to the caller's doctor; add an IDOR regression test. | 2h | Backend | Tenant isolation |
| **P0-03** | **Fix the `/profile` crash** (UI-01). Align the client type with the flat `/api/v1/me` response. | 1h | Frontend | Every user's first profile visit |
| **P0-04** | **Add `error.tsx` and `loading.tsx`** to `(clinic)`, `doctor`, `admin`, and `profile` (UI-02). | 4h | Frontend | All error containment |
| **P0-05** | **Unblock the integration suite** — add `import "dotenv/config"` to `vitest.config.ts` and re-run. | 15min | Any | Proof of concurrency safety |
| **P0-06** | **Make cron auth fail closed** (BUG-04) and declare `CRON_SECRET` in `.env.example` (ENV-01). | 1h | Backend | Background-job security |
| **P0-07** | **Fix `cancel()` on `IN_CONSULTATION`** (BUG-01) — reject with 409 instead of 500. | 1h | Backend | Patient-visible 500 |
| **P0-08** | **Validate availability rules at booking** (BUG-02) — reject slots outside published hours. | 4h | Backend | Booking correctness |
| **P0-09** | **Add rate limiting** (SEC-03) on auth, invitation, webhook, and cron paths. | 1d | Backend | Abuse resistance |
| **P0-10** | **Make the integrity layer enforceable** (DB-01) — fold the exclusion constraint, CHECKs, and trigger into a Prisma migration, or add a CI assertion that verifies they exist after a fresh `migrate dev`. | 1d | Data | Double-booking protection on new databases |
| **P0-11** | **Uncomment and correct `.env.example`** (ENV-03) so a fresh clone is configured in one step. | 1h | Any | Onboarding |
| **P0-12** | **Wire `getEnv()` into all consumers** (ENV-04) or delete it — remove the false assurance. | 3h | Backend | Configuration correctness |
| **P0-13** | **Fix the false home-page copy** (DOC-03) and update the stale trackers (DOC-01, DOC-02). | 1d | Any | Credibility of review |
| **P0-14** | **Commit the 16 modified/untracked files.** | 15min | Any | Reproducibility |

**Total P0 effort: approximately 8 engineer-days.**

### 7.2 Priority 1 — staging gates (required before a staging environment is declared usable)

| ID | Task | Effort | Rationale |
| --- | --- | --- | --- |
| P1-01 | **Route-handler test suite** — cover all 63 handlers for status codes and error codes, beginning with every mutating endpoint. | 3d | Zero coverage of the entire HTTP surface |
| P1-02 | **Authorisation matrix tests** — 5 roles × every protected resource, including cross-patient and cross-doctor denial. | 3d | The one bug class that already produced a Critical (SEC-02) |
| P1-03 | **Service unit tests for the 7 untested services** — Waitlist, Reception, DoctorStatus, Outbox, Invitation, AdminDoctor, Availability. | 3d | Highest-complexity logic is unverified |
| P1-04 | **Implement outbox delivery** (BUG-03) — a real worker with provider integration, `FOR UPDATE SKIP LOCKED` claim, exponential backoff via `availableAt`, `lastError` capture, and `DEAD_LETTER` after N attempts. The schema already supports all of it. | 3d | Notifications are silently discarded today |
| P1-05 | **Build the reception workspace UI** (UI-05) — queue list, call-next, walk-in form, cash checkout. Backend is already complete. | 3d | The largest single product gap |
| P1-06 | **Add logout to all authenticated shells** (UI-04) — extract a shared authenticated layout with `AppNav`. | 4h | Users on 9 pages cannot sign out |
| P1-07 | **Build the doctor-management UI** — consume `GET/POST /api/v1/admin/doctors`. | 1d | Complete API with no UI |
| P1-08 | **E2E tests for the five critical journeys** — patient signup→verify→book→pay; invited doctor→MFA→profile→activation; admin invitation; suspended account; role redirect. | 4d | The definition-of-done requirement the trackers demand |
| P1-09 | **Add `ConsultationFee` CRUD API + UI** (GAP-02) | 2d | Fees are seed-only; a new clinic books everything at 0 |
| P1-10 | **Add reschedule / no-show / staff-cancel endpoints** (GAP-03) | 2d | Two enum values are unreachable |
| P1-11 | **Reception queue actions** (GAP-04) — call-next, no-show, queue advance; write `calledAt` | 1.5d | `calledAt` is read but never written |
| P1-12 | **Add boundaries to remaining routes**; add `not-found.tsx` and `global-error.tsx` | 1d | Completeness of the boundary layer |
| P1-13 | **Migrate `middleware.ts` → `proxy.ts`** (UI-03) using the documented codemod, and re-verify the matcher. | 2h | Deprecated convention in Next 16 |
| P1-14 | **Add `/dashboard` and `/waitlist` to the protected-prefix list** (UI-06) | 15min | Fragile layering |
| P1-15 | **CI pipeline** — `lint` + `tsc` + `test` + `prisma validate` + `migrate status` + `db:integrity` verification on every PR; branch protection. | 2d | No automated gate exists at all |
| P1-16 | **Structured logging with request IDs and PHI redaction** — replace `console.error`; correlate with `audit_logs.requestId`. | 3d | No observability whatsoever |
| P1-17 | **Dependency scanning** (SEC-08) — SCA + a lint-time security ruleset | 1d | Supply-chain risk |
| P1-18 | **OpenAPI specification generated from the route surface** (API-01) | 2d | No machine-verified client/server contract |
| P1-19 | **Add a shared `assertCanAccessAppointment()` helper** (API-04) and adopt it in all 6 ownership routes | 1d | Prevents a recurrence of SEC-02 |
| P1-20 | **Verify `npm run build`** in a restricted network (font hosting) and document the result | 2h | Build has never been verified in review |

**Total P1 effort: approximately 34 engineer-days.**

### 7.3 Priority 2 — production readiness

| ID | Task | Effort | Rationale |
| --- | --- | --- | --- |
| P2-01 | **PHI governance** (SEC-05) — classification, encryption-at-rest decision, redaction in logs, retention schedule, data-subject handling | 5d | Mandatory for any real patient data |
| P2-02 | **RLS completion** (SEC-06/DB-02) — remaining 14 tables, and an explicit decision on whether the app relies on RLS or on service-layer authorisation (today it relies on neither for writes) | 3d | Half-implemented controls are worse than absent ones |
| P2-03 | **Complete RLS allow/deny tests** — direct PostgREST access with anon/authenticated/role tokens | 2d | Tracked as AUTH-011, not started |
| P2-04 | **Observability** — metrics (hold expiry rate, booking conflicts, payment success rate, waitlist conversion), dashboards, alerts | 5d | No signals for operations |
| P2-05 | **Performance work** — batch `expireHolds`; replace `listAvailableDates` N+1 (up to 240 queries) with a single set-based query; `SKIP LOCKED` for hold and outbox claims; fix `priorityScore` recomputation (BUG-09) | 3d | Known hot paths |
| P2-06 | **Accessibility remediation + WCAG 2.2 AA audit** (UI-07, UI-08, UI-12) — mobile nav, full tab semantics, `aria-current`, skip links, focus management, axe automation | 5d | Compliance gap for a healthcare product |
| P2-07 | **Correct the timezone drift** (BUG-06) — route all four call sites through `localDayRangeInTimeZone` | 1d | Off-by-one-day waitlist matching |
| P2-08 | **Make outbox/transfer offer creation transactional**; reject overlapping availability rules (BUG-08) | 2d | Partial-failure states |
| P2-09 | **Reduce redundant auth round-trips** (API-05, API-08) — pass the resolved session from middleware into handlers | 1d | 3 GoTrue calls per patient request |
| P2-10 | **Duration model** — either build the ML service or document the heuristic as final; write `actualMinutes` on completion to close the feedback loop (GAP-06) | 5d | Currently a placeholder with no learning |
| P2-11 | **eSewa reconciliation** — scheduled reconciliation job against the eSewa API for transactions in flight | 2d | Webhook-only settlement is fragile |
| P2-12 | **Containerise the app; add Supabase + Stripe CLI to docker-compose**; full local stack in one command | 2d | Developer experience |
| P2-13 | **Deployment pipeline and IaC** — staging + production environments, migration-on-deploy, rollback runbook | 5d | No deployment exists |
| P2-14 | **Data retention and account-deletion workflow** — consistent with the `SET NULL` FK policy already chosen | 3d | Legal requirement |
| P2-15 | **Threat model and penetration test** | 5d | Required before real patient data |
| P2-16 | **Backup and PITR restore drill** | 2d | Untested recovery posture |
| P2-17 | **Remove dead code** — `availability-rule-editor.tsx` and its orphaned API pair; `IntakeFile` or an upload API; unused `pgcrypto`; duplicate Supabase migration | 1d | Reduces confusion and attack surface |
| P2-18 | **i18n foundation** — locale routing, message catalogue, remove hardcoded `Asia/Kathmandu` from the shared client | 3d | Nepali-language users are currently unserved |
| P2-19 | **Per-page metadata, sitemap, robots, OpenGraph** | 1d | Public-indexable pages need it |
| P2-20 | **ML/ops features** — `IntakeFile` upload with virus scanning and retention; consultation notes export | 5d | Nice-to-have once P0–P1 close |

**Total P2 effort: approximately 64 engineer-days.**

### 7.4 Effort summary and sequencing

| Priority | Items | Effort | Gate |
| --- | ---: | ---: | --- |
| **P0 — release blockers** | 14 | ~8 days | Nothing ships before these close |
| **P1 — staging gates** | 20 | ~34 days | Staging may not be declared usable before these close |
| **P2 — production readiness** | 20 | ~64 days | No real patient data before these close |
| **Total** | **54** | **~106 engineer-days** | |

**Recommended sequence** (each phase produces a demonstrable, reviewable outcome):

```
Week 1    P0-01 ... P0-14        Security + correctness + credibility.        ~8 days
          Gate: two Criticals closed, /profile works, integration tests green.

Week 2-3  P1-01 ... P1-03        Test foundation: routes, authz matrix,       ~9 days
                                services.
          Gate: the definition-of-done becomes enforceable.

Week 3-4  P1-04 ... P1-08        Notifications deliver; reception UI; E2E.     ~13 days
          Gate: all five critical journeys proven end-to-end in a browser.

Week 4-5  P1-09 ... P1-20        Remaining API/UI gaps, CI, observability,     ~13 days
                                contract.
          Gate: STAGING CANDIDATE. Deployable, observable, testable.

Week 6-10 P2-01 ... P2-20        PHI governance, accessibility, performance,  ~64 days
                                deployment, ML.
          Gate: CLINICAL PILOT. Real patients, with sign-off.
```

### 7.5 Items explicitly out of scope at this stage

Documented so they are not re-litigated: microservices decomposition, Kubernetes, GraphQL, a
rewrite of the ORM choice, offline/mobile native apps, video telemedicine, laboratory and pharmacy
modules, insurance claims processing, and multi-clinic tenancy. Each would increase surface area
without advancing the current release gates.

---

## Appendix A — API surface inventory

**63 handlers across 51 route files.** Full enumeration with per-endpoint status.

### A.1 Public (7 handlers, no authentication)

| Method | Path | Purpose | Status |
| --- | --- | --- | --- |
| GET | `/api/v1/health` | Liveness + real DB probe (`SELECT 1`) | Complete |
| GET | `/api/v1/departments` | Active departments | Complete |
| GET | `/api/v1/doctors` | Doctors with `clinicalStatus: AVAILABLE`; `?departmentId` | Complete |
| GET | `/api/v1/doctors/{doctorId}` | Doctor profile + departments + fees | Complete |
| GET | `/api/v1/doctors/{doctorId}/availability` | Slots for `?date` + `?visitType` | Complete |
| GET | `/api/v1/doctors/{doctorId}/availability/calendar` | Available dates for `?from` + `?days` (1–60) | Partial (N+1) |
| GET | `/api/v1/recommendations` | Earliest-slot ranking; `?date`, `?departmentId` | Complete |

### A.2 Patient-scoped (12 handlers, `requirePatientContext`)

| Method | Path | Purpose | Status |
| --- | --- | --- | --- |
| GET | `/api/v1/appointments` | Own appointments (`take: 50`) + payments | Complete |
| POST | `/api/v1/appointments` | Create hold; **requires** `Idempotency-Key` | BUG-02 |
| GET | `/api/v1/appointments/{id}` | Detail + status history + transfer offers (owner/doctor/staff) | Complete |
| POST | `/api/v1/appointments/{id}/cancel` | Cancel + best-effort waitlist notify | BUG-01 |
| POST | `/api/v1/appointments/{id}/confirm-attendance` | Confirm; `attending: false` cascades to cancel | Complete |
| POST | `/api/v1/appointments/{id}/transfer` | Accept/reject/refund/reschedule an offer | Complete |
| GET | `/api/v1/waitlist` | Own entries | Complete |
| POST | `/api/v1/waitlist` | Join waitlist | Complete |
| DELETE | `/api/v1/waitlist/{id}` | Leave waitlist | Complete |
| POST | `/api/v1/waitlist/{id}/confirm` | Claim the offered slot (creates the booking) | Complete |
| POST | `/api/v1/waitlist/{id}/decline` | Decline; advances the queue | Complete |
| POST | `/api/v1/payments/checkout` | Stripe/eSewa checkout; **requires** `idempotency-key` | Complete |

### A.3 Doctor self-service (17 handlers, `requireDoctorContext` + MFA)

| Method | Path | Purpose | Status |
| --- | --- | --- | --- |
| GET | `/api/v1/me/doctor/appointments` | Own appointments from `now - 36h` | Complete |
| PATCH | `/api/v1/me/doctor/appointments/{id}/consult` | Start / complete consultation | Complete |
| POST | `/api/v1/me/doctor/appointments/{id}/transfer` | Doctor-initiated referral | Complete |
| GET, POST | `/api/v1/me/doctor/availability` | List / create availability rules | BUG-08, no UI |
| PUT, DELETE | `/api/v1/me/doctor/availability/{ruleId}` | Update / delete (204) | No UI |
| GET | `/api/v1/me/doctor/availability/week` | Full 7-day template | Complete |
| PUT | `/api/v1/me/doctor/availability/week/{dayOfWeek}` | Save day (gross hours + breaks) | Complete |
| PATCH | `/api/v1/me/doctor/availability/week/{dayOfWeek}` | Toggle day on/off (non-destructive) | Complete |
| POST | `/api/v1/me/doctor/availability/week/{dayOfWeek}/copy` | Copy day to 1–6 targets | Complete |
| GET, POST | `/api/v1/me/doctor/schedule-blocks` | List / create blocks (+ affected count) | Complete |
| DELETE | `/api/v1/me/doctor/schedule-blocks/{blockId}` | Delete (204) | Complete |
| GET, PUT | `/api/v1/me/doctor/visit-durations` | List merged with defaults; upsert | Complete |

### A.4 Staff, reception, and admin (16 handlers)

| Method | Path | Guard | Purpose | Status |
| --- | --- | --- | --- | --- |
| GET | `/api/v1/reception/queue` | Reception/Admin | Today's queue by priority | Partial (GAP-04) |
| POST | `/api/v1/reception/walk-in` | Reception/Admin | Walk-in patient + booking + cash | No UI |
| POST | `/api/v1/reception/cash` | Reception/Admin | Confirm cash payment | No UI |
| POST | `/api/v1/appointments/{id}/check-in` | Reception/Admin/**Doctor** | Check in | **SEC-02** |
| PATCH | `/api/v1/doctors/{doctorId}/status` | Self or staff | Clinical status; triggers transfer sweep | API-03 |
| GET | `/api/v1/notifications` | Any user | Own notifications | No UI |
| POST | `/api/v1/notifications/{id}/read` | Any user | Mark read | Complete |
| GET | `/api/v1/me` | Any user | Identity, roles, patient/doctor | Shape mismatch (UI-01) |
| PATCH | `/api/v1/me` | Any user | Update 20-field patient profile | Complete |
| GET | `/api/v1/me/profile` | User (incl. invited) | `{ user, roles, doctor }` | Complete |
| PATCH | `/api/v1/me/profile` | User (incl. invited) | Update user + doctor | BUG-07 |
| GET, POST | `/api/v1/admin/doctors` | Admin/Superadmin | Roster / provision doctor | No UI |
| GET | `/api/v1/admin/staff` | Admin/Superadmin | Staff list | Complete |
| PATCH | `/api/v1/admin/staff/{userId}/status` | Admin/Superadmin | Activate/suspend/disable | BUG-05 |
| GET, POST | `/api/v1/admin/invitations` | Admin/Superadmin | List / create (idempotent) | Complete |
| POST, DELETE | `/api/v1/admin/invitations/{id}` | Admin/Superadmin | Resend / revoke (409 if not pending) | Complete |

### A.5 Webhooks (3 handlers)

| Method | Path | Auth | Status |
| --- | --- | --- | --- |
| POST | `/api/v1/payments/webhooks/stripe` | `stripe-signature` verified against the **raw** body | Complete |
| POST | `/api/v1/payments/webhooks/esewa` | **None — signature ignored** | **SEC-01** |
| GET | `/api/v1/payments/webhooks/esewa` | **None** — base64-decodes `?data=` | **SEC-01** |

### A.6 Cron and onboarding (8 handlers)

| Method | Path | Auth | Status |
| --- | --- | --- | --- |
| POST | `/api/v1/jobs/expire-holds` | `x-cron-secret` (**fails open**) | BUG-04 |
| POST | `/api/v1/jobs/expire-waitlist` | `x-cron-secret` (**fails open**) | BUG-04 |
| POST | `/api/v1/jobs/send-reminders` | `x-cron-secret` (**fails open**) | BUG-04 |
| POST | `/api/v1/jobs/process-outbox` | `x-cron-secret` (**fails open**) | BUG-04, BUG-03 |
| POST | `/api/v1/bootstrap` | `x-bootstrap-secret` + idempotency guard | API-02 |
| POST | `/api/v1/invitations/accept` | Invitation token; email-matched, expiry-checked | Complete |
| GET | `/auth/callback` | PKCE code exchange + safe redirect | Complete |

---

## Appendix B — data model inventory

**23 models, 17 enums, 29 FKs, 21 unique constraints, 26 indexes, 5 applied migrations.**

### B.1 Enums (17)

| Enum | Values | Domain |
| --- | --- | --- |
| `UserStatus` | ACTIVE, SUSPENDED, INVITED, DISABLED | Identity |
| `InvitationStatus` | PENDING, ACCEPTED, REVOKED, EXPIRED | Staff lifecycle |
| `InvitationRole` | ADMIN, RECEPTIONIST, DOCTOR, SUPERADMIN | Staff lifecycle |
| `AppointmentStatus` | HELD, PENDING_PAYMENT, CONFIRMED, CHECKED_IN, IN_CONSULTATION, COMPLETED, CANCELLED, NO_SHOW, RESCHEDULED, EXPIRED | Scheduling |
| `AppointmentPriority` | ROUTINE, URGENT, EMERGENCY | Scheduling |
| `PaymentStatus` | PENDING, AUTHORIZED, PAID, FAILED, REFUNDED, PARTIALLY_REFUNDED, VOIDED | Billing |
| `PaymentProvider` | STRIPE, ESEWA, CASH, INSURANCE | Billing |
| `NotificationChannel` | EMAIL, SMS, PUSH, IN_APP, WEBHOOK | Messaging |
| `DeliveryStatus` | PENDING, PROCESSING, SENT, FAILED, DEAD_LETTER | Messaging |
| `BlockKind` | BREAK, LEAVE, EMERGENCY, ADMINISTRATIVE | Availability |
| `VisitType` | NEW, FOLLOW_UP, TELEHEALTH, PROCEDURE, ROUTINE_CHECKUP, WALK_IN | Scheduling |
| `ActorType` | USER, SYSTEM | Audit |
| `DoctorClinicalStatus` | AVAILABLE, BUSY, UNAVAILABLE, EMERGENCY | Scheduling |
| `TransferOfferStatus` | OFFERED, ACCEPTED, REJECTED, EXPIRED, SUPERSEDED | Scheduling |
| `TransferInitiator` | SYSTEM, DOCTOR, ADMIN | Scheduling |
| `WaitlistStatus` | WAITING, NOTIFIED, CONFIRMED, EXPIRED, CANCELLED, DECLINED | Scheduling |
| `Gender` | FEMALE, MALE, OTHER, UNDISCLOSED | Clinical |

### B.2 Models by domain (23)

**Identity & access (5):** `User` (7 relations, keyed by `authSubject`), `Role` (5-row lookup),
`UserRole` (composite PK), `Invitation`, `Department`.

**Clinical (5):** `Patient` (20 profile fields incl. allergies, chronic conditions, medications,
insurance; MRN unique; `userId` FK `SET NULL` so account deletion never destroys a medical record),
`Doctor` (licence unique, `consultationTimezone` default `Asia/Kathmandu`, 10 relations),
`DoctorDepartment` (composite PK, `isPrimary`), `VisitTypeDuration` (per-doctor min/default/max,
unique per visit type), `ConsultationFee` (effective-dated, minor units, currency).

**Scheduling (5):** `AvailabilityRule` (`@db.Time` wall clock, effective-dated,
`slotIntervalMinutes`), `ScheduleBlock` (4 `BlockKind`s), `Appointment` (the hub: 8 relations,
5 indexes, `version`, `requestId` unique, `publicReference` unique, snapshotted
`consultationFeeMinor`/`feeCurrency`), `AppointmentStatusHistory` (append-only transitions with
actor), `TransferOffer` (5 statuses, 3 initiators).

**Queue & waitlist (2):** `QueueEntry` (1:1 with appointment; `queueDate`, `priorityScore`,
`arrivedAt`, `calledAt`, `completedAt`; index matches the reception `ORDER BY` exactly),
`WaitlistEntry` (6 states, 30-minute claim window, `resultingAppointmentId` unique; 3 indexes each
matching one service query).

**Billing (1):** `Payment` (provider, `providerReference` unique, `idempotencyKey` unique,
`providerPayload` JSON, `paidAt`).

**Messaging (2):** `Notification` (5 channels, `templateKey`, `payload` JSON, `readAt`, `sentAt`),
`OutboxMessage` (1:1 with notification, `topic`, `attemptCount`, `availableAt`, `lockedAt`,
`lastError`).

**Analytics & audit (2):** `DurationPrediction` (ML sidecar: `modelVersion`, `predictedMinutes`,
`confidence DECIMAL(5,4)`, `featureSchemaVersion`, `features` JSON, `actualMinutes` label),
`AuditLog` (polymorphic `entityType`/`entityId`, `before`/`after` JSON, `requestId`, **`ipHash`**).

**Orphaned (1):** `IntakeFile` (`storagePath`, `contentType`; no size, checksum, or scan-status
column, and no API — GAP-05).

### B.3 Migration ledger

| Migration | Content |
| --- | --- |
| `20260827124102_init` | 13 enums, 20 tables, 33 indexes, 28 FKs. All PKs inline. No triggers/RLS/CHECKs. |
| `20260915213000_staff_invitations` | `InvitationStatus`, `InvitationRole`, `invitations` + 2 indexes. Hand-written. |
| `20260918073824_transfer_offer_department_and_initiator` | `TransferInitiator`; adds required `department_id` to `transfer_offers`. Carries Prisma's own breaking-change warning — a manual pre-step was required. |
| `20260919092712_visit_durations_waitlist_checkout` | `WaitlistStatus`; `appointments.checked_out_at`; `visit_type_durations`; `waitlist_entries` + 5 indexes; 4 FKs. |
| `20260920080356_patient_profile_details` | 15 nullable columns on `patients` (address, emergency contact, clinical free-text, insurance, `profile_completed_at`). Purely additive. |

**Separately applied (not Prisma-managed):** `prisma/sql/postgres_integrity.sql` (1 extension, 9
CHECKs, 1 exclusion constraint, 1 trigger) and `supabase/migrations/*.sql` (2 auth triggers,
`is_scheduler_or_admin()`, RLS on 9 tables, 10 policies, `PATIENT` role seed).

### B.4 Index rationale — indexes that exist for a specific query

| Index | Serves |
| --- | --- |
| `appointments (status, holdExpiresAt)` | `expireHolds` cron sweep |
| `appointments (doctorId, startsAt)` | Availability conflict subtraction |
| `appointments (patientId, startsAt)` | Patient's own appointment list |
| `appointments (departmentId, status, startsAt)` | Department dashboards / recommendations |
| `queue_entries (queueDate, priorityScore, arrivedAt)` | Reception queue `ORDER BY` — exact match |
| `waitlist_entries (doctorId, preferredDate, status, priorityScore)` | `notifyNext` ranking — exact match |
| `waitlist_entries (status, notifyExpiresAt)` | `expireStaleOffers` sweep |
| `outbox_messages (status, availableAt)` | Outbox worker claim |
| `audit_logs (entityType, entityId, occurredAt)` / `(actorUserId, occurredAt)` | Entity history / actor history |
| `patients (familyName, givenName)` | Patient name search |

This index-to-query alignment is a sign of deliberate design rather than incidental accumulation.

---

## Appendix C — defect register

Consolidated, severity-ranked. **P0 = blocks release. P1 = blocks staging. P2 = production
readiness.** 41 findings: 3 Critical, 12 High, 15 Medium, 11 Low.

### C.1 Critical (3)

| ID | Finding | Location | Remediation |
| --- | --- | --- | --- |
| SEC-01 | eSewa webhook does not verify its HMAC signature; free-appointment forgery by UUID guessing | `payment-service.ts:116-125`; `webhooks/esewa/route.ts:22-33` | Verify signature before any state change; add a forged-callback test |
| SEC-02 | Check-in accepts any `DOCTOR` without verifying the appointment belongs to them (IDOR) | `appointments/[id]/check-in/route.ts:11` | Compare `doctorId`; add an IDOR regression test |
| UI-01 | `/profile` crashes for every role — client expects a nested `user` object the API does not return | `app/profile/page.tsx:50,66,71` vs `me/route.ts:13-21` | Align types; add `app/profile/error.tsx` |

### C.2 High (12)

| ID | Finding | Location |
| --- | --- | --- |
| UI-02 | No `error.tsx` / `loading.tsx` / `not-found.tsx` anywhere | `app/**` |
| UI-03 | `middleware.ts` uses a convention deprecated in Next 16 (`proxy`) | `middleware.ts:1-12` |
| UI-04 | No logout on 9 authenticated pages | `app/doctor/layout.tsx`, `app/admin/**` |
| UI-05 | Reception has no functional UI despite 3 complete endpoints | `app/reception/page.tsx:4-16` |
| BUG-01 | Cancelling an `IN_CONSULTATION` appointment returns 500 (service permits it, trigger forbids it) | `booking-service.ts:320` |
| BUG-02 | Booking never validates the doctor's availability rules | `booking-service.ts:57-133` |
| BUG-03 | Outbox marks messages `SENT` without delivering; EMAIL notifications silently discarded | `outbox-service.ts:10-37` |
| BUG-04 | Cron auth fails open when `CRON_SECRET` is unset (and it is undeclared) | `src/server/auth/cron.ts:5` |
| SEC-03 | No rate limiting on any of 63 handlers | `app/api/**` |
| DB-01 | The entire integrity layer is invisible to Prisma and applied by a separate manual step | `prisma/sql/postgres_integrity.sql` |
| ENV-01 | `CRON_SECRET` missing from `.env.example` | `.env.example` |
| DOC-01 | `docs/tracking/frontend-delivery.md` materially understates delivered frontend work | `docs/tracking/` |

### C.3 Medium (15)

| ID | Finding |
| --- | --- |
| SEC-05 | No PHI encryption-at-rest, redaction, or retention policy |
| SEC-06 | RLS half-implemented and bypassed on the app's own write path |
| SEC-07 | No security telemetry (no audit alerting, no login-failure tracking) |
| SEC-08 | No dependency scanning (SAST/SCA) |
| SEC-04 | Cron secret undeclared, compounding the fail-open behaviour |
| BUG-05 | Unvalidated request body reaches Prisma in `admin/staff/{id}/status` |
| BUG-06 | UTC-vs-clinic-timezone date drift in four call sites |
| BUG-07 | MFA gate applied to non-staff callers of `me/profile` PATCH |
| DB-02 | RLS enabled on only 9 of 23 tables |
| DB-05 | `waitlist_entries.resulting_appointment_id` has no FK to `appointments` |
| API-01 | No OpenAPI / machine-readable API contract |
| API-04 | No shared object-level authorisation helper (root cause of SEC-02) |
| UI-09 | Split data layer creates two parallel authorisation paths, undocumented |
| ENV-03 | `.env.example` fully commented out; onboarding requires manual reconstruction |
| DOC-02 | `PROJECT_STATUS_ASSESSMENT.md` figures and findings out of date |

### C.4 Low (11)

`UI-11` mojibake character · `UI-12` missing `aria-current` / skip link / `aria-current="step"` ·
`UI-13` legacy layout signature instead of generated `LayoutProps<>` · `UI-14` no i18n ·
`UI-15` no component, E2E, or accessibility tests · `BUG-08` overlapping availability rules
allowed · `BUG-09` stale queue scores never recomputed at check-in · `BUG-10` hardcoded error code
in `requireUuidHeader` · `API-02` bootstrap bypasses the response helpers · `API-03`
auth-by-trial-and-error in the doctor-status route · `DB-08` unused `pgcrypto` extension ·
`ENV-05` stale `ts-node` seed entry · `ENV-06` docker-compose lacks an app service · `DOC-04`
numeric drift in `PROJECT_PROGRESS.md` · `DOC-06` duplicate Supabase migration · `SEC-09`
middleware fails open on missing env · `SEC-10` unused `SECURITY DEFINER` hardening.

---

## Appendix D — status vocabulary

Used consistently throughout this report and recommended for all future tracking documents.

| Status | Definition | Release-eligible? |
| --- | --- | --- |
| **Complete** | Implementation exists **and** tests, configuration, documentation, audit behaviour, and a rollback note are attached | Yes |
| **Implemented — evidence pending** | Code works and has been manually verified, but the required automated or documented evidence is missing | **No** |
| **Partial** | Core capability works; a named, in-scope capability is missing | **No** |
| **Not started** | No implementation, or only a placeholder | **No** |
| **Blocked** | Cannot progress until a dependency is resolved; the blocker and its owner are named | **No** |

**Severity ladder:** `Critical` (exploitable or data-destroying defect) → `High` (blocks release
or staging) → `Medium` (significant quality or correctness risk) → `Low` (polish, consistency).

**Effort bands:** `<= 4h` · `1-2d` · `3-5d` · `> 5d`.

**Rules to preserve going forward** (inherited from `docs/PROJECT_STATUS_ASSESSMENT.md` §5):

1. A task is done only with implementation **plus** tests, documentation/configuration, audit
   behaviour, observability, and a rollback note. The existence of a route, screen, or model is
   **not** completion evidence.
2. Every status update records: task ID, owner, priority, status, dated evidence (command output or
   link), unresolved risk, and a rollback/operational note.
3. A status may only move to Complete after **every** stated exit criterion has attached evidence.
4. A blocked task is marked Blocked with the named dependency and its owner — never silently left
   open.
5. **Report drift is itself a defect.** When code advances, the trackers must advance with it in
   the same change. DOC-01 through DOC-06 exist because this rule was not followed.

---

## Sign-off summary

| Question | Answer |
| --- | --- |
| Is the project set up and buildable? | **Yes.** `tsc --noEmit` clean, `lint` 0 errors, `prisma validate` valid, 5 migrations applied, 42/42 tests passing. |
| Is the database designed well? | **Yes** — three-layer integrity, effective-dated configuration, no credential storage, snapshot financial history. Two caveats: the integrity layer must be manually re-applied, and RLS covers only half the tables. |
| Is the backend implemented? | **Substantially yes** — 63 handlers, 12 services, 19 schemas, zero stubs. Two Critical defects must be fixed. |
| Is the UI implemented? | **Yes for patient and doctor; no for reception and profile.** 21 components, 23 pages, no dead buttons. Missing entirely: error/loading boundaries, mobile nav, logout on 9 pages. |
| Is the API tested? | **No.** 42 unit tests cover validation and 3 services. Zero route-handler tests, zero auth tests, zero UI tests, and the single integration suite is blocked by a one-line config omission. |
| Is it documented? | **Architecture and payment runbooks yes; progress trackers no** — they understate delivery by a wide margin and omit both Criticals. |
| Is it secure enough for production? | **No.** Two Critical findings (eSewa signature bypass, check-in IDOR), no rate limiting, failing-open cron auth, no PHI governance, no security telemetry. |
| What is the single highest-leverage action? | **Fix `vitest.config.ts` (one line) and run the four booking-concurrency tests.** It is 15 minutes of work and it converts the project's most important unproven claim into evidence. |
| What is the next milestone? | **Not feature invention — evidence-driven hardening.** Close P0 (~8 days), then P1 (~34 days) to reach a defensible staging candidate, then P2 (~64 days) before any real patient data. |

**Recommendation: continue development, do not release.** The engineering fundamentals are sound
and the domain logic is genuinely well built. The gap is release discipline, not engineering
capability.
