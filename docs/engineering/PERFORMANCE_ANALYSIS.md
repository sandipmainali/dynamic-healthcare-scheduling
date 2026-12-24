# Performance Analysis

**Assessment date:** 2026-12-19  
**Assessment type:** Source-level engineering review  
**Scope:** API request paths, server-rendered/client UI behavior, Prisma/PostgreSQL access patterns, and deployment/scaling characteristics.

## Executive summary

The application has several sound performance foundations: it uses Next.js App Router, performs authenticated data reads on the server, paginates patient appointment history, selects narrow fields in some data paths, and defines indexes for common appointment lookups. The most significant source-level concern is the calendar availability path: a request for a range of dates fans out into one full slot calculation per day, with repeated database reads and up to 60 dates accepted by the route. Reminder generation also performs per-appointment reads and writes, while the reception queue query has no explicit result bound.

There are **no current measured API latencies, frontend Web Vitals, query plans, throughput results, or capacity limits** in this assessment. The findings below identify likely cost centers from code; they do not prove that these are production bottlenecks. The deployment target, database size/configuration, traffic mix, and service-level objectives are not established here.

### Overall assessment

| Area | Source-level assessment | Confidence |
|---|---|---|
| API response time | Calendar range fan-out and reminder N+1 pattern are clear optimization candidates. No timing data exists to quantify impact. | Medium |
| Frontend loading | Server rendering and deferred history loading help initial patient views. Polling and client bundle/Core Web Vitals have not been measured. | Medium |
| Database efficiency | Useful indexes and selected projections are present, but not consistently. Query plans, index deployment, connection capacity, and slow-query rates are unknown. | Medium |
| Scalability | The monolithic deployment can scale by adding application instances, but each instance's database pool, polling traffic, and scheduled-job concurrency need explicit budgets. | Low to medium |

## API response time

### Positive patterns

- Patient appointment history is cursor-paginated, caps page size at 25, and only loads history after the patient asks for it. See [patient-appointment-list.ts](../../src/server/services/patient-appointment-list.ts) and [appointments-browser.tsx](../../src/components/appointments-browser.tsx).
- Availability reads for appointments, schedule blocks, and active waitlist offers run concurrently with `Promise.all` for a single date. The result uses selected columns for these interval checks. See [availability-service.ts](../../src/server/services/availability-service.ts).
- The patient dashboard starts independent counts and reads concurrently instead of awaiting each database call serially. See [dashboard/page.tsx](../../app/(clinic)/dashboard/page.tsx).

### Risks and opportunities

1. **Calendar availability multiplies work by date.** The calendar route clamps requests to 1–60 days, and `listAvailableDates` starts a `listSlots` call for every date concurrently. Each `listSlots` call repeats doctor and rule reads, three availability reads, and duration resolution. At the route maximum, this creates dozens of concurrent calculations and a repeated set of database operations for the same doctor and request. This is the clearest API/database hot-path candidate, but it has not been benchmarked. See [calendar/route.ts](../../app/api/v1/doctors/[doctorId]/availability/calendar/route.ts) and [availability-service.ts](../../src/server/services/availability-service.ts).
   - **Recommendation:** Replace per-date calls with a range-based service that loads doctor/rules/duration once and fetches appointments, blocks, and offers over the entire requested date range in bounded queries. Generate slot summaries in memory. Keep the 60-day API bound unless measured product needs justify changing it.
   - **Correctness guard:** Availability is time-sensitive and participates in booking decisions. Any cache must be short-lived and must not replace the authoritative availability checks inside booking.
2. **Reminder enqueueing has an N+1 shape.** `enqueueReminders` loads upcoming appointments with related patient/doctor/department data, then checks notifications and creates records one appointment at a time. With many reminders in the window, this increases query count and job duration approximately with the number of appointments. See [outbox-service.ts](../../src/server/services/outbox-service.ts).
   - **Recommendation:** Use a database-side anti-join or set-based candidate query, enforce a unique idempotency key for appointment/template, and batch inserts where supported. Keep job batches bounded and record duration/backlog.
3. **Reception queue results are unbounded.** `listQueue` queries every matching appointment for a local day and includes related payment rows without an explicit `take` or pagination. This may be acceptable for small clinics, but response size and hydration work grow with daily volume. See [reception-service.ts](../../src/server/services/reception-service.ts).
   - **Recommendation:** Measure real/synthetic clinic-day cardinality; return only fields the queue UI needs and add pagination or a documented maximum if a day can exceed a safe response size.
4. **Dashboard executes several independent queries.** Parallel execution reduces serial wait, but a page render still creates multiple database operations, including an application-side count of appointments awaiting payment. Under repeated refreshes this adds query volume. See [dashboard/page.tsx](../../app/(clinic)/dashboard/page.tsx) and [patient-appointment-list.ts](../../src/server/services/patient-appointment-list.ts).
   - **Recommendation:** Measure whether this is material before combining queries. Consider database-side aggregate/count logic for the pending-payment counter if its current row scan appears in query profiles.
5. **No API latency instrumentation is evident in the reviewed paths.** Without request traces and query timing, the project cannot distinguish application work, database wait, connection acquisition, or external provider latency.
   - **Recommendation:** Add request-level duration/status/route metrics and database query timing with sensitive values excluded. Track p50/p95/p99, error/timeout rate, and query count by endpoint.

## Frontend load performance

### Positive patterns

- The application uses the Next.js App Router and server components for authenticated page reads. The patient dashboard is explicitly dynamic because it contains user-specific data; this avoids treating private data as shared static output. See [dashboard/page.tsx](../../app/(clinic)/dashboard/page.tsx).
- The appointment browser loads an initial upcoming page and defers history until user action. Subsequent history pages are cursor-based. This avoids transferring an unbounded lifetime history on first render. See [appointments-browser.tsx](../../src/components/appointments-browser.tsx).
- The production Next.js configuration uses standalone output, and the Docker image copies the standalone server and static assets. This is a useful deployment packaging choice, not a performance result. See [next.config.ts](../../next.config.ts) and [Dockerfile](../../Dockerfile).

### Risks and opportunities

- There are periodic refresh loops in several interactive areas: the patient dashboard refreshes once per minute, earlier-appointment and waitlist views poll every 15 seconds, and the reception queue refreshes every 30 seconds. At scale, many open tabs can produce continuous request load independent of explicit user actions. See [dashboard-refresh.tsx](../../src/components/dashboard-refresh.tsx), [earlier-appointment-request.tsx](../../src/components/earlier-appointment-request.tsx), [waitlist-panel.tsx](../../src/components/waitlist-panel.tsx), and [reception-dashboard.tsx](../../src/components/reception-dashboard.tsx).
  - **Recommendation:** Confirm each view needs its current freshness. Pause polling for hidden tabs, use backoff after failures, jitter intervals to avoid synchronized bursts, and consider push updates only if usage evidence justifies the added infrastructure.
- The source does not establish JavaScript transfer size, route-level client bundle size, image optimization impact, or Core Web Vitals. The presence of server components does not by itself prove a fast first render or a small hydrated bundle.
  - **Recommendation:** Record build output and route bundle sizes; measure LCP, INP, and CLS in both lab and real-user conditions on representative mobile networks/devices. Prioritize client-boundary or dependency changes only when these measurements identify a problem.
- No browser performance budget or automated Lighthouse/Web Vitals gate was identified in the reviewed project scripts and test documentation.
  - **Recommendation:** Establish a baseline for public pages and authenticated workflows before setting budgets. Do not infer a target from local development measurements.

## Database efficiency

### Positive patterns

- The Prisma schema declares indexes for common appointment access paths, including `(doctorId, startsAt)`, `(patientId, startsAt)`, `(departmentId, status, startsAt)`, `(status, startsAt)`, and `(status, holdExpiresAt)`. It also declares indexes for availability rules, schedule blocks, notifications, and outbox eligibility. See [schema.prisma](../../prisma/schema.prisma).
- Some interval queries and patient-facing lists use narrow `select` projections or bounded result sizes, reducing returned columns/rows.
- The Prisma client is constructed once per loaded module and reused globally during development. The PostgreSQL adapter is configured from `DATABASE_URL`. See [db.ts](../../src/server/db.ts).

### Risks and opportunities

- **Declared indexes are not proof of deployed indexes or efficient plans.** The repository's appointment overlap protection also relies on supplemental PostgreSQL SQL; deployment state and catalog contents were not inspected. A B-tree index on doctor and start time may help common filters but does not, on its own, establish an efficient plan for every interval-overlap query.
- **Unbounded reads and broad relation includes need profiling.** The reception queue and reminder query can materialize more rows and columns than a paginated, explicitly projected endpoint. Other service paths should be reviewed against their actual call volume rather than changing all queries preemptively.
- **Connection-pool sizing is not explicit in the reviewed Prisma client construction.** Application replicas or serverless instances can multiply database connections. The adapter's effective defaults, runtime instance count, and database connection limit are currently unknown.
- **No query plans, slow-query samples, lock-wait data, or connection utilization measurements were available.** Therefore, no particular index addition/removal is justified yet.

### Recommended database validation

1. On a disposable environment representative of the deployment, inspect the actual index/constraint catalog and confirm the supplemental integrity SQL is applied.
2. Capture `EXPLAIN (ANALYZE, BUFFERS)` for the calendar range, appointment listing, reception queue, reminder candidate, and hold-expiry queries using representative synthetic data.
3. Record query duration, rows scanned/returned, buffers, pool wait, lock wait, and connection count. Use those results to tune indexes and query shape.
4. Define a per-instance pool budget and maximum application replica count that remain below the database connection budget, leaving capacity for migrations, operations, and background jobs.

## Scalability considerations

- The repository is a single Next.js application containing UI, API handlers, domain services, and Prisma access. This modular-monolith shape keeps request paths straightforward and can scale horizontally, but application replicas share the same database and any scheduled-job workload.
- The Dockerfile builds a standalone production image. `vercel.json` contains no project-specific runtime, regional, or function configuration. The actual hosting topology and whether serverless execution is used are **unknown**.
- Stateless page/API instances can generally be replicated, but per-instance PostgreSQL pools, periodic browser polling, and concurrent job invocations are multiplicative load factors.
- Booking traffic has correctness-sensitive database transactions and overlap invariants. Load testing must verify the invariant under contention; optimizing response time must not bypass transactional validation.
- The current source provides batch limits in some jobs and page sizes in patient lists, but the code reviewed does not establish a system-wide admission/concurrency limit for expensive calendar work or scheduled job overlap.

### Scaling priorities

| Priority | Action | Why |
|---|---|---|
| P1 | Batch calendar availability by date range and cap concurrent work | Removes repeated per-date reads and reduces a large concurrent fan-out. |
| P1 | Make reminder candidate selection and deduplication set-based | Avoids query count and job time growing one read/write sequence per appointment. |
| P1 | Add request, query, pool, and job observability | Makes capacity decisions evidence-based and reveals whether database, application, or network dominates. |
| P2 | Bound/project the reception queue response | Keeps response size and ORM hydration predictable as clinic volume grows. |
| P2 | Tune database indexes/pool only after representative query-plan and concurrency data | Prevents speculative indexes or pool settings that shift load without addressing the actual bottleneck. |
| P2 | Reduce unnecessary polling and add visibility/backoff/jitter behavior | Limits background request volume from simultaneously open sessions. |
| P2 | Establish browser performance budgets from a measured baseline | Protects real-user loading performance without inventing unsupported thresholds. |

## Measurement plan and limits

This is a static engineering analysis, not a benchmark. No live database, production environment, browser session, or external provider was contacted. No build or test run was performed specifically for this report.

Before making a capacity or SLO claim:

1. Agree on user-facing objectives and the workload mix; do not treat proposed load levels as supported capacity.
2. Use synthetic, nonclinical fixtures in an isolated environment with production-like application mode, database version, pool settings, and resource limits.
3. Measure API p50/p95/p99 and error/timeout rates by route; collect database query counts/durations, pool utilization, lock waits, CPU, memory, and job backlog.
4. Test realistic calendar horizon, concurrent booking, busy clinic days, simultaneous polling clients, and overlapping scheduled jobs. Validate booking/overlap invariants throughout.
5. Measure frontend LCP/INP/CLS and route bundle sizes on desktop and representative mobile conditions; separate lab results from real-user data.
6. Repeat trials against an unchanged baseline and retain raw results, environment details, fixture manifest, and source revision.

The repository's [evaluation plan](../../research-evidence/evaluation-plan.md) already describes an isolated performance experiment and explicitly marks it **not run** with acceptance targets **unknown**. Its proposed fixture and client counts are test-design suggestions, not observed traffic or capacity claims.

## Conclusion

The strongest code-evidenced performance risks are repeated per-date availability computation, per-appointment reminder processing, and an unbounded reception queue response. These merit measurement and targeted refactoring. Server-rendered authenticated pages, lazy history loading, some narrow projections, and common schema indexes provide a reasonable starting point. However, the system's actual response time, frontend experience, database efficiency under load, and sustainable scale remain unknown until instrumented tests run against an isolated, representative environment.
