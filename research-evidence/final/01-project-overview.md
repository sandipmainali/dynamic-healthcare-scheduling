# Project overview

**Evidence basis:** [package scope and classifications](README.md). Current snapshot is not an implemented remediation release.

## Purpose and problem domain

The application provides web interfaces and server workflows for finding doctors, generating advisory availability, requesting appointment holds, paying online or at reception, managing queues/waitlists and sharing consultation notes/documents. These purposes are demonstrated by actual handlers/services, not a claim of improved hospital outcomes: [app/api/v1/appointments/route.ts:14–67](../../app/api/v1/appointments/route.ts#L14-L67), [src/server/services/availability-service.ts:32–120](../../src/server/services/availability-service.ts#L32-L120), [src/server/services/reception-service.ts:14–99](../../src/server/services/reception-service.ts#L14-L99), [src/server/services/consultation-note-service.ts:26–127](../../src/server/services/consultation-note-service.ts#L26-L127).

The domain problem is coordination of clinician time, patient requests, reservations and payment/attendance states. The implemented approach is interval scheduling with effective recurring sessions, holds, deterministic duration estimation, workflow states and database integrity definitions. Reduced waiting time, fairness, satisfaction and efficiency are **research hypotheses**, not measured results.

## Intended users

| Actor | IMPLEMENTED scope / evidence | Boundary |
|---|---|---|
| Anonymous visitor | Public active departments/doctors, availability and recommendations: [app/api/v1/departments/route.ts:6–17](../../app/api/v1/departments/route.ts#L6-L17), [app/api/v1/doctors/route.ts:7–51](../../app/api/v1/doctors/route.ts#L7-L51) | Public projection/privacy still needs review; no proof of real visitors. |
| Patient | Own bookings, payment initiation, cancellation/attendance, waitlist, profile, documents and finalized note projection: [src/server/auth/require-user.ts:61–78](../../src/server/auth/require-user.ts#L61-L78), [src/server/services/consultation-note-service.ts:111–127](../../src/server/services/consultation-note-service.ts#L111-L127) | ACTIVE + patient profile/role + email verification for patient guard; replay/attachment gap remains. |
| Doctor | Own schedule/duration/status/photo; assigned clinical appointments/notes: [src/server/auth/require-user.ts:81–87](../../src/server/auth/require-user.ts#L81-L87), [app/api/v1/me/doctor/appointments/[appointmentId]/note/route.ts:10–39](../../app/api/v1/me/doctor/appointments/[appointmentId]/note/route.ts#L10-L39) | Existing MFA gate on doctor guard; basic sensitive reads have exceptions. |
| Receptionist | Queue, walk-in, received cash and check-in: [app/api/v1/reception/queue/route.ts:9–36](../../app/api/v1/reception/queue/route.ts#L9-L36), [app/api/v1/reception/cash/route.ts:10–22](../../app/api/v1/reception/cash/route.ts#L10-L22) | Role and MFA, not an unqualified grant to clinical documents/notes. |
| Admin / superadmin | Departments/fees/doctors/invitations/staff access/branding: [app/api/v1/admin/fees/route.ts:33–111](../../app/api/v1/admin/fees/route.ts#L33-L111), [app/api/v1/admin/staff/[userId]/status/route.ts:10–52](../../app/api/v1/admin/staff/[userId]/status/route.ts#L10-L52) | Superadmin hierarchy exists for selected operations, but is inconsistent on invitation resend/revoke. |

Roles are stored through UserRole/Role; no separate generic STAFF or tenant model is evidenced ([prisma/schema.prisma:197–216](../../prisma/schema.prisma#L197-L216)). These are intended actor categories, not demographic/user-study participants.

## Scope and working boundaries

**IMPLEMENTED / PARTIAL:** App Router interfaces, server-side password identity and TOTP integration, relational clinical scheduling, Stripe/eSewa/cash paths, appointment history, in-app notifications, private document handling and administrative workflows. See requirements and security files for each qualification.

**ABSENT as application integrations:** enterprise OIDC/SAML SSO, OAuth/Google login, recovery-code workflow, document malware scanner, actual provider-refund executor, video conferencing, trained duration model and externally dispatched SMS/email reminders in the outbox processor. Provider-generated account emails are separate from the application's reminder processor. Evidence: [src/components/auth-form.tsx:71–110](../../src/components/auth-form.tsx#L71-L110), [src/components/auth/mfa-flow.tsx:55–95](../../src/components/auth/mfa-flow.tsx#L55-L95), [src/server/services/medical-document-service.ts:178–190](../../src/server/services/medical-document-service.ts#L178-L190), [src/server/services/outbox-service.ts:10–36](../../src/server/services/outbox-service.ts#L10-L36), [src/server/services/booking-service.ts:412–428](../../src/server/services/booking-service.ts#L412-L428); negative source searches documented in the original audit/remediation review.

**UNKNOWN:** actual deployed topology, active service configuration, installed constraints/RLS/grants, backup/restore, current successful tests, real use and clinical/regulatory outcomes.

## Academic framing

A defensible project description is “a source-implemented web healthcare scheduling prototype with unverified operational controls and identified integrity/security limitations.” It is not yet defensible to call it production-ready, universally MFA-protected, double-booking-proof, refund-complete or clinically validated.

System evaluation should separate functional correctness, authorization/data protection, concurrent-state integrity, usability/accessibility and performance. [Performance protocol](09-performance-evaluation.md) and [test evidence](08-testing-and-quality.md) describe missing measurements rather than substituting claims.

## Development-history boundary

Git shows scheduling/reception work, research documents and the current document-security commit; [history ledger](08-testing-and-quality.md) records dates/subjects. A commit subject is evidence of recorded intent/history, not proof that every claimed fix passed. The later RM01–RM13 proposals remain **PLANNED**, including the proposed test-isolation first group.

