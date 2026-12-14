# Production-readiness remediation plan

**Date:** 2026-10-31. **Source checkout:** `639fe3a8333569bca56e53c2499cd475785f61e8`, branch `v1`. **Status:** proposed work only; no remediation implemented or tested by this exercise.

Read with [01-technical-audit.md](01-technical-audit.md), [03-security-architecture-recommendations.md](03-security-architecture-recommendations.md) and [04-test-acceptance-criteria.md](04-test-acceptance-criteria.md). The audit was treated as a set of hypotheses, then the highest-risk paths were reread in source/SQL. No application execution, installs, database connections, private environment inspection, migrations or provider calls were made. Only these three requested Markdown files are additions. Existing audit/evidence files remain unchanged.

## 1. Decision and independent verification

Keep the current Next.js/Prisma/PostgreSQL modular monolith. Correct its trust boundaries, commands and deployment evidence before introducing new infrastructure. No confirmed critical exploit is established. P0 means a mandatory release blocker until fixed or the affected capability is disabled; High conditional means the consequence requires the stated deployment/knowledge precondition. It is not a claim that exploitation was reproduced.

Current behavior uses the audit's exact classifications: IMPLEMENTED AND VERIFIED denotes a static fact only; IMPLEMENTED BUT NOT VERIFIED denotes coded but untested control; PARTIALLY IMPLEMENTED denotes an evidenced gap; NOT IMPLEMENTED denotes repository absence; UNKNOWN denotes inaccessible deployment/runtime evidence; NOT APPLICABLE denotes an absent mechanism. Every proposed change below is **NOT IMPLEMENTED by this planning task**.

| Rechecked finding | Independent conclusion and qualification |
|---|---|
| R01 booking eligibility | **PARTIALLY IMPLEMENTED.** `create` does not read recurring availability rules and accepts caller duration/priority. Existing checks for future time, membership, status, reservations, blocks and fee are retained. Evidence RM04. |
| R02 replay/document ownership | **PARTIALLY IMPLEMENTED.** Replay precedes ownership/body validation; document attachment is a later transaction and does not validate target appointment patient. Known request UUID is a prerequisite for cross-patient replay. Evidence RM01. |
| R03 staff MFA | **PARTIALLY IMPLEMENTED.** Server authorization exists; this is not frontend-only RBAC. Basic identity reads skip the staff MFA gate. Actual TOTP enrollment/challenge exists. Evidence RM02. |
| R04 database access | **PARTIALLY IMPLEMENTED / effective deployment UNKNOWN.** Supplied RLS covers 11 of 27 models; browser grants, schema exposure and runtime role were not inspected. Missing RLS alone is not proof of public exposure. Evidence RM03. |
| R05–R07 money | **PARTIALLY IMPLEMENTED.** Local refund statuses do not execute refunds; invalid eSewa signature mutates FAILED; distinct attempts and uncertain remote outcomes lack complete reconciliation. Evidence RM06–RM07. |
| R08 transfers | **PARTIALLY IMPLEMENTED.** Service checks patient ownership but not URL binding, expiry/current eligibility, and does not transact the complete movement. Not a demonstrated cross-patient transfer. Evidence RM08. |
| R09 overlap | **IMPLEMENTED BUT NOT VERIFIED** as a supplied exclusion constraint; **PARTIALLY IMPLEMENTED** as an end-to-end all-writer protocol. Installation unknown; an overlap test passing once would not prove deployment coverage. Evidence RM05. |
| R10 session revocation | **PARTIALLY IMPLEMENTED.** Installed SDK requires JWT; callers pass auth subject UUID and ignore returned error objects. Normal app status checks mitigate some access but do not prove provider revocation. Evidence RM02. |
| R17 caching, additional detail N01 | **PARTIALLY IMPLEMENTED.** Installed SSR `setAll` supplies anti-cache headers as its second argument; middleware drops that argument. This is a verified integration omission, **not** a verified cross-user cache leak. Evidence RM09. |
| Q02 integration safety, clarification N02 | **PARTIALLY IMPLEMENTED.** The suite gate is only `Boolean(process.env.DATABASE_URL)`, not a dedicated safe-integration opt-in. It deletes appointment rows and shares fixtures across tests. Its four cases cover concurrency, overlap, same-day duplication and a different day; the audit Q02 mention of past/block cases is not supported by this file. Evidence RM13. |
| Injection / XSS / normalization | No exploitable SQL injection/XSS path or specific 3NF violation was independently established. Preserve parameterized queries/JSX encoding; do not redesign schema solely because a diagram repeats relationships. Evidence and qualifications in companion architecture. |

The SQL trigger is named `appointments_transition_guard`, calling `enforce_appointment_transition` ([prisma/sql/postgres_integrity.sql:77–96](../prisma/sql/postgres_integrity.sql#L77-L96)); use actual objects rather than the audit's incidental alternative trigger label.

## 2. Prioritized implementation sequence

“Approval” below means an implementation/deployment decision later; no approval is needed to create this plan. No production action is authorized here.

| Stage | Mandatory work and dependencies | Exit gate |
|---|---|---|
| S0 — establish safe evidence | RM13 test isolation first; identify actual DB major version, runtime role, grants, schema exposure, storage and Auth settings through an authorized operator. Record role/triage/refund/MFA policies (H01–H07). Rehearse backup/restore. | AT01–AT03; isolated fixture environment exists. UNKNOWN deployment facts remain explicit until evidenced. |
| S1 — close immediate trust gaps | RM01 replay/attachment binding; RM02 consistent MFA/role/target checks; RM06 invalid callback rejection; RM09 SSR cache-header propagation/private response baseline. Can be delivered as small independent fixes after S0; do not wait for a payment redesign to reject invalid signatures. | AT04–AT09, AT16, AT23–AT25. Broken sensitive paths remain disabled if a safe fix is unavailable. |
| S2 — authoritative booking/integrity | RM03 role/RLS boundary; RM04 server schedule/duration/timezone; RM05 tracked integrity SQL, compatible state machine, lock order/retries. Develop together, release through expand/compatibility gates. | AT10–AT15 and AT33 migration rehearsal; constraints verified installed before enabling contested writes. |
| S3 — money and movement | RM06 durable attempt/event processing; RM07 refund requests/reconciliation; RM08 atomic transfer/offboarding; cash UI correction. Depends on S2 command protocol and financial policy. | AT17–AT22; no “refunded” status without evidence of completion. |
| S4 — patient content and browser defenses | RM10 approved-only document release and quota/delete races; RM11 CSRF/CSP/rate/body limits/validation; RM12 clinical note revisions. Quarantine/feature-disable containment can precede scanner integration. | AT26–AT31, plus clinical/privacy owner approval. |
| S5 — operations and release | RM13 leases/delivery semantics, redacted observability, image/configuration and CI gates; full regression, capacity and restore checks. | AT32–AT38; signed release checklist and rollback rehearsal. |

No calendar duration is invented. Some S1/S4 containment is parallelizable, but every database writer must adopt the S2 protocol before the all-writer claim is accepted.

## 3. Mandatory issue specifications

Each issue specifies current behavior, evidence, scenario/root cause, architecture/code changes, migration, tests, rollback and acceptance. Acceptance IDs refer to the companion test document; no case is currently recorded as PASS.

### RM01 — subject-bound idempotency and atomic document attachment

**Priority:** P0 / High conditional. **Current classification:** PARTIALLY IMPLEMENTED. **Audit mapping:** R02, R12.

**Current/evidence:** [src/server/services/booking-service.ts:62–70](../src/server/services/booking-service.ts#L62-L70) (`create`) returns any requestId replay. [app/api/v1/appointments/route.ts:35–61](../app/api/v1/appointments/route.ts#L35-L61) (`POST`) attaches caller documents after booking commits. [src/server/services/medical-document-service.ts:225–244](../src/server/services/medical-document-service.ts#L225-L244) (`assertAttachable / attach`) filters document patient but never verifies target appointment patient or update count. [prisma/schema.prisma:392–421](../prisma/schema.prisma#L392-L421) has global unique requestId and publicReference.

**Threat/root cause:** a caller knowing another request UUID can retrieve booking metadata and link their own files into that appointment. Repeated own requests with changed bodies silently reuse the original. The idempotency key is treated as authority, and ownership/attachment are outside the atomic command.

**Architecture/proposed code:** keep UUID keys and the current global unique constraint initially. On every replay require same authenticated subject/patient, operation and canonical accepted-command digest; reject mismatch with a generic 409 without disclosing the other record. Return only an authorized DTO. Store digest/version for new commands. Include selected document IDs and normalized accepted fields; do not log clinical content/digests as anonymized data. Allow identical completed replay even after its requested start has passed by resolving authorized replay before new-command time validation. Execute attachment validation, locked eligible-row update/count, booking/history and idempotency outcome in one transaction. Bind documents to the appointment's patient.

**Migration:** additive nullable command digest/version; legacy rows with unknowable original bodies must not receive fabricated digests. Reject legacy ambiguous replay safely and let the owner retrieve their existing booking. Consider a composite FK (appointmentId,patientId)→Appointment(id,patientId) with supporting unique key after checking mismatches; retain or replace the old single FK deliberately. If later adopting per-subject composite keys, also change the current request-derived publicReference generator to avoid collisions. No new idempotency service/table is necessary for the first fix.

**Tests:** AT04–AT06, AT27. **Rollback:** retain new columns/constraints; disable booking/attachment if incompatible, use last secure command version, do not restore vulnerable replay. Repair existing cross-patient links only with privacy/clinical review. **Acceptance:** no cross-subject response/link, changed-body replay conflicts, one committed booking with correct attachments or none; retry returns the same authorized result.

### RM02 — centralized authorization, existing TOTP and identity lifecycle

**Priority:** P0 / High for MFA coverage; P1 / Medium for lifecycle/hierarchy gaps. **Current classification:** PARTIALLY IMPLEMENTED. **Mapping:** R03, R10, R19 authorization portion.

**Current/evidence:** [src/server/auth/require-user.ts:14–98](../src/server/auth/require-user.ts#L14-L98) (`loadSessionUser / requireRole`) has real server checks, but basic context omits MFA. [app/api/v1/appointments/[appointmentId]/route.ts:8–26](../app/api/v1/appointments/[appointmentId]/route.ts#L8-L26) and [app/api/v1/documents/[documentId]/view/route.ts:9–18](../app/api/v1/documents/[documentId]/view/route.ts#L9-L18) use that basic guard; check-in permits any DOCTOR ([app/api/v1/appointments/[appointmentId]/check-in/route.ts:9–25](../app/api/v1/appointments/[appointmentId]/check-in/route.ts#L9-L25)). TOTP calls are real ([src/components/auth/mfa-flow.tsx:55–95](../src/components/auth/mfa-flow.tsx#L55-L95)). Admin callers pass UUID to JWT-based signOut: [app/api/v1/admin/staff/[userId]/status/route.ts:46–51](../app/api/v1/admin/staff/[userId]/status/route.ts#L46-L51), [node_modules/@supabase/auth-js/src/GoTrueAdminApi.ts:136–164](../node_modules/@supabase/auth-js/src/GoTrueAdminApi.ts#L136-L164). Invitation create restricts high roles but resend/revoke do not ([src/server/services/invitation-service.ts:16–45](../src/server/services/invitation-service.ts#L16-L45), [app/api/v1/admin/invitations/[id]/route.ts:9–25](../app/api/v1/admin/invitations/[id]/route.ts#L9-L25)).

**Threat/root cause:** password-only staff reads, overbroad doctor actions and inconsistent privilege/revocation policy. Repeated identity construction mixes authentication, actor eligibility, factor assurance and resource authorization.

**Architecture/proposed code:** one request-scoped verified actor loader; explicit action/resource policies reused by pages, API and command services. Active staff accessing clinical data must meet approved existing MFA/trust policy; check doctor assignment, patient ownership and minimal field projection separately. Require fresh AAL2 for high-impact role/credential/refund actions if H01 approves. Repeat target-role hierarchy for invitation create/resend/revoke/accept/status/bootstrap; existing ACTIVE users need an explicit approved elevated-role grant rather than silently bypassing review. Validate status using Zod. Atomically consume only pending/unexpired invites; serialize singleton bootstrap or remove endpoint after setup. Keep TOTP; fix freshness fallback and future timestamp handling based on verified provider claims. No new authenticator implementation.

**Migration:** optional session-revocation/version and approval metadata only after policy decision; revoke legacy device trust at cutover if semantics change. Do not pretend UUID can be substituted for a target JWT. Implement a provider-supported admin revocation/ban workflow verified for the installed SDK, inspect returned errors, and keep app ACTIVE checks plus direct-access policy as immediate denial. Password reset/logout must apply the chosen trust invalidation policy server-side.

**Tests:** AT07–AT09, AT31. **Rollback:** retain deny checks; disable elevated operations or use audited recovery by authorized personnel, never remove MFA as a broad rollback. Revoked tokens stay revoked. **Acceptance:** direct API calls fail for disallowed role/status/owner/assurance; no hierarchy bypass; provider failure is visible and app denial immediate; a tested recovery route exists without silent factor bypass. H01/H02 required.

### RM03 — explicit database trust boundary and least privilege

**Priority:** P0 / High conditional. **Current classification:** PARTIALLY IMPLEMENTED; live exposure UNKNOWN. **Mapping:** R04.

**Historical evidence:** [src/server/db.ts:7–15](../src/server/db.ts#L7-L15) uses a shared Prisma Pg identity, without end-user claims. RLS/policies at [supabase/migrations/20260826_auth_profiles_rls.sql:55–144](../supabase/migrations/20260826_auth_profiles_rls.sql#L55-L144) did not check app ACTIVE/MFA; [prisma/migrations/20261007000000_trusted_devices_site_settings/migration.sql:32–33](../prisma/migrations/20261007000000_trusted_devices_site_settings/migration.sql#L32-L33) adds two policy-less RLS tables. Auth/signup uses a SECURITY DEFINER function ([supabase/migrations/20260914220000_auth_signup_prerequisites.sql:9–62](../supabase/migrations/20260914220000_auth_signup_prerequisites.sql#L9-L62)). Source-wide SQL searches found no runtime-role/grant provisioning at audit time.

**Threat/root cause:** direct API/schema access, if granted, can bypass server policy; a broad owner/service login can defeat intended RLS. Deployment privilege assumptions are not a configured boundary.

**Architecture/proposed changes:** default to existing server-mediated clinical access: revoke unnecessary anon/authenticated Data API grants and protect all exposed sensitive tables; retain only explicitly approved direct access with matching ownership/status/AAL policies. Separate no-login schema owner/migrator from non-owner runtime login with no SUPERUSER/BYPASSRLS/CREATEROLE/CREATEDB and only needed schema/table/sequence/function permissions. Grant explicit runtime RLS policies where necessary; these permit service operation and **do not** provide per-patient isolation of Prisma. Server authorization remains mandatory. Review function owner, safe search_path, fully qualified names, schema CREATE/EXECUTE rights and trigger dependencies. Keep Supabase managed roles/Auth/Storage working.

**Migration:** first obtain operator-supplied role/grant/policy/schema manifest; deploy/rehearse policies and privileges together before switching login. An RLS-only flip can cause an outage. Revoke default future-object grants too. No blanket FORCE RLS or fabricated end-user `auth.uid()` on Prisma pool. A transaction-local verified-subject RLS model is an optional later defense, requiring every read/write in that transaction and pooled-connection leakage tests.

**Tests:** AT10–AT11, AT33. **Rollback:** retain protected tables; switch to a previously tested restricted role/policy set or maintenance mode. Do not regrant broad public access. **Acceptance:** direct clients cannot read role/clinical/internal tables beyond policy; runtime cannot DDL/alter policy/bypass; all approved server workflows work; installed object/grant manifest matches code. H03 required. PostgreSQL owner/BYPASSRLS semantics are documented in [official RLS guidance](https://www.postgresql.org/docs/current/ddl-rowsecurity.html).


### RM04 — authoritative schedule, duration and clinic-time policy

**Priority:** P0 / High integrity. **Current classification:** PARTIALLY IMPLEMENTED. **Mapping:** R01, R13.

**Current/evidence:** [src/server/services/booking-service.ts:62–186](../src/server/services/booking-service.ts#L62-L186) (`create`) never queries AvailabilityRule; [src/server/validation/appointment.ts:4–14](../src/server/validation/appointment.ts#L4-L14) permits duration/urgency overrides. Live slots instead read rules and use a routine estimate; weekday is host-local `getDay` on a UTC date and past-time filtering only applies to today ([src/server/services/availability-service.ts:32–120](../src/server/services/availability-service.ts#L32-L120)). Profile accepts a plain timezone string ([app/api/v1/me/profile/route.ts:11–19](../app/api/v1/me/profile/route.ts#L11-L19)); day template save deletes all periods ([src/server/services/weekly-template-service.ts:147–165](../src/server/services/weekly-template-service.ts#L147-L165)).

**Scenario/root cause:** forged or stale browser input creates off-session appointments or unreasonable durations/priority; clinic-day boundaries differ between display, booking and queue. Advisory generation and authoritative validation use different policies.

**Architecture/proposed changes:** extract shared pure schedule/time/duration policy, but re-read eligibility inside the authoritative command transaction. Require doctor and linked user ACTIVE, department active and membership valid; full interval must fit one allowed effective session without a break/block/reserved offer. Validate grid according to approved scheduling policy. Patient cannot set clinician-assigned urgency or final duration; distinguish symptoms/requested urgency from reviewed triage. Recompute duration/fee server-side. Use strict real-calendar date/IANA-zone validation, canonical clinic-day bounds and the same accepted duration inputs for availability and commit. Preserve effective-period history when editing templates.

**Migration:** audit existing off-session/invalid-zone rows; do not automatically cancel or shift clinical visits. Add safe local checks for positive durations/valid effective periods; session containment spans tables and must remain command-enforced under RM05. Store policy/version or clinic-date snapshot only where needed; define handling when doctor timezone changes. Patient-across-doctors and same-day uniqueness are business decisions, not universal constraints.

**Tests:** AT12–AT13, AT15. **Rollback:** retain authoritative checks; disable affected online schedule mutations, use an approved assisted booking path with explicit audited exception rather than restoring arbitrary patient overrides. **Acceptance:** all valid/invalid boundary cases agree across UI/API/DB, no off-session commit, no patient clinical-priority override, clinic-date results invariant across server zones. H02 required.

### RM05 — deployable integrity and one concurrency protocol

**Priority:** P0 / High. **Current classification:** PARTIALLY IMPLEMENTED; constraint installation UNKNOWN. **Mapping:** R09.

**Current/evidence:** doctor lock + Serializable at [src/server/services/booking-service.ts:65–70](../src/server/services/booking-service.ts#L65-L70), [src/server/services/booking-service.ts:239–245](../src/server/services/booking-service.ts#L239-L245); the patient/day query excludes overlaps ([src/server/services/booking-service.ts:147–166](../src/server/services/booking-service.ts#L147-L166)). Supplemental [prisma/sql/postgres_integrity.sql:47–54](../prisma/sql/postgres_integrity.sql#L47-L54) supplies the real interval exclusion. Trigger allows HELD→PENDING_PAYMENT but not HELD→CONFIRMED ([prisma/sql/postgres_integrity.sql:77–96](../prisma/sql/postgres_integrity.sql#L77-L96)), while settlement accepts HELD ([src/server/services/booking-service.ts:353–365](../src/server/services/booking-service.ts#L353-L365)). Consultation status/history/queue are separate writes ([src/server/services/reception-service.ts:102–159](../src/server/services/reception-service.ts#L102-L159)).

**Scenario/root cause:** missing deployed constraint, incompatible state edges or competing schedule/transfer/cancel/expiry/payment writers produce overlap, lost state/history or unexplained failures. Different locking/isolation/expiry assumptions are not a single atomic contract.

**Architecture/proposed changes:** retain half-open same-doctor GiST exclusion, rather than a unique(doctor,start) that misses variable-duration overlap. Track supplemental checks/functions/triggers/RLS through versioned migrations and catalog assertions. Make all affected writers use short Prisma 7 `$transaction` commands with approved state predicates/version checks and deterministic lock order; re-read after lock, retry complete transactions on proven serialization/deadlock errors with bounded jitter. Map actual exclusion constraint/SQLSTATE to 409; do not classify every generic integrity error as slot conflict. No external calls in retryable transactions. Explicitly expire overdue holds through state transitions; do not put wall-clock `now()` into an exclusion predicate. Align payment and cancellation commands with the approved SQL state machine.

**Migration:** scan conflicts/status violations first, resolve with clinical approval and snapshot affected rows. Rehearse on the actual major version. Adding exclusion can scan/block and cannot use PostgreSQL 16's CHECK/FK `NOT VALID` path or attach a prebuilt GiST index as an exclusion via UNIQUE `USING INDEX`; plan a bounded maintenance/write pause if needed. Do not edit applied migrations. [PostgreSQL 16 ALTER TABLE](https://www.postgresql.org/docs/16/sql-altertable.html).

**Tests:** AT14–AT15, AT18–AT21, AT33. **Rollback:** preserve exclusion and validated constraints; pause contested mutations and roll forward or restore a proven compatible command/trigger pair. Never drop overlap protection to make an old binary run. **Acceptance:** different-patient race yields at most one protected overlap, adjacency works, all writers preserve state/history, retries are bounded/observable and installed catalog matches expected objects. H03/H06 required.

### RM06 — authenticated, durable payment attempts and reconciliation

**Priority:** P0 / High; invalid-callback abuse requires a known reference. **Current classification:** PARTIALLY IMPLEMENTED. **Mapping:** R06, R07, R14.

**Current/evidence:** invalid eSewa signature writes FAILED ([src/server/services/payment-service.ts:210–224](../src/server/services/payment-service.ts#L210-L224)); shared settlement rejects FAILED ([src/server/services/booking-service.ts:323–329](../src/server/services/booking-service.ts#L323-L329)). eSewa ignores supplied checkout key ([src/server/services/payment-service.ts:25–33](../src/server/services/payment-service.ts#L25-L33), [src/server/services/payment-service.ts:135–152](../src/server/services/payment-service.ts#L135-L152)). Stripe stores a local attempt, calls provider, then saves remote ID ([src/server/services/payment-service.ts:281–352](../src/server/services/payment-service.ts#L281-L352)); retry of pending placeholder cannot recover ([src/server/services/payment-service.ts:239–250](../src/server/services/payment-service.ts#L239-L250)). Settlement lacks hold-deadline/aggregate charge checks; paid-only sync reports CONFIRMED ([src/server/services/payment-service.ts:430–449](../src/server/services/payment-service.ts#L430-L449)). Cash UI callback says confirmed while server says PENDING_PAYMENT ([src/components/booking-wizard.tsx:477–500](../src/components/booking-wizard.tsx#L477-L500), [src/server/services/payment-service.ts:87–115](../src/server/services/payment-service.ts#L87-L115)).

**Existing recovery to preserve:** [src/server/services/payment-service.ts:452–458](../src/server/services/payment-service.ts#L452-L458) (`findStripePayment`) can match signed Stripe events through stored payment metadata even when the local session reference is missing. A delivered valid webhook can therefore still settle such an attempt. The verified gap is reliable checkout resumption and recovery when that delivery is absent/delayed, not the total absence of a recovery path.

**Scenario/root cause:** unauthenticated callback poisons a pending attempt; network ambiguity strands or duplicates provider sessions; distinct attempts charge twice or late money incorrectly confirms a released visit. Financial fact and clinical state are conflated.

**Architecture/proposed changes:** immediate fix rejects invalid signature without financial writes, including duplicate-PAID shortcuts; allowlist required signed fields and provider, then verify stored amount/currency/reference/status. Durable verified-event inbox with unique(provider,event ID) or provider-specific stable settlement identity; eSewa dedup must not depend on arbitrary raw callback bytes. Add a per-appointment payment intent/generation and one unresolved attempt reservation across providers; stable attempt identity and request digest survive retries. Create/update state in a short transaction, call provider outside it, recover the same remote operation with stored provider idempotency, then atomically settle against locked latest appointment/intent. Record unexpected second charges as real charges requiring refund review, never discard them to satisfy a uniqueness rule. Poll/reconcile uncertainty; return actual clinical state and explicit payment state. Cash choice remains unpaid reservation.

**Migration:** additive intent, provider-event and attempt-recovery fields/tables only where existing Payment cannot express them cleanly. Backfill identities without calling providers or guessing success; identify existing simultaneous attempts before adding a partial unique open-attempt constraint. Handle ambiguous/legacy attempts through approved reconciliation; do not impose UNIQUE(appointmentId) on all payments because historical attempts/charges are real.

**Tests:** AT16–AT19, AT22. **Rollback:** disable new checkout methods while retaining signed settlement/reconciliation of already issued attempts; preserve event/charge facts. Never roll back financial data to a stale backup. **Acceptance:** invalid callbacks cannot mutate; lost-ack retry recovers the same intended session; replay/order/race safe; no blind late clinical confirmation; UI mirrors server. Provider idempotency is bounded, not perpetual: [Stripe idempotency](https://docs.stripe.com/api/idempotent_requests), [webhook delivery guidance](https://docs.stripe.com/webhooks). H04 required.

### RM07 — refunds are requested operations, not invented outcomes

**Priority:** P0 / High financial integrity. **Current classification:** PARTIALLY IMPLEMENTED; provider refund execution NOT IMPLEMENTED. **Mapping:** R05.

**Current/evidence:** [src/server/services/booking-service.ts:412–428](../src/server/services/booking-service.ts#L412-L428) (`cancel`) marks REFUNDED/PARTIALLY_REFUNDED with processed=false. [src/server/services/doctor-status-service.ts:352–359](../src/server/services/doctor-status-service.ts#L352-L359) (`decideTransfer`) marks all PAID rows REFUNDED; offboarding merely returns refundsRequired ([src/server/services/admin-doctor-service.ts:117–160](../src/server/services/admin-doctor-service.ts#L117-L160)). No refund provider call was found in application source searches.

**Scenario/root cause:** patient/finance assumes money returned when only a database enum changed; retries/partial refunds/doctor cancellation cannot be reconciled. Refund intent and provider-confirmed outcome share one status.

**Architecture/proposed changes:** add refund request/attempt/outcome records with amount, currency, payment/provider reference, reason, actor and immutable lifecycle. Transactionally cancel clinical reservation and enqueue the financial request, execute supported provider refund outside DB transaction with stable idempotency and confirm/reconcile outcome. A provider without supported automated refund uses an explicitly pending manual finance process, not false success. Cash return needs separate authorized receipt and reconciliation. Display paid/refund-requested/refunded balances separately.

**Migration:** reconcile legacy “refunded” rows against authorized provider evidence; mark outcome unknown/pending review when unsupported. Preserve original amount/status provenance, never auto-reissue refunds or invent successful references. Add amount/currency/local uniqueness checks; serialize aggregate refunded≤settled balance under payment/intent lock, because a row CHECK cannot enforce a cross-row sum.

**Tests:** AT20, AT22; provider sandbox/manual evidence required. **Rollback:** suspend refund dispatch, retain pending requests, resume same keys after repair; never replay successful refunds or delete accounting history. **Acceptance:** only externally evidenced/authorized cash-completed refunds appear complete, exact net amount/currency and duplicate safety, visible backlog/failure alerts. H04/H07 required.

### RM08 — atomic transfers, rescheduling and offboarding

**Priority:** P0 / High integrity. **Current classification:** PARTIALLY IMPLEMENTED. **Mapping:** R08, R19 scheduling portion.

**Current/evidence:** [src/server/services/doctor-status-service.ts:304–372](../src/server/services/doctor-status-service.ts#L304-L372) (`decideTransfer`) checks offer's patient/status but not URL appointment equality, expiry or current booking eligibility; updates movement/offer separately, and cancels before creating replacement. Fee/duration/queue/history are not reconciled. [src/server/services/admin-doctor-service.ts:97–107](../src/server/services/admin-doctor-service.ts#L97-L107) filters startsAt≥now before checking current visits, and [src/server/services/admin-doctor-service.ts:144–174](../src/server/services/admin-doctor-service.ts#L144-L174) retains indefinite UNAVAILABLE on reactivation.

**Scenario/root cause:** expired owner-held offer moves a completed/cancelled visit; failure leaves a partial movement or no booking; disable races with booking or misses an already-started consultation. Workflow is composed from independently committing methods.

**Architecture/proposed changes:** one command binds actor+patient+URL appointment+offer, current expected state/version, expiry and approved target/fee/duration/time. Revalidate target eligibility/capacity using RM04/05; if proposed time/price changes, return a new offer for consent rather than silently accepting another slot. Lock source/target doctors in sorted order then appointment, reread, atomically update movement/offer/queue/history/audit. Reserve replacement before releasing original within the same transaction or leave original unchanged. Clinical replacement and transfer of payment entitlement must be explicit, not a duplicate payment or untracked refund. Offboarding locks doctor, checks all in-progress visits irrespective of start time, snapshots future cancellations and queues RM07 refunds; identity changes use a reconciled external operation.

**Migration:** add expected booking version/terms to offers if needed; expire/review stale offers rather than autoaccept. Reconcile queue days/fee snapshots/offer statuses with operator-approved exceptions. Do not rewrite historical prices or author identity blindly.

**Tests:** AT15, AT21–AT22. **Rollback:** disable transfer/auto-offboarding mutations, keep existing appointments and finance events; roll forward incomplete legacy movements using reviewed repair operations. **Acceptance:** stale/mismatched/expired requests rejected; failure preserves original; one consistent movement/history/queue and agreed financial outcome; started patients block unsafe offboarding. H02/H04 required.


### RM09 — preserve session cache headers and minimize private responses

**Priority:** P0 / High conditional for session-cache propagation; P1 / Medium baseline privacy. **Current classification:** PARTIALLY IMPLEMENTED; cache leakage UNKNOWN. **Mapping:** R17, R23, additional N01.

**Current/evidence:** installed [node_modules/@supabase/ssr/src/types.ts:32–59](../node_modules/@supabase/ssr/src/types.ts#L32-L59) (`SetAllCookies`) requires a headers argument; [node_modules/@supabase/ssr/src/cookies.ts:632–658](../node_modules/@supabase/ssr/src/cookies.ts#L632-L658) passes no-store/Expires/Pragma alongside cookies. [src/lib/supabase/middleware.ts:10–17](../src/lib/supabase/middleware.ts#L10-L17) (`updateSession`) accepts only items and drops headers; other server adapters also accept only items ([src/lib/supabase/server.ts:10–18](../src/lib/supabase/server.ts#L10-L18)). General JSON responses set no privacy baseline ([src/server/http.ts:4–17](../src/server/http.ts#L4-L17)), whereas document successes do ([app/api/v1/me/documents/route.ts:40–48](../app/api/v1/me/documents/route.ts#L40-L48)). Detail returns raw payments including providerPayload ([app/api/v1/appointments/[appointmentId]/route.ts:12–45](../app/api/v1/appointments/[appointmentId]/route.ts#L12-L45)).

**Scenario/root cause:** if an intermediary caches a refresh response, another browser may receive its Set-Cookie; private bodies can also be retained against intended policy. This depends on actual cache behavior, not shown here. Cookie forwarding was implemented without the installed SDK's complete response contract.

**Architecture/proposed code:** preserve supplied headers on the actual middleware/route response, including response recreation/redirects. At a response-writable boundary enforce private,no-store on authenticated/session-setting pages, APIs, errors and redirects; retain safe cookie refresh behavior for server-rendered pages rather than trying to mutate arbitrary headers from a server component. Test CDN configuration too. Use explicit role-specific payment/clinical DTOs; approve public clinician contact fields. Keep per-request Auth clients, never share a user's mutable session object globally. Never put JWTs in cache keys/logs.

**Migration:** no DB migration needed; hosting/header policy rollout and approved DTO contract changes. Existing browser downloads cannot be recalled by headers or signed-URL expiry. Do not claim that revalidatePath clears downloaded PHI.

**Tests:** AT23–AT25. **Rollback:** disable shared cache for affected paths; keep private/no-store and DTO minimization, even if public caching is temporarily disabled. **Acceptance:** refresh cookies and SDK privacy headers arrive together; no A→B response/token reuse through the actual proxy; no private shared-cache entries; documented public fields only. [Supabase SSR cache/cookie guidance](https://supabase.com/docs/guides/auth/server-side/advanced-guide) supports testing the complete response contract. H03/H07 for deployed policy/field changes.

### RM10 — approved-content document release and atomic quotas

**Priority:** P1 / Medium; cross-patient attachment is P0 under RM01. Mandatory before enabling untrusted file sharing. **Current classification:** PARTIALLY IMPLEMENTED; scanner NOT IMPLEMENTED. **Mapping:** R11, R12.

**Current/evidence:** upload writes NOT_SCANNED and serving allows it ([src/server/services/medical-document-service.ts:148–197](../src/server/services/medical-document-service.ts#L148-L197), [src/server/services/medical-document-service.ts:247–264](../src/server/services/medical-document-service.ts#L247-L264)). Quota check and deletion/attachment race ([src/server/services/medical-document-service.ts:154–159](../src/server/services/medical-document-service.ts#L154-L159), [src/server/services/medical-document-service.ts:216–244](../src/server/services/medical-document-service.ts#L216-L244)). Public-image helper checks only signatures ([src/server/lib/image-type.ts:1–10](../src/server/lib/image-type.ts#L1-L10)); photo/branding routes parse multipart before service byte checks ([app/api/v1/me/doctor/photo/route.ts:11–23](../app/api/v1/me/doctor/photo/route.ts#L11-L23), [app/api/v1/admin/branding/route.ts:41–53](../app/api/v1/admin/branding/route.ts#L41-L53)).

**Scenario/root cause:** structurally valid harmful content reaches patients/staff; parallel requests exceed limits or delete a newly attached record. Signature checks are treated as sufficient content approval; cross-resource state is not atomic.

**Architecture/proposed code:** reuse bounded body handling from [app/api/v1/me/documents/route.ts:11–38](../app/api/v1/me/documents/route.ts#L11-L38) for image endpoints. Private quarantine with upload identity/object digest; isolated resource-bounded scanner/content processor, full image decode/re-encode and approved PDF handling. Only APPROVED exact object version can be signed/attached; fail closed or disable sharing until available. Do not send health documents to an external scanning API without H05. Lock quota owner and document rows consistently, verify update count, make attachment ownership atomic with RM01; deletion must use an unattached-state predicate and retryable cleanup record.

**Migration:** defaults to PENDING; new scan metadata/state timestamps/digest as justified. Existing NOT_SCANNED must be quarantined/reviewed, never bulk-approved from magic bytes; old REJECTED rows from migrations also need reviewed handling. Preserve medical records per retention policy; do not delete attached files as compensation.

**Tests:** AT26–AT27. **Rollback:** stop new uploads/release and preserve existing approved content/metadata; scanner outage must not restore NOT_SCANNED serving. **Acceptance:** unapproved/failed/pending files unavailable to recipients, real private bucket and signed expiry verified, quotas/attach/delete races safe and cleanup observable. H05/H07 required; [OWASP upload guidance](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html) informs defense in depth.

### RM11 — consistent input, browser and resource-abuse defenses

**Priority:** P1 / Medium conditional; mandatory browser baseline. **Current classification:** PARTIALLY IMPLEMENTED. **Mapping:** R15, R16, R17.

**Current/evidence:** no shared origin/CSRF guard in cookie mutation examples ([app/api/v1/me/profile/route.ts:31–75](../app/api/v1/me/profile/route.ts#L31-L75), [app/api/v1/me/documents/route.ts:54–88](../app/api/v1/me/documents/route.ts#L54-L88)). No authored limiter/unsafe raw SQL/HTML injection sink found in targeted searches. Calendar type assertions and number parsing lack full schema validation ([app/api/v1/doctors/[doctorId]/availability/calendar/route.ts:9–24](../app/api/v1/doctors/[doctorId]/availability/calendar/route.ts#L9-L24)). [next.config.ts:3–16](../next.config.ts#L3-L16) has several headers but no CSP.

**Scenario/root cause:** hostile same-site/cross-site forms, expensive fan-out/multipart requests and incomplete input handling; missing CSP increases impact if an XSS foothold develops. No successful CSRF, SQL injection or XSS attack is claimed.

**Architecture/proposed code:** central exact-Origin/Fetch Metadata policy for cookie-authenticated mutations with a well-defined fallback/token path; never trust arbitrary forwarded host. For multipart and other supported simple requests require an origin/token mechanism, not JSON assumptions. Exempt signed provider callback/cron protocols with their own authentication; remove job GET aliases after scheduler verification. Zod all IDs/enums/real dates/zones/finite day ranges/body schemas; bounded bodies, work limits and provider timeouts. Keep tagged Prisma SQL parameters and React JSX encoding; use reviewed sanitization only if rich HTML is later required. Roll out tested CSP through report-only observation to enforcement, with Next-compatible nonce/hash strategy and exact Stripe/eSewa/Auth/storage allowances. Add account/IP/action controls using existing verified edge/provider capabilities plus atomic shared counters when needed; process-local maps are not a multi-instance guarantee. Redis is not a prerequisite.

**Migration:** rate-counter table/index/expiry only if existing shared edge facilities cannot enforce necessary quotas; CSP/origin config not schema migration. Choose thresholds and degraded-mode policy before rollout; no invented numeric defaults.

**Tests:** AT28–AT29, AT31, AT35. **Rollback:** narrow faulty CSP directive/origin allowlist under controlled rollback; keep CSRF/validation/no-store protections, throttle expensive features or disable them instead of turning all controls off. **Acceptance:** forbidden cross-origin writes fail, legitimate flows work, encoded input does not execute, counters are atomic across instances, resource/error behavior matches policy. H06 required. [OWASP CSRF guidance](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html) distinguishes SameSite from a complete defense.

### RM12 — clinical note concurrency and correction provenance

**Priority:** P1 / Medium patient-data integrity. **Current classification:** PARTIALLY IMPLEMENTED. **Mapping:** R21.

**Current/evidence:** current assignee can load note including privateNotes ([src/server/services/consultation-note-service.ts:26–32](../src/server/services/consultation-note-service.ts#L26-L32)); update is by id and increments version without matching expected version ([src/server/services/consultation-note-service.ts:35–88](../src/server/services/consultation-note-service.ts#L35-L88)). Schema stores one current record with patient/doctor FKs ([prisma/schema.prisma:635–660](../prisma/schema.prisma#L635-L660)). Self profile can change license/timezone ([app/api/v1/me/profile/route.ts:47–67](../app/api/v1/me/profile/route.ts#L47-L67)).

**Scenario/root cause:** concurrent edits overwrite clinical content; author-private intent may differ from current-assignee access; finalized content changes without reconstructable old content. An incrementing counter is not optimistic concurrency or an immutable record.

**Architecture/proposed code:** require expected note version, compare-and-swap in transaction, return explicit conflict with safe reconciliation UI. Keep a small immutable revision relation for finalized corrections with author/time/reason and patient-visible/private separation; current projection may remain for simple reads. Define whether doctorId is author or assignee, and enforce that semantics across transfers. Route credential changes through approved validation/reapproval rather than treating non-empty license as professional verification.

**Migration:** backfill current note as an “imported baseline” revision without inventing lost history/author events; preserve old IDs/provenance. Add unique(noteId,version), restrict revision UPDATE/DELETE in runtime role. Do not normalize away snapshots or infer 3NF violation from the diagram.

**Tests:** AT30–AT31. **Rollback:** retain revisions; revert UI or disable edits while permitting approved reads; never drop new clinical history. **Acceptance:** one winner for same expected version, no silent overwrite, complete subsequent correction provenance and approved author/private access. H02/H07 required.

### RM13 — safe evaluation, durable jobs and operational release controls

**Priority:** P0 for test-environment isolation; P1 / Medium for operational gaps. **Current classification:** PARTIALLY IMPLEMENTED; current results UNKNOWN. **Mapping:** R18, R20, R22, clarification N02.

**Current/evidence:** integration file imports live Prisma, gates solely on DATABASE_URL and deletes rows ([tests/integration/booking-service.test.ts:1–29](../tests/integration/booking-service.test.ts#L1-L29)); cases share one hold ([tests/integration/booking-service.test.ts:32–58](../tests/integration/booking-service.test.ts#L32-L58)). CI runs units only ([.github/workflows/ci-cd.yml:41–47](../.github/workflows/ci-cd.yml#L41-L47)). Outbox marks SENT with no provider call/claim lease ([src/server/services/outbox-service.ts:10–36](../src/server/services/outbox-service.ts#L10-L36)); reminders deduplicate by reads ([src/server/services/outbox-service.ts:53–78](../src/server/services/outbox-service.ts#L53-L78)). Docker/CI omit public browser build inputs ([Dockerfile:13–18](../Dockerfile#L13-L18), [.github/workflows/ci-cd.yml:72–79](../.github/workflows/ci-cd.yml#L72-L79)). Errors log raw objects ([src/server/http.ts:8–17](../src/server/http.ts#L8-L17)).

**Scenario/root cause:** a default test run can mutate whichever database is configured; concurrent jobs duplicate/lose intended work; false operational assurance and configuration failures survive CI. Test isolation, delivery semantics and operational evidence are not explicit.

**Architecture/proposed code:** dedicated opt-in test harness with approved destination allowlist/project marker, fresh independent fixtures and cleanup ownership; fail before DB client import/connection if unsafe. Existing npm test/integration file must not run in this workspace pending that fix. For IN_APP define SENT as made available, not external email/SMS delivered. If dispatch is required, use existing Postgres outbox with short SKIP LOCKED claims, expiring lease/token, retry/backoff/dedup and dead-letter review; external work outside claim transaction. Lease ownership must be checked on final update, and consumers idempotent. Add unique logical reminder keys. Redacted request/audit correlation, alerts on stuck holds/payments/refunds/jobs, environment/schema readiness and capacity limits. Explicit non-secret build inputs, compiled-bundle secret-canary checks, full isolated CI tests and restore/rollback rehearsals.

**Migration:** additive claim/retry/dedup fields/indexes; audit existing duplicate reminders before uniqueness; migration/state readiness manifest and redaction/retention controls. Backup/restore and secret access require operator evidence; a Docker volume is insufficient.

**Tests:** AT01–AT03, AT32–AT38 and all release-critical cases. **Rollback:** stop workers/new mutations, retain queued/events/history, drain only via compatible leased worker; deploy known secure image with same schema contract. A disaster restore is separate from ordinary rollback and needs finance reconciliation. **Acceptance:** unsafe harness targets rejected before connection, independent repeatable tests, honest delivery states, crash/retry-safe jobs, functioning built container, approved SLO/restore evidence and no secrets in evidence. H03/H06/H07 required.

## 4. Migration and rollback discipline

1. **Discover:** authorized operator supplies a redacted installed catalog/role/policy manifest and real engine version. Review schema drift, overlaps, cross-patient document links, duplicate/open payments, stale offers and legacy false refund states. No production query was performed by this task.
2. **Expand:** additive schema changes, compatible enum readers and tracked SQL first; deploy code capable of reading both formats before writing new states. Never modify checksum history of already applied migrations. Do not blindly run the supplemental scripts repeatedly as a substitute for migration tracking.
3. **Reconcile:** approved repair batches with row snapshots, affected identifiers restricted to authorized operational records, deterministic idempotency and before/after counts. Clinical/financial/security meaning cannot be inferred from an old enum alone.
4. **Enforce/cut over:** constraints/grants/policies after rehearsal; pause affected writes for risky locking/collision cleanup; declare lock/statement timeout and abort conditions. CHECK/FK staged validation differs from exclusion/uniqueness. Switch roles/commands only when compatible and monitor denial/conflict/backlog/error rates.
5. **Contract later:** retain legacy read compatibility until rollback window and operational reconciliation complete. No early column/enum/history deletion.
6. **Rollback boundary:** rollback a binary only if compatible with committed schema/events. Otherwise disable affected feature and roll forward. Never drop privacy/integrity controls, un-revoke devices, fabricate refunds, delete clinical history or restore stale accounting merely to make an old build pass.

Acceptance requires rehearsal of interruption **between every stage**, not just a clean install. No migration SQL or implementation code is supplied as executable work in this plan.

## 5. Mandatory fixes versus optional enhancements

**Mandatory before relevant production capability:** RM01–RM13 controls or disabling the affected feature; installed integrity/least privilege, authoritative authorization/schedule, consistent existing MFA, honest money states, patient-data isolation, basic browser/resource defenses, safe tests, observable operations and rollback evidence.

**Optional, evidence-dependent:**

- **Redis:** not needed for transactional correctness or current record caching. Consider only if measured traffic exceeds a verified edge/Postgres quota/cache design; it introduces another availability/eviction/security boundary and cannot replace SQL constraints.
- **TOTP:** already implemented. Reuse and finish enforcement/recovery; no reason to add another TOTP service.
- **Enterprise OIDC/SAML SSO:** only if an institution requires managed identities, deprovisioning/conditional access or federated assurance. Requires actual IdP/protocol, subject mapping, lifecycle and account-linking tests; not a substitute for app roles/MFA/resource ownership. Not a release blocker absent that requirement.
- **Microservices:** unnecessary for these consistency defects. Keep domain boundaries and Postgres transactions; independent services would add distributed consistency/retry obligations.
- **Per-request Prisma RLS context or HttpOnly-only BFF:** justified only by stronger policy/threat requirements and a full redesign/test of pooling or browser auth behavior, not a one-line configuration change.
- **Public catalogue caching:** optional after correctness and workload measurement. Sensitive records/session responses stay out of shared caches; no blind Redis or private-record caching.

## 6. Human decisions/approvals required for implementation

| ID | Decision owner and required approval | Why implementation cannot silently choose |
|---|---|---|
| H01 | Identity/security + clinic operations: staff trust window, high-impact fresh AAL2, logout/reset revocation, factor recovery and emergency access | Changes assurance and access continuity; no blanket MFA bypass as recovery. |
| H02 | Clinical/operations: triage authority, duration/session/grid and timezone policy, cross-doctor/day limits, check-in scope/time, transfer consent, in-progress offboarding, note privacy | These affect care workflow and patient expectations, not just code mechanics. |
| H03 | Database/platform owner: authorized catalog/config access, restricted role/grant/RLS deployment, managed-role compatibility, extension/locking window, backup/restore and production rollout | May block existing APIs or writers; no production access/change is authorized here. |
| H04 | Finance/provider owner: net-charge/refund/late-payment/manual settlement rules, existing money reconciliation and any real provider financial operation | Irreversible financial effects require explicit authority and provider evidence. |
| H05 | Privacy/security: quarantine impact, scanner location/vendor/data residency, PDF serving/content policy and service permissions | Clinical documents cannot be sent to an unapproved processor. |
| H06 | Operations/security: body/query/rate budgets, degraded mode, SLO/RPO/RTO, performance target, deployment/rollback windows and blocking availability | Limits/outages must have an approved safe alternative for healthcare users. |
| H07 | Clinical/privacy/records/finance as applicable: legacy record repair, contact-field disclosure, retention/deletion and clinical revision semantics | Existing records may have legal/clinical/accounting significance; never auto-rewrite ambiguous history. |
| H08 | Optional enterprise sponsor: real IdP/protocol, SSO entitlement/deprovisioning/account linking and any BFF migration | Enterprise integration is a separate scoped enhancement with usability/cost implications. |

The concrete plan is ready for review. These approvals are identified for later implementation; no question/approval or production action was initiated during document creation.

