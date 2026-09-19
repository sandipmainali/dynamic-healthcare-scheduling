# Predictive and Dynamic Healthcare Appointment Scheduling

Production-oriented **Next.js API** for dynamic booking, hold/lock concurrency, payments, notifications, and doctor fallback. The UI can be added later on the same App Router + Tailwind stack.

## What this backend already does

- **RBAC**: SUPERADMIN, ADMIN, DOCTOR, RECEPTIONIST, PATIENT
- **Slot hold + exclusion constraint**: `HELD` for 10 minutes, then payment, then `CONFIRMED`
- **Doctor row lock** (`SELECT … FOR UPDATE`) plus PostgreSQL `EXCLUDE USING gist` to stop double booking
- **Duration heuristic** (stand-in for the Python ML service) using visit type, age, and priority
- **Recommendations** across a department (engine suggests, patient chooses)
- **Emergency / unavailable**: transfer offers with accept / reject / refund / reschedule
- **No-show mitigation**: 1-hour confirm-attendance endpoint (wire email/SMS later via outbox)
- **Stripe Checkout + webhook** to confirm paid appointments
- **Audit log + appointment status history** with a DB trigger for legal transitions

## Project structure

```
app/
  api/v1/
    health/
    departments/
    doctors/                  GET list / GET :id
    doctors/[doctorId]/availability/
    doctors/[doctorId]/status/
    recommendations/
    appointments/             GET mine, POST hold
    appointments/[appointmentId]/
      cancel, check-in, confirm-attendance, transfer
    payments/checkout/
    payments/webhooks/stripe/
    notifications/ + read
    admin/doctors/            SUPERADMIN provisions clinicians
    me/doctor/appointments/
    me/doctor/availability/
    jobs/expire-holds/        cron to free expired holds
  layout.tsx, page.tsx
prisma/
  schema.prisma
  seed.ts
  sql/postgres_integrity.sql
  apply-integrity.ts
src/server/
  db.ts, env.ts, errors.ts, http.ts
  auth/require-user.ts
  validation/appointment.ts
  services/                   booking, availability, payments, status, recs
supabase/migrations/          auth trigger + RLS (apply with Supabase CLI)
tests/unit + tests/integration
```

## Booking state machine

`AVAILABLE slot → HELD → PENDING_PAYMENT → CONFIRMED → CHECKED_IN → IN_CONSULTATION → COMPLETED`

Also: `HELD|PENDING_PAYMENT → EXPIRED|CANCELLED`, `CONFIRMED → CANCELLED|RESCHEDULED|NO_SHOW`.

## How to run and test

1. Copy env and start Postgres:

```bash
copy .env.example .env
docker compose up -d
```

2. Generate client, migrate, integrity SQL, seed:

```bash
npm run db:generate
npx prisma migrate dev --name init
npm run db:integrity
npm run db:seed
```

3. Unit tests (no database):

```bash
npx vitest run tests/unit
```

4. Integration tests (needs migrated + seeded DB):

```bash
npx vitest run tests/integration
```

5. API smoke:

```bash
npm run dev
# GET http://localhost:3000/api/v1/health
# GET /api/v1/departments
# GET /api/v1/doctors?departmentId=<id>
# GET /api/v1/doctors/<doctorId>/availability?date=2030-01-14&visitType=NEW
# GET /api/v1/recommendations?date=2030-01-14&departmentId=<id>
```

Authenticated routes require a **Supabase session cookie**. Until Auth is wired, run booking tests against the database through `BookingService` (integration tests) rather than HTTP.

Cron: `POST /api/v1/jobs/expire-holds` with header `x-cron-secret` every minute.

## Next work (frontend + remaining backend)

## Authentication documentation

- [Engineering project progress report](docs/PROJECT_PROGRESS.md)
- [Authentication and authorization requirements](docs/requirements/authentication-and-authorization.md)
- [Frontend authentication requirements](docs/requirements/frontend-authentication.md)
- [Authentication architecture and Supabase configuration](docs/architecture/authentication-authorization.md)
- [Authentication rollout plan](docs/plans/authentication-rollout.md)
- [Frontend delivery plan](docs/plans/frontend-delivery-plan.md)
- [Authentication work tracker](docs/tracking/authentication.md)
- [Frontend delivery tracker](docs/tracking/frontend-delivery.md)

The current policy is patient self-registration only. Doctors, receptionists,
admins, and super-admins are provisioned by invitation; roles are never
accepted from browser input. Production super-admin bootstrap is a one-time
operational action with no default credential. See the
[engineering progress report](docs/PROJECT_PROGRESS.md) for the current
implementation, evidence, pitch summary, and release backlog.

### Delivery status

The API/domain foundation and the main authentication/staff onboarding
prototype are implemented. The project is a staging candidate, not yet a
healthcare production release. Remaining release gates include reconciliation,
resource-level authorization tests, rate limiting, RLS validation, credential
verification, observability, accessibility testing, and staging UAT. See the
[engineering progress report](docs/PROJECT_PROGRESS.md) and
[frontend delivery plan](docs/plans/frontend-delivery-plan.md) for the
dependency-ordered implementation sequence.

| Priority | Item |
| --- | --- |
| 1 | Supabase Auth UI: patient signup/login, email verify, session cookies |
| 2 | Booking wizard: department → doctor → recommended slots → hold → Stripe/eSewa |
| 3 | Patient dashboard: appointments, in-app notifications, transfer accept/reject |
| 4 | Doctor dashboard: timetable, clinical status, consultation notes |
| 5 | Receptionist queue + walk-in (staff-only, as designed) |
| 6 | Outbox worker: email/SMS reminders 60 minutes before visit |
| 7 | eSewa webhook (same payment row + `confirmPaidAppointment`) |
| 8 | Python ML microservice writing `DurationPrediction` (swap heuristic) |
| 9 | Realtime delay ETA (`delayMinutes` / `etaStartsAt`) over Supabase Realtime |
| 10 | HIPAA-oriented hardening: field encryption, log redaction, RLS on remaining tables |

Walk-ins stay receptionist-mediated; they do not self-book emergency status.
