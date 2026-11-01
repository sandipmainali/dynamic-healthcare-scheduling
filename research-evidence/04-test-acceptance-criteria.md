# Test and acceptance criteria

**Date/subject:** 2026-10-31, source commit `639fe3a8333569bca56e53c2499cd475785f61e8`. **Execution status: all AT01–AT38 are NOT RUN.** This is a proposed test specification, not implemented test code, measured results or a release approval.

[Remediation plan](02-production-remediation-plan.md) maps RM01–RM13 and H01–H08. [Security architecture](03-security-architecture-recommendations.md) supplies the target boundaries. Passing requires actual post-remediation evidence against a recorded implementation commit, not only this original checkout.

## 1. Existing evidence and prerequisite harness

Existing automated tests are source evidence, not successful executions:

- [tests/integration/booking-service.test.ts:1–60](../tests/integration/booking-service.test.ts#L1-L60) imports Prisma, gates on DATABASE_URL alone, deletes appointment rows and shares seeded state across cases. It is not protected by a dedicated safe-test flag. Its four cases are concurrent reservation, overlapping allocation, same-day duplicate and different-day booking. It does not contain the past-time/block cases described incidentally in audit Q02.
- [tests/unit/payment-service.test.ts:1–35](../tests/unit/payment-service.test.ts#L1-L35) mocks Stripe/settlement collaborators; [tests/unit/medical-document-security.test.ts:1–25](../tests/unit/medical-document-security.test.ts#L1-L25) mocks DB/storage. They cannot prove actual provider signatures, RLS or isolation.
- [.github/workflows/ci-cd.yml:41–47](../.github/workflows/ci-cd.yml#L41-L47) validates/lints/typechecks and runs units, not the integration suite or Supabase RLS/browser tests.

**Do not execute the existing all-tests/integration command in this workspace** before target isolation is fixed. Presence of a DB URL is not authorization to delete its records. The current seed deletes many domain tables ([prisma/seed.ts:98–118](../prisma/seed.ts#L98-L118)); do not use it for evaluation of existing data.

### Required reproducibility contract

1. A separately authorized disposable local/evaluation environment; production routes blocked by network/destination policy. Dedicated test Supabase project/local stack, storage buckets and Stripe/eSewa sandbox. No private environment values or production records copied into evidence.
2. Harness rejects unknown target/project marker **before importing/connecting Prisma or any SDK with side effects**. A dedicated opt-in plus destination allowlist/project identity and fixture namespace is required. Each test owns its generated fixtures; cleanup can only delete those fixtures. Remote test-project access needs H03/H04/H05.
3. Record implementation commit/diff, lockfile digest, Node/DB/SDK versions, container digest, OS, server/clinic zones, applied migration hashes/catalog and fixture manifest. Preserve raw test outcomes with timestamps/trial IDs and redaction.
4. Frozen **domain** clock via a tested seam, independent of real JWT/webhook cryptographic validity windows. Source currently mixes injected clocks and new Date; the harness/implementation must resolve that deliberately. Real provider signature timestamps must remain valid by provider-supported test methods.
5. Default fixture seed is a recorded constant; create fresh IDs for patient A/B, assigned doctor D1, other doctor D2, receptionist/admin/superadmin, inactive/invited/disabled users and active/inactive departments. Example domain clock 2030-01-01 UTC, booking day Monday 2030-01-07, Asia/Kathmandu session 09:00–12:00 with 15-minute grid, break 10:00–10:30 and a separate block. These are proposed synthetic fixtures, not patient records.
6. Clinical/finance/identity owners approve the expected policy manifest first: H01–H07. It names allowed roles/actions, effective session rules, accepted duration/urgency, trust/freshness, cancellation/refund/deadline semantics, transfer consent, rate budgets, SLO/RPO/RTO and recovery. Unresolved policy means BLOCKED, not “test passed.”
7. Run direct HTTP, server-service integration and direct DB/Data API tests as separate layers. UI-only success cannot establish API authorization or DB protection. Use two independent connections/processes for races; assert committed rows/events, not just Promise results.

Existing checks may later be run **in that verified disposable workspace**, with sanitized configuration:

```text
npm run lint
npm run typecheck
npx --no-install prisma validate
npx --no-install vitest run tests/unit
npm run build
```

These commands were not run by this planning task. Dependency setup, safe migration replay and new integration/E2E harness implementation remain prerequisites, not implicit permission to run them here.

## 2. Acceptance cases

Each row is a proposed executable specification. Record NOT RUN / BLOCKED / FAIL / PASS in an actual results register later, with a reason and artifact link. Skipped or missing assertions cannot count as PASS. IDs are stable across all three planning documents.

### Isolation and existing checks

| ID / remediation | Setup and procedure | Required acceptance evidence |
|---|---|---|
| AT01 / RM13 | Start harness with missing opt-in, unlisted host/project, misleading DB name and production-shaped target in a stubbed destination check. Monitor connection/SDK construction. | Refusal before connection/import side effects; zero DB/provider requests. Valid isolated target succeeds only with matching project marker. No credentials printed. |
| AT02 / RM03/RM13 | Fresh disposable DB/Auth/Storage; provision full tracked schema and synthetic actors through controlled fixtures, then repeat teardown/recreate and run cases in different orders. | Only fixture-owned data touched; no reliance on historical demo UUIDs or preceding test case; every run yields same policy outcomes. Record applied objects/versions. |
| AT03 / RM13 | Run explicit unit/lint/type/schema/build checks after AT01/02. Capture runner/config/exit/report output. | All required checks pass against the intended commit; non-zero exit is retained as failure. No inference of integration coverage from mocked unit success. |

### Idempotency, ownership, role and factor enforcement

| ID / remediation | Setup and procedure | Required acceptance evidence |
|---|---|---|
| AT04 / RM01 | A creates booking with key K. B sends K with valid B-owned documents; try A/B resource IDs through direct API, without UI. | B receives a generic conflict/denial and no A booking fields; zero B-document→A-appointment links and no extra booking/audit side effects. Global-key collision must not disclose owner. |
| AT05 / RM01/RM10 | A repeats identical K/body, then changes date/doctor/clinical fields/document selection. Retry after domain start time and after injected failure in attachment. Include legacy null-digest row. | Same authorized accepted-command replay returns original outcome; changed body conflicts; past-time validation does not block an already completed authorized replay. Legacy ambiguous replay is safely rejected. Booking+all exact eligible attachments commit or roll back together. |
| AT06 / RM01 | Two independent requests/processes submit identical key/body simultaneously; also force reference-prefix collision with distinct UUIDs in test fixtures. | One logical booking, authorized consistent replay or documented retry; no unhandled uniqueness 500, cross-subject reuse or unsafe response. Reference collision handled independently of authority. |
| AT07 / RM02 | Iterate all protected HTTP methods and sensitive server pages with each role/status, owner/nonowner, assigned/unassigned doctor, AAL1/no trust, AAL2 and approved trusted device. Include detail, documents and notifications. | Explicit policy manifest result for every combination; no frontend-only gate, no PHI before MFA/ownership checks. Doctor check-in outside assignment fails unless H02 explicitly allows it. Evidence lists endpoint/method/actor-state/result, without tokens. |
| AT08 / RM02 | Enroll/verify an actual test TOTP factor; wrong/expired/replayed code and challenge, aged/future/missing method timestamp; trust token for wrong user, expired/revoked token, simultaneous issue/cap. Logout/reset/disable with two browsers. | Provider replay/rate behavior is recorded, not mocked as proof. Strict freshness claims reject unverifiable age unless H01 explicitly accepts weaker fallback. Trust has correct flags/expiry/cap; approved revocation works server-side; factor recovery audited. Remaining access-token validity is measured/documented. |
| AT09 / RM02 | ADMIN attempts high-role create/resend/revoke/status; SUPERADMIN allowed cases; existing ACTIVE/invited/disabled identity accepts role; two accepts/revoke race; two bootstrap calls. Inject provider admin error object rather than thrown exception. | Target hierarchy enforced everywhere; verified invitation ownership/approval, conditional single consume and no silent elevated ACTIVE grant; one authorized bootstrap; unsupported UUID signOut removed, provider error visible, immediate app denial and tested direct-access policy. |

### Database authority, booking and concurrent writers

| ID / remediation | Setup and procedure | Required acceptance evidence |
|---|---|---|
| AT10 / RM03 | Using actual test anon/authenticated JWT roles, query every relevant exposed table/column/function for A/B/doctor/staff/disabled/AAL1/AAL2; test role membership, notes, document metadata, audit, devices and settings specifically. | No access outside approved direct-access policy; role mutation/privileged functions denied. If server-only design selected, direct clinical access denied altogether while server workflows work. RLS enabled/command policies/grants captured separately. |
| AT11 / RM03 | Connect as runtime, migrator and function invoker in isolated DB. Attempt prohibited DDL, role/policy changes, unrelated table access, audit/history rewrite and unapproved function EXECUTE. Test signup after privilege changes. | Runtime non-owner/non-bypass and restricted rights proven; managed Auth trigger still works and grants only intended patient role. Definer owner/search_path/EXECUTE/schema-CREATE manifest approved. Runtime service RLS is not misreported as per-patient isolation. |
| AT12 / RM04 | Submit valid interval and off-hours/off-grid/break/block/overrun/past variants; inactive linked user/department, wrong membership, absent fee, patient urgency/duration override and stale availability selection. | Only policy-valid future intervals commit; accepted duration/fee/clinical priority server-owned; errors consistent and no history/payment/document orphan. A stale UI does not authorize a command. |
| AT13 / RM04/RM05 | Repeat fixture with server TZ UTC, Asia/Kathmandu and America/Los_Angeles while clinic zone fixed; test invalid real dates/zones, local midnight, effective periods, age threshold and a DST clinic zone including gap/overlap. Edit future templates with historical rows present. | Identical correct clinic slots/day/queue keys independent of server TZ, no past ghost slots; explicit DST ambiguity policy; estimate and committed duration match; historical periods preserved, not blindly replaced. |
| AT14 / RM05 | Barrier-release two **different patients**, separate DB connections/processes, for same doctor interval. Run proposed 100 trials with fixture reset; test partial overlap, enclosing interval, adjacency, different doctors and variable durations. Repeat direct SQL conflict inserts with constraint installed. | At most one conflicting protected appointment committed in every trial; adjacent half-open intervals succeed; direct DB conflict yields intended exclusion error; expected HTTP conflict, no generic unexplained failure. Trial count is a future protocol, not an observed success. |
| AT15 / RM04/RM05/RM08 | Interleave booking with block/rule/status/disable changes, waitlist confirm, cancel, transfer, check-in and consultation writes; reverse order. Include old expected version and injected serialization/deadlock errors. | One approved serial outcome, current eligibility at command commit, no silent invalidation of existing visits; conflicting schedule edits follow approved reject/recovery policy. Status/history/queue agree; retries finite, complete and no repeated external side effects. |

### Payment truth and workflow movement

| ID / remediation | Setup and procedure | Required acceptance evidence |
|---|---|---|
| AT16 / RM06 | Actual test signed Stripe/eSewa fixtures plus invalid signatures/missing required signed fields/wrong provider, amount, currency or reference. Invalid eSewa callback uses known pending and already-PAID references. | Invalid authentication causes no financial mutation or misleading successful confirmation; failure recorded separately without payload/secret leakage. Valid later event can reconcile; mocked signature constructor is not sufficient. |
| AT17 / RM06 | Provider creates session but connection fails before acknowledgement/local reference write; replay same command after process restart, temporary error and expired provider idempotency retention. | Same intended session/attempt recovered within supported semantics; unknown outcomes reconciled before issuing new charge; no permanent placeholder loop. Calls may retry, but logical external operation not duplicated; raw provider evidence redacted. |
| AT18 / RM05/RM06 | Race settlement vs expire/cancel; event after deadline, cancelled/expired state, and repeated/reordered paid/failure events. Exercise HELD and PENDING_PAYMENT entry cases with SQL transition trigger installed. | Real money recorded without reopening closed/reallocated visit; one legal clinical transition/history; refund/review work for late/extra money; actual appointment status returned. Deadline equality policy explicit. |
| AT19 / RM06 | Two different checkout keys/providers concurrently; choose cash while online outcome unknown; process two real test successful attempts and events. | One unresolved payable intent under approved policy; second external charge, if already occurred, retained as exception and reconciled, never silently discarded. Net intended financial outcome proven; no claims of preventing every external duplicate through local uniqueness alone. |
| AT20 / RM07 | Patient/full/partial/no-refund thresholds, doctor cancellation, multiple charges, partial refund plus retry/provider timeout/failed refund and manual provider/cash pathway. Include legacy local REFUNDED with no evidence. | Requested/pending/failed/completed separate; completion only on authoritative provider/manual receipt evidence; total refund ≤ eligible settled funds; duplicate safe. Legacy ambiguity stays reviewed/unknown, never auto-refunded a second time. |
| AT21 / RM08 | Patient owns two bookings; pass offer for one to the other's URL; wrong patient, expired/stale/closed-state offer, unavailable target, changed offered price/time; fault between each write and replacement failure. | Correct binding/expiry/version; no implicit consent to changed time/fee; original preserved on failed replacement; atomic offer/appointment/history/queue and explicit financial entitlement. Two accepts give one consistent movement. |
| AT22 / RM06/RM07/RM08 | Browser cash choice; desk settlement retry and wrong-role attempt; insufficient paid balance check-in; disable doctor with already-started CHECKED_IN/IN_CONSULTATION visit; concurrent new booking; reactivate. | UI says reservation until real authorized cash receipt; correct receipt/net state; check-in payment/status policy; current visits prevent unsafe disable; no missed racing booking/refund request; reactivation explicitly sets agreed clinical status. |

### Patient isolation, uploads and browser controls

| ID / remediation | Setup and procedure | Required acceptance evidence |
|---|---|---|
| AT23 / RM09 | Force real test session refresh through middleware/API/page with SDK cookies+headers; include rebuilt response, redirect/error and multiple cookie chunks. Inspect actual HTTP and proxy response. | Cookies and required privacy headers preserved together on final response; no successful refresh cached by shared intermediaries; cookie flags verified. Secret cookie values redacted from artifacts. |
| AT24 / RM09 | Warm shared proxy/browser cache as A, then B/anonymous on same private paths; repeat refresh, errors, signed redirect, logout/back/login and another instance. Test public catalogue invalidation separately. | No A body/Set-Cookie/session appears to B; private responses not shared-cache entries; logout clears usable private UI state according to policy. Approved public data freshness/invalidation documented without caching tokens/PHI. |
| AT25 / RM09 | Put distinct synthetic markers in private clinical fields/providerPayload/contact fields; request detail, public catalogue, queues and notes as every permitted actor. Inspect DTOs/logs/telemetry. | Only approved fields returned/logged; no provider payload, author-private note or another patient's marker outside policy. Public contact/license exposure explicitly approved rather than assumed. |
| AT26 / RM10 | Size boundary and chunked oversized multipart; fake MIME, truncated/header-only/polyglot PDF/image, huge dimensions, scanner timeout/rejection and safe scanner test fixture in approved isolated processor. Test public-bucket misconfig, object replacement and URL expiry. | Bounded reading before unbounded buffering; processor limits enforced; exact-object approval required; pending/unscanned/rejected unavailable, bucket stays private. URL expiry/revocation behavior and retained downloads distinguished; no malware-free guarantee. |
| AT27 / RM01/RM10 | Concurrent same-kind uploads at quota; attach/delete at barrier; attach already-owned/different-patient/already-attached files; inject storage or DB failure during cleanup. | Atomic quotas/ownership/update count; no deletion after successful attachment or cross-patient link; booking outcome consistent; cleanup retry backlog visible and attached clinical content retained. |
| AT28 / RM11 | Hostile cross-site and untrusted same-site origins send JSON/multipart/simple form mutations with cookies; missing/spoofed Origin/forwarded host/Fetch Metadata/token. Test valid same-origin and signed callback/cron exemptions. | Forbidden mutations denied before side effects; supported fallback is explicit; no wildcard credentialed CORS. Job GET mutations removed or deliberately denied; signed eSewa GET callback handled by authenticated provider protocol rather than blanket browser exemption. |
| AT29 / RM11 | Inert SQL/HTML/script-marker input through IDs, clinical text, names, notifications and branding; inspect SQL binding/DOM and CSP reports. Browser tests Stripe Elements, eSewa action, auth/MFA QR and styles in built production mode. | Invalid IDs rejected, valid text encoded, no unexpected SQL/DOM execution; no new unsafe raw SQL/HTML sink; CSP enforced after report-only validation without broad unsafe fallback. No live unauthorized penetration test. |
| AT30 / RM12 | Two same-version note edits, concurrent finalize/update, later correction, transfer before/after note, patient and new/original clinician reads. | One CAS winner and explicit conflict; subsequent revisions immutable/reconstructable; patient never sees private fields; author/assignee policy correct. Baseline import history identified honestly, not invented. |
| AT31 / RM02/RM11/RM12 | Concurrent requests across two app instances hit approved account/IP/action/provider limits; spoof forwarded IP, malformed JSON/status/date/timezone, excess calendar range/body. Simulate limiter/provider outage and credential self-edit. | Atomic shared policy enforcement with documented 429/retry/degraded behavior, bounded work and stable 4xx, not generic 500; spoofed IP cannot bypass; valid user has approved recovery path; credential changes follow required approval. |

### Jobs, migrations, operational readiness and release

| ID / remediation | Setup and procedure | Required acceptance evidence |
|---|---|---|
| AT32 / RM13 | Concurrent worker claims, crash before send/after send/before ack, expired lease and stale-owner ack, duplicate reminder jobs and provider outage. | One logical reminder/work key, valid lease ownership, idempotent external effect or explicit delivery uncertainty, finite backoff/dead-letter alerts. IN_APP SENT does not claim SMS/email delivered; payment/refund work not forced into notification-only relation. |
| AT33 / RM03/RM05/RM13 | Fresh DB and representative populated upgrade snapshot; apply ordered migrations/privileges/SQL through approved runner, interrupt at stages, inspect catalog and run negative constraint writes. Test lock timeout and existing conflict repair rehearsal. | Constraint definitions, trigger name/enablement, RLS/policies/grants and schema version match manifest; invalid legacy data yields reviewed blockers, not silent deletion. No CHECK/FK NOT VALID assumption for exclusion. Record measured lock impact; no production run. |
| AT34 / RM09/RM13 | Build isolated production image with approved non-secret browser config and synthetic server-only canaries; boot as runtime user with restricted DB role, check health/auth/storage/sandbox checkout. Inspect compiled browser/static artifacts. | Correct public configuration, no server secret canary in browser assets/logs, non-root runtime, no DDL at startup, meaningful readiness/schema/config checks. Build presence alone not a pass. |
| AT35 / RM04/RM11/RM13 | Fixed seed/workload/hardware and policy SLO; warm-up then repeated timed runs at agreed concurrency, read/book/cancel/job mix and dataset sizes. Include public fan-out, contested doctor and limiter overhead; record cold/warm paths separately. | p50/p95/p99, throughput, conflicts/errors, pool/lock waits, CPU/memory/query count reported with failures and repeats. Pass only against preapproved targets; zero privacy/integrity violations. No performance improvement claimed without a comparable baseline. |
| AT36 / RM03/RM13 | Authorized operator restores sanitized evaluation backup into separate environment and checks DB/Auth/Storage object/identity consistency, access policies, queues/events and replay. | Recorded restore completion, completeness, achievable RPO/RTO against H06; no connection to original production services. Restored pending finance work not blindly sent twice. |
| AT37 / all RM | Rehearse additive schema, mixed old/new readers, cutover, new state/event commit and failure; invoke documented feature disable/compatible image rollback/forward repair. | No dropped integrity/privacy constraints, lost clinical revisions or restored stale financial truth; old incompatible binary blocked rather than run. Revoked sessions stay revoked and financial/retry identity retained. |
| AT38 / RM02/RM04/RM06/RM10/RM13 | End-to-end synthetic patient/doctor/reception/admin flows including MFA/recovery, booking/cash/card/cancel/transfer/document/note/error/retry. Keyboard/screen-reader, narrow viewport, zoom, labels/focus/errors/reduced motion. | Critical workflows and server-state UI agree; accessible recovery/error paths and no hidden PHI; issues documented by browser/assistive-tech version. Automated accessibility output alone is not a conformance/usability claim. |

## 3. Direct database evidence recipe

Run **only after AT01/02** in a disposable evaluation database under approved observation role. These read-only catalog examples are proposed evidence collection, not migrations and not commands executed by this task:

```sql
SELECT c.oid::regclass AS relation, c.relrowsecurity, c.relforcerowsecurity
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
ORDER BY 1;

SELECT schemaname, tablename, policyname, roles, cmd, qual, with_check
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename, policyname;

SELECT conname, contype, convalidated, pg_get_constraintdef(oid)
FROM pg_constraint
WHERE conrelid = 'public.appointments'::regclass
ORDER BY conname;

SELECT tgname, tgenabled, pg_get_triggerdef(oid)
FROM pg_trigger
WHERE tgrelid = 'public.appointments'::regclass AND NOT tgisinternal;
```

Supplement with pg_roles attributes/membership, information_schema table/column/routine privileges, schema/default privileges, index definitions and exposed Supabase schema configuration. Metadata alone does not establish efficacy: execute allowed/forbidden operations using real restricted identities in AT10/11/14. Restrict actual host/role names and operational identifiers appropriately in published evidence.

For relational corruption checks use synthetic fixtures: no mismatched document.patientId versus linked appointment.patientId; no forbidden overlapping protected intervals for a doctor; no illegal state edge; no duplicate logical events; refund total within approved settled balance. Cross-table aggregate checks must consider actual new ledger semantics, not count status labels.

## 4. Concurrency/fault protocol

- Each trial begins from independently created fixtures and known domain time. Record trial ID, action pair, implementation commit, request outcome/error code, committed appointment/payment/refund/offer/history counts and invariant checks.
- Release two or more independent clients at a barrier; instrument timing/DB sessions sufficiently to show contested execution. Include both orderings and repeat across application processes. Same-process Promise.all with one patient is not the whole evaluation.
- For AT14 the proposed 100 repetitions are a minimum regression protocol, not a statistical proof of impossibility. Direct DB constraints plus all-writer tests provide complementary evidence.
- Inject failure before transaction commit, immediately after commit before response, before provider request, after provider success before local write, after worker lease and after external send before acknowledgement. Rollback/retry outcomes and exception backlogs must be asserted.
- Do not retry a payment/send merely because HTTP failed. Recover the same durable operation and consult provider/receipt truth. When provider idempotency retention is exceeded, require reconciliation rather than a new key by default.
- A deadlock or serialization failure is not automatically a failed safety invariant, but unbounded retries, wrong response mapping, corrupted state or repeated external effects are failures. Record exhausted-retry behavior and SLO impact.

## 5. Result artifacts and release decision

Recommended per-run evidence structure, to be created later:

```text
evaluation/<run-id>/
  manifest.json
  fixture-policy.json
  schema-and-role-manifest.json
  unit-integration-results.xml
  authorization-results.json
  concurrency-trials.jsonl
  payment-reconciliation-summary.json
  private-cache-and-header-summary.json
  migration-rollback-restore-summary.md
  performance-results.json
  accessibility-and-browser-summary.md
  failures-and-exceptions.md
```

Use synthetic subjects and redacted output. Never publish JWTs/cookies, TOTP seed/QR/recovery codes, service/DB/provider secrets, clinical content, full provider payloads or production identifiers. Even screenshots and traces need redaction review. A passing document-link check is a documentation check, not one of these application test results.

**Release blockers:** any failed/unexecuted P0 invariant; unresolved direct clinical exposure; no installed exclusion/state/grant evidence; incomplete existing MFA policy; false financial completion or irreconcilable attempted charges; cross-patient content; unsafe harness; no compatible rollback. If a lower-priority capability is disabled instead of remediated, verify it is unreachable through API/jobs/UI and document residual impact/owner approval.

**Human gates:** H01–H07 policies/operations evidenced; H08 only for separately chosen enterprise enhancements. Performance targets, clinical rules, money reconciliation, privacy retention and recovery cannot be selected after seeing results to manufacture a pass. An approved release is based on actual results at a new implementation commit, not on this plan or the original audit.

**Current result:** NOT RUN for every case; deployed controls/provider configuration and production readiness remain UNKNOWN. No source change, application test, migration or external service action was performed here.

