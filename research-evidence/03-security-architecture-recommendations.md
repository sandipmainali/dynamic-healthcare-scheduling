# Security architecture recommendations

**Date/checkpoint:** 2026-10-31, commit `639fe3a8333569bca56e53c2499cd475785f61e8`. **Status:** proposed architecture; not implemented, deployed or runtime-verified. [Remediation specifications, rollout and approvals](02-production-remediation-plan.md) define RM01–RM13/H01–H08; [acceptance tests](04-test-acceptance-criteria.md) define evidence gates.

## 1. Preserve the architecture and make its boundaries explicit

The existing system uses Next server components/HTTP handlers, shared server services, a Prisma Pg connection and Supabase browser/server Auth, not separate backend microservices. Evidence: [app/api/v1/appointments/route.ts:30–61](../app/api/v1/appointments/route.ts#L30-L61), [src/server/db.ts:1–15](../src/server/db.ts#L1-L15), [src/lib/supabase/browser.ts:1–8](../src/lib/supabase/browser.ts#L1-L8). Keep these deployment units. The immediate problem is inconsistent authority and transaction boundaries, not insufficient service count.

The target below is a **proposal**. Each new guard, role, durable record and processor must pass tests before it can be described as an implemented control.

```mermaid
flowchart LR
  B["Browser: untrusted fields and identifiers"] --> H["Next HTTP / rendering boundary"]
  H --> G["Verified actor + action/resource policy"]
  G --> C["Shared domain command / query service"]
  C --> T["Short Prisma transactions"]
  T --> PG["PostgreSQL: integrity + restricted roles"]
  H --> A["Supabase Auth: existing password/TOTP"]
  C --> F["Private file quarantine / signed approved access"]
  F --> W["Isolated content processor"]
  PG --> D["Durable refund/event/job records"]
  D --> X["Leased reconciliation / dispatch worker"]
  X --> P["Approved sandbox/production payment provider"]
  P --> V["Signature-verified callback boundary"]
  V --> D
  H --> O["Redacted logs / audit / monitoring"]
```

There is no need for Kafka, a distributed transaction coordinator, a new identity vendor or Redis to implement this design. A worker can be another process/command from the same repository using the same PostgreSQL, independently permissioned where practical.

## 2. Request and authorization contract — mandatory

Use one request-scoped actor context derived from provider-verified identity plus current application status/role/profile. Current guards already do much of this ([src/server/auth/require-user.ts:14–98](../src/server/auth/require-user.ts#L14-L98)); preserve those checks. Pass the verified actor to command services rather than accepting actor/patient/doctor identity from request JSON.

For every operation:

1. Bound body/query work before expensive parsing; validate with operation-specific Zod schemas.
2. Apply the correct caller protocol: browser-cookie mutation origin/CSRF policy; signed provider callback; authenticated cron; or truly public bounded catalogue read.
3. Authenticate and check account eligibility, role, assurance/trust and resource relationship. A page layout or hidden button is not proof an HTTP operation is allowed.
4. Read through an ownership/assignment-scoped query where possible, then revalidate required mutable relationships within the command transaction.
5. Execute business invariants and persist resulting audit/work atomically. Return a minimal DTO and stable error code with private response policy where applicable.

Define permissions by **action**, not broad “is staff”: patient own booking/documents; assigned clinician clinical work; receptionist approved scheduling/cash actions; admin catalogue/staff management; superadmin elevated identity administration. Doctor check-in of another doctor's patient requires H02, not assumption from the current broad role list. Clinical content access is separate from scheduling access and staff directory access.

H01 must define whether the existing trusted device is enough for routine staff access and which privileged actions require fresh AAL2. Existing `isMfaSatisfied` accepts either ([src/server/auth/mfa.ts:31–56](../src/server/auth/mfa.ts#L31-L56)). Do not claim a trusted-device AAL1 session has provider AAL2, or accept client-supplied factor/role claims.

Proposed errors: 401 unauthenticated; 403 insufficient role/assurance; 404 for inaccessible resource without existence disclosure; 400 malformed/schema input; 422 recognized but invalid business input; 409 replay/version/slot/state conflict; 429 rate limit; 503 required dependency unavailable. Fix consumers/tests when contracts change; do not expose SQL/provider payloads.

## 3. PostgreSQL/Supabase access model — mandatory boundary, optional deeper isolation

### Recommended first implementation: server-mediated clinical data

| Identity | Proposed authority | Important limitation |
|---|---|---|
| Schema owner / migration executor | Own/change schema, policies and audited functions through controlled deployment | Never the web runtime credential. Protect backups and migration credentials separately. |
| Application runtime login | Non-owner, no role/database creation, no superuser/BYPASSRLS; minimum table/sequence/function rights and explicit necessary service policies | It serves many patients. Its RLS policy is not per-patient authorization; application guards still enforce that. |
| Supabase anon/authenticated client roles | No direct sensitive/internal table access by default; allow only specifically justified public/own access | Test effective table/column/schema/function grants and future-object defaults, not just policy text. |
| Auth trigger / narrow admin-storage capability | Only required account bootstrap or private object operations, with reviewed function/service credentials | Preserve managed Auth/Storage dependencies; never expose service-role credentials or unrestricted privileged functions to browsers. |
| Evaluation/maintenance identities | Isolated projects, narrow temporary privileges and verified targets | Never reuse production credentials for testing or scripts. |

RLS is additional to ordinary grants, and owner/BYPASSRLS behavior matters; enabling it alone does not establish the effective boundary. [PostgreSQL RLS](https://www.postgresql.org/docs/current/ddl-rowsecurity.html), [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security), [database roles](https://supabase.com/docs/guides/database/postgres/roles). Source lacks live role evidence; do not infer ownership from a SQL comment.

Protect all sensitive exposed relations, including role membership, notes, document metadata, waitlist, payments, audit, devices and settings. Prefer revoking unnecessary Data API paths over duplicating complicated authorization in two protocols. If direct access is retained, policies must check approved ownership, ACTIVE eligibility and staff AAL requirements, use minimal columns and safe helper privileges. Supabase Data API cannot consult the app's trusted-device cookie; either require provider AAL2 on direct staff paths or keep them server-only. This is a real cross-layer policy decision.

Review SECURITY DEFINER functions with a restricted owner, safe fixed search_path/qualified objects, no untrusted schema creation and deliberately limited EXECUTE rights. Signup must continue to grant only the intended patient role; the existing latest function does not grant arbitrary staff metadata ([supabase/migrations/20260914220000_auth_signup_prerequisites.sql:19–53](../supabase/migrations/20260914220000_auth_signup_prerequisites.sql#L19-L53)).

### Optional stronger model

Per-request end-user RLS for Prisma requires a verified actor mapped into **transaction-local** context, every query on the same transaction connection, explicit policies, and tests after commit/rollback/retry/connection reuse. No request may select its own arbitrary user context; pooled session-level SET state must not leak. It is a substantial defense-in-depth project, not a way to fix missing HTTP guards by adding `auth.uid()` to a shared connection. Consider only after first-boundary tests and an institutional threat requirement.

Do not run blanket FORCE RLS, revoke Supabase managed privileges, move schemas or change all connection settings without inventory and H03 rehearsal.

## 4. Authoritative commands and integrity

| Invariant | Primary authority / proposed enforcement |
|---|---|
| A caller can only use their own idempotency outcome | Verified actor/operation/body binding before replay return; existing global key may remain and cross-subject reuse yields generic conflict. |
| A document belongs to the booking patient | Transactional checks/locks plus compatible composite FK where chosen; update count must match exact eligible selection. |
| No overlapping protected appointment interval for one doctor | Existing half-open GiST exclusion installed through tracked SQL; direct test SQL must fail too. Not just unique start time or availability UI. |
| Time fits approved sessions, membership/status/department and visit duration | Shared policy evaluated on current data inside command transaction; serialized with schedule/status changes. Ordinary CHECK cannot reference and maintain arbitrary cross-table schedule truth. |
| State/history/queue remain consistent | Expected state/version, shared lock protocol and one transaction; SQL transition trigger aligned with app commands. |
| No unintended duplicate charge/refund | Serialized intent/refund aggregate and durable provider idempotency/reconciliation. Preserve unexpected financial facts; uniqueness must not erase them. |
| Clinical update has no silent overwrite | Expected version and immutable correction revision with author/time/reason. |
| Expired holds do not reserve forever | Explicit observed-time transition job and command validation; do not use volatile wall-clock time in partial exclusion predicates. |

The current half-open same-doctor constraint includes COMPLETED and excludes CANCELLED/NO_SHOW/RESCHEDULED/EXPIRED ([prisma/sql/postgres_integrity.sql:47–54](../prisma/sql/postgres_integrity.sql#L47-L54)). Retain its exact meaning until H02 approves changes. It does not prohibit a patient seeing two different doctors at overlapping times. Do not add that restriction, a one-per-day unique rule or one-primary-department constraint without policy/data review.

**Proposed locking discipline:** discover candidate source/target identifiers, then in transaction lock doctor rows in sorted UUID order before affected appointment rows, followed by a documented consistent order for patient/quota, intent/payment and document rows. Re-read assignment/version/eligibility after locking; if discovery is stale, abort/restart before writes. A transfer may require two doctor locks. Avoid a helper silently acquiring an earlier-category lock after a later one. Publish the complete resource order and verify all writers: booking, waitlist, schedule, status/offboarding, transfer, cancel, expiry, cash, webhook and consultation. This is a design rule to test, not a proof that implicit FK locks cannot deadlock.

Retry the entire pure transaction for recognized transient conflicts, with a finite budget/jitter/timeouts. Never retry provider charges, sends or file operations inside that transaction. [PostgreSQL isolation guidance](https://www.postgresql.org/docs/16/transaction-iso.html) explains why Serializable callers must handle serialization failures. Confirm Prisma 7 adapter error shapes locally; do not copy newer major-version APIs into this repository.

Cross-table safety belongs in coherent commands and selective constraints, not a generalized database “business engine.” Preserve fee/event snapshots when they represent historical facts. Repeated doctor/patient fields and JSON require defined semantics, not automatic normalization surgery.

## 5. Financial events and external work

Use separate concepts for clinical reservation, financial intent, individual provider attempt/charge, verified event and refund outcome. Keep Payment rows for real attempts; new durable records should be only those needed to express uncertainty and recovery.

A short transaction reserves an eligible intent/attempt and stable external idempotency key. Provider call occurs outside it. A second transaction records the response or leaves a recoverable unknown outcome. Retrying creation must reuse the same external operation; reconciliation queries authoritative provider state. Authenticated duplicate events are harmless; invalid signatures cannot mark a pending attempt FAILED. Verify required signed fields, provider/type, amount/currency and stored references before financial mutation.

A successful provider charge after clinical expiry/cancellation is still money received; record it and request approved refund/review without reopening a taken slot. Conversely, money receipt alone must not manufacture CONFIRMED from an arbitrary current appointment state. Cancellation may commit together with a **refund request**, never with an invented external success. Extra charges are exceptions to reconcile, not records to reject/drop for cosmetic one-charge consistency. Stripe documents [idempotency behavior](https://docs.stripe.com/api/idempotent_requests) and [duplicate webhook delivery](https://docs.stripe.com/webhooks).

The existing OutboxMessage requires a unique Notification FK ([prisma/schema.prisma:579–594](../prisma/schema.prisma#L579-L594)); do not force refund/payment work into this notification-only schema. A narrow refund request/event work relation or appropriate additive generalization is enough. Short lease claims in Postgres, external work outside locks, ownership-checked acknowledgement, idempotent consumers and visible dead-letter review are sufficient initially. “Exactly once” end-to-end delivery is not promised.

Cash remains due until an authorized employee records actual receipt; a browser selection never records cash received. Refund/cash reconciliation and changed transfer fees need finance policy and audit, not UI-only consent.

## 6. Browser, session and patient-data protection

**Session handling:** retain request-scoped SDK clients and tested refresh flow. Existing device cookie is HttpOnly/Secure-in-production/SameSite=Lax ([src/server/auth/trusted-device.ts:22–28](../src/server/auth/trusted-device.ts#L22-L28)); auth SDK cookie handling is a different mechanism. The browser SDK needs tokens, so blindly making every auth cookie HttpOnly can break it. [Supabase's SSR guide](https://supabase.com/docs/guides/auth/server-side/advanced-guide) documents this distinction. Enforce/verify HTTPS, appropriate Secure/SameSite/domain/path and no token logging. An HttpOnly-only BFF would require moving browser Auth responsibilities server-side and a separate migration/CSRF design; optional H08.

**Revocation:** app ACTIVE/resource policy provides immediate request denial; validate provider refresh-session revocation/ban behavior and residual access-token validity. Do not promise instantaneous provider JWT invalidation from a signOut call. Revoke trust on approved reset/disable/logout events and ensure factor recovery cannot silently lower assurance. Existing TOTP is retained; provider code-window/replay/throttle and factor storage are verified in a test tenant, not reimplemented from scratch. [Supabase MFA](https://supabase.com/docs/guides/auth/auth-mfa).

**CSRF/CORS:** exact configured origins, trusted proxy provenance and Fetch Metadata/token policy for browser cookie mutations. SameSite is defense in depth; same-site sibling origins are not automatically trusted. Multipart requests require coverage. Explicit exemptions are authenticated signed callback/cron protocols; allow neither wildcard credentialed CORS nor a generic exemption for every public route. [OWASP CSRF](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html).

**CSP/encoding:** preserve React text rendering and parameterized Prisma SQL. No confirmed unsafe sink was found; absence of CSP is a risk multiplier, not a proven XSS exploit. Begin measured report-only CSP, then enforce exact allowed script/frame/connect/form/image origins. Use Next-compatible nonces or appropriate static hashes; never static reused nonces or broad production unsafe-eval as an easy fix. Local Next guide notes nonce-driven rendering requirements ([node_modules/next/dist/docs/01-app/02-guides/content-security-policy.md:24–42](../node_modules/next/dist/docs/01-app/02-guides/content-security-policy.md#L24-L42)). Test TOTP QR, CSS, Stripe Elements and eSewa form-action. [OWASP CSP guidance](https://cheatsheetseries.owasp.org/cheatsheets/Content_Security_Policy_Cheat_Sheet.html).

**Files:** private immutable object identity, quarantine, isolated decode/scan, exact approved-object release, short signed access after identity/assignment/MFA. Do not claim antivirus guarantees safety. Deletion/retention and existing unscanned files require H05/H07. Avoid externally processing clinical content without approved privacy terms.

**Response/cache isolation:** propagate installed SDK header argument as well as cookies; private,no-store for all sensitive/session-setting responses, including errors and redirects. Bypass shared caches for any authenticated/session-setting response; configure actual CDN behavior, not only origin headers. No patient/clinical/payment/session shared record cache. A public catalogue cache may be added only on a deliberate cookie-free/auth-refresh-free path or safe bypass, with bounded TTL and mutation invalidation. Availability remains advisory with authoritative commit checks. Polling/revalidatePath are not financial or concurrency guarantees. Never store JWTs in public cache keys.

**Rate/resource protection:** verified edge/provider controls first; account/action quotas and atomic shared counters where needed. Bound request bytes, date ranges/query fan-out, concurrent processing, file pixels and provider duration. Count authenticated identity and trusted proxy IP appropriately; don't trust spoofed forwarded headers or log medical content. Postgres counters may suffice at present volumes; measure overhead. In-memory limiters alone fail across replicas; Redis is optional only with measured requirements.

## 7. Optional enterprise identity and other technology decisions

| Technology | Mandatory now? | Justification / dependency |
|---|---|---|
| Existing Supabase TOTP | Complete its coverage/lifecycle | Already present; replacing it adds migration risk without addressing missing guards. |
| OIDC/SAML enterprise SSO | No, unless institution requires it | A real IdP, stable external subject mapping, signed/validated protocol flow, deprovisioning and reviewed role mapping are prerequisites. No automatic high-role grant or account linking solely by email domain. Supabase documents actual [SAML SSO setup](https://supabase.com/docs/guides/auth/enterprise-sso/auth-sso-saml); current password Auth is not that integration. |
| Redis | No | Neither overlap protection nor safe idempotency requires it. Optional shared quota/public caching only after measured capacity/edge limitations; account for outage/eviction and privacy. |
| Microservices | No | Current workflows benefit from one database transaction. Add independent services only for measured deployment/team boundaries, not to repair broken atomicity. |
| New ORM/framework major version | No | Target installed versions and their local docs/types. Upgrade separately with its own compatibility/advisory evidence. |
| Full event sourcing / generic policy engine | No | Narrow command policies, note revisions and payment events solve identified requirements with less operational burden. |

## 8. Operations, accountability and safe failure

Platform capabilities must be evidenced: least privilege, transport encryption, network restrictions, storage bucket policies, backup retention/PITR and restoration are not assured by product names. Logging must omit credentials, token/QR secrets, medical content and full provider payloads; correlate action/result/request and appropriately restricted entity identifiers instead. Database runtime should not mutate/delete audit history through routine application paths; audit retention/export access requires H07.

When policy/dependency cannot be verified, deny the sensitive mutation or place it in an explicit pending/review state. Provide approved operational continuity for urgent care rather than bypassing identity or recording fictitious confirmation/refund. A payment already issued must continue to be safely reconciled while new checkout is disabled.

Release only with safe schema/application compatibility, observable hold/payment/refund/job backlog, tested restricted credentials, private cache/cookie evidence, supported recovery and agreed performance/recovery targets. Rollback retains integrity/privacy/finance/clinical history, disables unsafe features when necessary and uses forward repair if an old binary is incompatible.

External primary references above were consulted on 2026-10-31; they support design principles, not evidence of this application's deployment. PostgreSQL migration examples must be checked against the actual deployed version; CI currently names PostgreSQL 16. Unknown configuration and incomplete tests remain release evidence gaps, not silently accepted controls.

