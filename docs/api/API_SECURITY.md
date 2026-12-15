# API security and error contract

[Complete routes](API_REFERENCE.md) · [actual access matrix](../security/ACCESS_CONTROL.md) · [findings](../security/SECURITY_AUDIT.md).

## Trust boundaries

Session-protected routes call Supabase getUser and load application status/roles through Prisma. Never trust a browser patientId/doctorId/role as identity authority. Cron keys, bootstrap key and provider signatures are separate authentication paths. Service methods rely partly on caller guards; internal calls require the same policy.

| Boundary | Source control | Current gap |
| --- | --- | --- |
| Patient bookings/waitlist/checkout | requirePatientContext + own patient lookup | Booking duration and triage priority are server-controlled; verify idempotency/replay behavior in route-level tests |
| Doctor own clinical work | requireDoctorContext + assigned appointment checks | General check-in lacks assignment; generic reads omit MFA |
| Operational/admin | requireRole, self/superadmin target checks in selected services | Inconsistent target-role and target MFA governance |
| Medical files | User guard + owner/assigned appointment doctor + signed URL | Staff MFA absent; existing storage config unverified |
| Stripe webhook | raw body constructEvent, server amounts/reference | Concurrent settlement/recovery unverified; real signature test absent |
| eSewa callback | HMAC and server status query | Invalid signature can mutate ledger; provider binding/paid fast path gaps |
| Jobs | requireCronSecret supports header or Bearer | Missing secret permitted outside production; state-changing GET aliases |
| Bootstrap | x-bootstrap-secret + existence lookup | Non-atomic, no audit, incomplete validation/provider recovery |

## Request/response behavior

Most write schemas use Zod; invalid parse returns400 with issues. Some routes type-assert JSON or cast enums. Malformed JSON, invalid UUIDs/enums and Prisma conflicts can reach generic500. Domain/authorization/booking errors map through [http.ts](../../src/server/http.ts) and [errors.ts](../../src/server/errors.ts). Request IDs/correlation are not systematically generated.

Returned payment/history/offer rows in appointment detail are broad; review least-data response projections before real use. Public doctor directory and detail endpoints omit email and license number; review whether the remaining clinical status and profile fields are appropriate for publication. Clinical/private note projections are deliberately restricted for patients, but need negative tests.

The enforced page CSP is generated per request in `proxy.ts` with a nonce for Next.js scripts. Nonce-based CSP requires dynamic rendering for pages that use it. Its source list allows the configured Supabase origin for auth and hosted images, Stripe's required script/frame/connect endpoints, and the eSewa checkout form destination. Add only exact provider/image origins when integrations change; development alone enables `unsafe-eval`.

No explicit CORS allow-list or origin/CSRF mutation middleware was found. This is a review gap, not proof of a demonstrated cross-site exploit. Test actual cookie SameSite/credential/browser behavior and provider callback exceptions. No application rate limiter or universally bounded input body strategy was found. Public calendar queries can fan out to60 days.

## Required verification

Use isolated identities/DB/provider test credentials. Exercise anonymous/INVITED/ACTIVE/SUSPENDED/DISABLED, each role, own/other patient, assigned/other doctor, aal1/aal2/trust-expired, malformed body/query, concurrency and replay. Assert both denied response and zero unauthorized writes/reads. RLS tests must use actual direct-data roles/grants separately from Prisma route tests.

Tasks RBAC-001/002/003, APT-001/002/003, PAY-002/003, DB-002, SEC-001/004, TEST-003 in the [tracker](../engineering/TASK_TRACKER.md).
