# Technical debt

[Canonical task details](TASK_TRACKER.md) own status/priority; this is a design/maintainability view, not a second backlog.

| Debt | Concrete evidence | Consequence | Simplest reliable direction | Task |
| --- | --- | --- | --- | --- |
| Shared invariants scattered across routes/services | Booking/Reception/DoctorStatus and check-in handler | Divergent transitions/locks/audit/queue updates | Shared transition/eligibility service with transactional boundaries | DB-003, APT-001 |
| Multiple schedule editors over same rows | WeeklyTemplateService and raw availability handlers | Effective history/future windows overwritten | One versioned schedule contract | DOC-003 |
| External operations without durable recovery | Stripe placeholder attempts, Auth invites/ban, storage compensation | Orphan/stuck operations | Durable operation/event record, idempotent provider reconciliation | AUTH-002, PAY-002, PAT-003 |
| Supplemental SQL outside migration tracking | apply-integrity/apply-supabase | Deployment drift and replay uncertainty | Explicit release manifest/catalog assertions; additive migration repairs | DB-001 |
| Mutable finalized notes and broad records | ConsultationNote.save, raw payment detail rows | Lost clinical amendment history/excess response data | Immutable revisions and explicit projections | DOC-004, SEC-004 |
| Validation/parsing conventions vary | Zod vs casts/regex/raw JSON; broad redirect error mapping | Inconsistent400/500/client recovery | Common boundary schemas and typed errors | SEC-004 |
| Client/server state and fetching repeated | Direct fetch and api helper; server direct Prisma; polling | Repeated error/loading logic; no correlation | Share narrow contracts/helpers after correctness fixed | TEST-003, SEC-002 |
| Query fan-out and unbounded scans | listAvailableDates, recommendations, block counts, reminder JSON scan | Pool/cost/latency at scale | Range/batch queries, bounded candidate jobs, indexes from measurements | PERF-001 |
| Schema-only integration capabilities | INSURANCE/channel/dead-letter/actualMinutes fields | Documentation can overclaim behavior | Explicit supported capability flags; leave optional scope pending | SCH-004, NOTIF-001 |
| Inconsistent time representation | UTC queue dates, local display, getDay on UTC midnight via host zone | Boundary-day errors | Central clinic-day key and timezone-independent weekday calculation | DOC-001, WAIT-002 |
| Fixture tooling unsafe and order-dependent | seed.deleteMany; integration fixed IDs/order | Test/prod data risk; flaky/nonportable verification | Disposable DB guard and independent fixtures | TEST-002 |
| Historical documentation diverges | Prior frontend trackers still list present screens as not started | Confusing completion claims | Current index/status canonical; preserve history | DOCS-001 |
| Tracked provider CLI caches | git ls-files supabase/.temp | Environment coupling/possible metadata retention | Review cache hygiene privately; remove/ignore only in authorized code change | SEC-002 |

No architectural rewrite or service extraction is required to address these debts. Keep changes small, enforce real invariants and preserve the single deployment until measured boundaries justify more infrastructure.
