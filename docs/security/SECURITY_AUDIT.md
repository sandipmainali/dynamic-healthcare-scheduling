# Security findings and current disposition

The findings below were first recorded on 17 October 2026 against branch `v1`, commit `6e518ac`. Their original descriptions are preserved as the historical baseline. The current dispositions were reviewed against the local working tree and deployment evidence on 14 December 2026. A source fix is not a closed security finding until its relevant regression and operational checks are recorded.

This is an engineering assessment, not a penetration test, compliance certification, or legal determination. The original review did not exercise production identity, patient records, payment providers, or deployed settings. Current deployment evidence is stated separately where available.

## Current disposition: SEC-F01 to SEC-F06

| ID | Current disposition | Evidence and remaining closure work |
| --- | --- | --- |
| SEC-F01 | **Addressed in source; runtime evidence pending** | `requireUserContext` now applies the staff MFA policy. Re-run the protected-read matrix for each staff role, AAL state, and trusted-device state. |
| SEC-F02 | **Addressed in source; regression evidence pending** | Check-in verifies doctor assignment; unrelated appointments return not-found. Exercise denial and receptionist/admin paths. |
| SEC-F03 | **Addressed in patient booking schema/service; regression evidence pending** | Patient booking accepts only patient visit types and does not accept priority or duration. Duration is derived server-side; staff priority changes have a separate route. Check all booking and waitlist entry points. |
| SEC-F04 | **Addressed in booking service; database-backed evidence pending** | Booking checks doctor status, active schedule/grid, blocks, and waitlist-offer eligibility under the doctor lock and serialized transaction. Run boundary and concurrent booking cases against the intended integrity SQL. |
| SEC-F05 | **Owner- and payload-scoped in current source; regression evidence pending** | The booking route HMACs canonical booking fields and sorted document IDs with a server-only key; booking creation stores the fingerprint in the hold audit event and rejects a replay with a different fingerprint. A replay can reuse documents already attached to its own appointment. Add and run cross-patient, changed-payload, and same-payload/document replay cases before closure. |
| SEC-F06 | **Browser Data API boundary applied and catalog-checked; role tests pending** | The [data access model](DATA_ACCESS_MODEL.md) records deny-by-default RLS and zero browser-role table/sequence grants across public tables in staging and production on 14 December, plus an anonymous production request returning HTTP 401. Authenticated-role direct-data tests and Supabase Advisor review remain. |

### Current disposition: SEC-F09

The payment reconciliation finding remains open, but the expired-hold race is addressed in current source: appointment row locking, wall-clock expiry checks, and a conditional EXPIRED transition prevent late payment from restoring the clinical booking. Isolated payment/expiry race evidence is still pending.

The [project report](../PROJECT_STATUS_REPORT.md) provides a concise current summary. The table below records original finding wording at the October baseline; read it as historical context, not as an assertion that every item remains unchanged in source.

## Original finding register (17 October 2026)

Audit: 2026-10-17, v1 / 6e518ac. **Static source findings plus safe local checks; no exploit, penetration test, real identity/data/provider or deployed configuration inspection.** No compliance certification or HIPAA/GDPR/Nepal-specific legal determination is made.

“Confirmed source defect” means the implementation lacks/violates the stated control in code; exploitability and deployed impact may still require testing. “Conditional risk” depends on live grants/configuration/policy. Source evidence links name functions or endpoints; [task details](../engineering/TASK_TRACKER.md) define acceptance.

| ID | Severity | Finding / confidence | Evidence | Impact | Recommended fix / task |
| --- | --- | --- | --- | --- | --- |
| SEC-F01 | High | Confirmed source: staff MFA omitted on sensitive generic reads | [document view](../../app/api/v1/documents/[documentId]/view/route.ts), [appointment API](../../app/api/v1/appointments/[appointmentId]/route.ts), [clinic page](../../app/(clinic)/appointments/[appointmentId]/page.tsx), requireUserContext | aal1 staff may read authorized patient information despite second-factor policy | Apply central staff step-up; RBAC-001 |
| SEC-F02 | High | Confirmed source: any doctor can check in another doctor's visit | [check-in](../../app/api/v1/appointments/[appointmentId]/check-in/route.ts) role guard only | Unauthorized clinical queue mutation with known visit ID | Assignment check + matrix test; RBAC-002 |
| SEC-F03 | High | Confirmed source: patient controls clinical priority/duration/staff-only visit type | [schema](../../src/server/validation/appointment.ts), [booking](../../src/server/services/booking-service.ts), [waitlist](../../src/server/services/waitlist-service.ts) | Self EMERGENCY ranking and undersized reservations | Patient/staff-specific schemas and server-derived policy; APT-002 |
| SEC-F04 | High | Confirmed source: authoritative schedule/offer eligibility absent at insertion | BookingService.create vs [AvailabilityService](../../src/server/services/availability-service.ts) | Off-hours/grid and offered-slot bypass | Validate under shared doctor lock; APT-001 |
| SEC-F05 | High | Confirmed source: global idempotency replay is not owner/payload-scoped | BookingService.create requestId lookup before checks | Patient with another known request key receives reservation summary; request side effects may mismatch | Actor/hash replay binding; APT-003 |
| SEC-F06 | High | Conditional exposure: incomplete RLS and grant evidence | [Supabase SQL](../../supabase/migrations), [schema](../../prisma/schema.prisma) | Direct-data access to clinical/role/audit tables may bypass HTTP controls depending on grants | Enumerate/deny grants; test all roles/status/aal; DB-002 |
| SEC-F07 | High | Confirmed source: eSewa unauthenticated invalid callback mutates payment | [handleEsewaWebhook](../../src/server/services/payment-service.ts) | Known provider reference can be marked FAILED; settlement recovery blocked | Authenticate before mutation, bind provider; PAY-003 |
| SEC-F08 | High | Confirmed source: local refunds labeled settled without provider execution | BookingService.cancel; [decideTransfer](../../src/server/services/doctor-status-service.ts) | Incorrect financial records and patient refund claims | Refund intent + idempotent provider settlement/reconciliation; PAY-001 |
| SEC-F09 | High | Confirmed source gap: settlement/expiry lack atomic state claim | confirmPaidAppointment, markPendingPayment, expireHolds | Concurrent callbacks duplicate side effects; unswept expired hold may confirm | Shared locks/conditional transition and event ledger; PAY-002, APT-004 |
| SEC-F10 | High | Confirmed source: target MFA, resend/revoke governance gaps | [staff status](../../app/api/v1/admin/staff/[userId]/status/route.ts), [invite item](../../app/api/v1/admin/invitations/[id]/route.ts) | Activation without verified MFA; admin can act on privileged invitations | Shared actor/target policy; RBAC-003 |
| SEC-F11 | High | Confirmed source: bootstrap non-atomic and onboarding recovery absent | [bootstrap](../../app/api/v1/bootstrap/route.ts), [invitations](../../src/server/services/invitation-service.ts) | Multiple first-admin operations/partial privileged identity writes | Durable claim and reconciliation/audit; AUTH-002/003 |
| SEC-F12 | High | Confirmed source gap: password-reset trust revocation depends on browser | [reset page](../../app/reset-password/page.tsx), [trusted devices](../../src/server/auth/trusted-device.ts) | Existing trusted browser may outlive password change/recovery | Server security-version or identity-event invalidation; AUTH-004 |
| SEC-F13 | High | Conditional runtime risk: no app throttling/request-origin defense | [HTTP helpers](../../src/server/http.ts), API tree, middleware | Resource abuse; CSRF depends on cookie/origin/provider deployment behavior | Shared bounded limiter/body caps and tested origin/token policy; SEC-001 |
| SEC-F14 | High | Confirmed source: unsafe demo seed deletes data and prints password | [seed](../../prisma/seed.ts) | Data loss/credential log exposure if misused; no seed executed here | Restrict isolated demo use; remove sensitive output and add target guard in future code task; SEC-002, TEST-002 |
| SEC-F15 | Malware scanning intentionally disabled by owner request | Uploads enforce structural checks, bounded size, private-bucket policy, authorization, and short-lived downloads; new files are marked `NOT_SCANNED` and the UI warns users | [document service](../../src/server/services/medical-document-service.ts), [upload](../../app/api/v1/me/documents/route.ts) | Unscanned PDFs/images may contain malware or exploit parser vulnerabilities; clinician/user downloads increase exposure | Restore malware scanning before claiming files are malware-screened; restrict trust and monitor use |
| SEC-F16 | High | Confirmed source: clinical amendments overwrite finalized content | [note save](../../src/server/services/consultation-note-service.ts) | Previous clinical content not reconstructable; stale edits can overwrite | Immutable revisions/version checks; DOC-004 |
| SEC-F17 | Medium | Confirmed source: raw exception logs and incomplete audit | [jsonError](../../src/server/http.ts), health/storage catches, [AuditLog schema](../../prisma/schema.prisma) | Provider/DB exception details may expose metadata; no immutable incident trail | Redacted structured events, access auditing, restricted audit table; SEC-002 |
| SEC-F18 | Medium | Confirmed source: inconsistent validation and overbroad response projections | [availability](../../app/api/v1/doctors/[doctorId]/availability/route.ts), [recommendations](../../app/api/v1/recommendations/route.ts), appointment detail payments | Bad enums/dates yield500; authorized users receive raw provider ledger payload | Schema all boundaries, explicit minimal DTOs; SEC-004 |
| SEC-F19 | High | Conditional operational risk: no verified retention/recovery/privacy controls | [privacy](../../app/privacy/page.tsx), [runbook](../PRODUCTION_RUNBOOK.md) | Unproven encryption/retention claims and recoverability | Approved data policy + restore/rollback evidence; SEC-003, DEVOPS-003 |
| SEC-F20 | Medium | Unassessed dependency risk | [lockfile](../../package-lock.json), [CI](../../.github/workflows/ci-cd.yml) | Known-vulnerability status cannot be inferred from locked versions | Run registry audit/SCA in authorized network CI; record advisory applicability; DEVOPS-002 |

## Controls present, not certified complete

- Supabase getUser identity validation; local active-status/role checks; patient confirmed-email guard; many owner/assigned-doctor checks.
- MFA helpers and hashed bounded device trust; safe internal auth redirects; unit helper assertions pass.
- Parameterized Prisma queries and tagged doctor-lock SQL; no unsafe raw-query interpolation or dangerouslySetInnerHTML found in inspected application search.
- Stripe raw-body signature verification and settlement amount/currency/reference checks; eSewa HMAC and server status lookup, with callback mutation gaps above.
- Private-by-default medical bucket creation, byte signatures/size validation, short signed URLs and clinician-access audit.
- Generic error response and HSTS/frame deny/nosniff/referrer/permissions headers in [Next config](../../next.config.ts). No explicit CSP found.
- Private env files ignored; only template tracked. Supabase CLI cache filenames are tracked and need repository hygiene review; contents were excluded, so **no credential leak claim** is made.

React text rendering is a useful XSS defense; it does not establish safety of uploaded PDFs, external redirects/storage content, or a tested CSP. Cookie mutation CSRF was not demonstrated. No SQL injection exploit, secret scan of private files, dependency advisory scan, penetration test, or external compliance assessment was executed.

## Release recommendation

Do not introduce real patient/financial data until P0 authorization, booking, refund/settlement, RLS/privacy and recovery gates have evidence. This is a risk-based engineering recommendation grounded in identified code gaps, not a legal compliance determination. See [production readiness](../engineering/PRODUCTION_READINESS.md).
