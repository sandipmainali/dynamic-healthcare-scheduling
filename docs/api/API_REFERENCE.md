# API reference

Baseline 2026-10-17, v1 / 6e518ac. Static source inventory: **67 v1 route files / 93 exported HTTP method handlers**, plus GET /auth/callback. GET job aliases count as handlers. Framework-generated HEAD/OPTIONS behavior is not counted. No HTTP check was executed. All implementation/runtime statuses are IMPLEMENTED — UNVERIFIED or IN PROGRESS as recorded in [module audits](../README.md#modules).

## Conventions

Application sessions use Supabase cookies, not a custom bearer API. Patient guard means active User + PATIENT/profile + confirmed email. Doctor guard means active DOCTOR/profile + MFA (except explicitly allowed invited profile flows). Role guard adds staff MFA. Generic User guard does not. Staff MFA accepts fresh aal2 TOTP or valid device trust. Jobs use x-cron-secret or Authorization Bearer; production with absent secret returns 503, development with absent secret permits calls.

Successful responses are endpoint-specific JSON, not a common data envelope. Standard ApiError responses are {error, code}; validation often adds issues. Unhandled JSON/Prisma/provider errors become generic 500 via jsonError; bootstrap does not use that wrapper. Defaults: 200; creation often 201; some DELETE handlers 204. Follow linked handler for exact fields/statuses. No claim of OpenAPI-generated contracts is made.

## Endpoint inventory

Rows describe guard/validation evidence in the exported method and its local/shared authorization helper, not a security certification. Field/path validation may be incomplete. Object policies and exceptions are detailed in [API security](API_SECURITY.md).

| Method | Endpoint | Purpose | Authentication | Authorization | Validation | Implementation |
| --- | --- | --- | --- | --- | --- | --- |
| GET | /api/v1/admin/branding | Read/update text/upload/reset login branding | Supabase session | ADMIN or SUPERADMIN; staff MFA; per-target restrictions vary | Path/query/file checks in source; no body schema | [source](../../app/api/v1/admin/branding/route.ts) |
| PUT | /api/v1/admin/branding | Read/update text/upload/reset login branding | Supabase session | ADMIN or SUPERADMIN; staff MFA; per-target restrictions vary | loginBrandingTextSchema | [source](../../app/api/v1/admin/branding/route.ts) |
| POST | /api/v1/admin/branding | Read/update text/upload/reset login branding | Supabase session | ADMIN or SUPERADMIN; staff MFA; per-target restrictions vary | multipart file + service size/signature checks | [source](../../app/api/v1/admin/branding/route.ts) |
| DELETE | /api/v1/admin/branding | Read/update text/upload/reset login branding | Supabase session | ADMIN or SUPERADMIN; staff MFA; per-target restrictions vary | Path/query/file checks in source; no body schema | [source](../../app/api/v1/admin/branding/route.ts) |
| PATCH | /api/v1/admin/departments/[departmentId] | Update/soft-deactivate department | Supabase session | [ADMIN, SUPERADMIN]; staff MFA; per-target restrictions vary | departmentUpdateSchema | [source](../../app/api/v1/admin/departments/[departmentId]/route.ts) |
| GET | /api/v1/admin/departments | Read/create departments | Supabase session | [ADMIN, SUPERADMIN]; staff MFA; per-target restrictions vary | Path/query/file checks in source; no body schema | [source](../../app/api/v1/admin/departments/route.ts) |
| POST | /api/v1/admin/departments | Read/create departments | Supabase session | [ADMIN, SUPERADMIN]; staff MFA; per-target restrictions vary | departmentCreateSchema | [source](../../app/api/v1/admin/departments/route.ts) |
| DELETE | /api/v1/admin/doctors/[doctorId]/departments/[departmentId] | Unassign clinician department | Supabase session | [ADMIN, SUPERADMIN]; staff MFA; per-target restrictions vary | Path/query/file checks in source; no body schema | [source](../../app/api/v1/admin/doctors/[doctorId]/departments/[departmentId]/route.ts) |
| PATCH | /api/v1/admin/doctors/[doctorId] | Deactivate/reactivate clinician access | Supabase session | [ADMIN, SUPERADMIN]; staff MFA; per-target restrictions vary | doctorAccessSchema | [source](../../app/api/v1/admin/doctors/[doctorId]/route.ts) |
| GET | /api/v1/admin/doctors | List/provision clinicians via Auth invite | Supabase session | [SUPERADMIN, ADMIN]; staff MFA; per-target restrictions vary | Path/query/file checks in source; no body schema | [source](../../app/api/v1/admin/doctors/route.ts) |
| POST | /api/v1/admin/doctors | List/provision clinicians via Auth invite | Supabase session | [SUPERADMIN, ADMIN]; staff MFA; per-target restrictions vary | createDoctorSchema | [source](../../app/api/v1/admin/doctors/route.ts) |
| DELETE | /api/v1/admin/fees/[feeId] | Remove doctor fee override | Supabase session | [ADMIN, SUPERADMIN]; staff MFA; per-target restrictions vary | Path/query/file checks in source; no body schema | [source](../../app/api/v1/admin/fees/[feeId]/route.ts) |
| POST | /api/v1/admin/fees | Create/update effective-dated fee | Supabase session | [ADMIN, SUPERADMIN]; staff MFA; per-target restrictions vary | feeSchema | [source](../../app/api/v1/admin/fees/route.ts) |
| POST | /api/v1/admin/invitations/[id] | Resend/revoke pending invitation | Supabase session | [ADMIN, SUPERADMIN]; staff MFA; per-target restrictions vary | Path/query/file checks in source; no body schema | [source](../../app/api/v1/admin/invitations/[id]/route.ts) |
| DELETE | /api/v1/admin/invitations/[id] | Resend/revoke pending invitation | Supabase session | [ADMIN, SUPERADMIN]; staff MFA; per-target restrictions vary | Path/query/file checks in source; no body schema | [source](../../app/api/v1/admin/invitations/[id]/route.ts) |
| GET | /api/v1/admin/invitations | List/send staff invitations | Supabase session | [ADMIN, SUPERADMIN]; staff MFA; per-target restrictions vary | Path/query/file checks in source; no body schema | [source](../../app/api/v1/admin/invitations/route.ts) |
| POST | /api/v1/admin/invitations | List/send staff invitations | Supabase session | [ADMIN, SUPERADMIN]; staff MFA; per-target restrictions vary | Raw JSON/type assertion; explicit checks only | [source](../../app/api/v1/admin/invitations/route.ts) |
| PATCH | /api/v1/admin/staff/[userId]/status | Activate/suspend/disable and optionally assign doctor department | Supabase session | [ADMIN, SUPERADMIN]; staff MFA; per-target restrictions vary | Raw JSON/type assertion; explicit checks only | [source](../../app/api/v1/admin/staff/[userId]/status/route.ts) |
| GET | /api/v1/admin/staff | Read staff review data | Supabase session | [ADMIN, SUPERADMIN]; staff MFA; per-target restrictions vary | Path/query/file checks in source; no body schema | [source](../../app/api/v1/admin/staff/route.ts) |
| POST | /api/v1/appointments/[appointmentId]/cancel | Cancel own visit and attempt waitlist promotion | Supabase session | verified patient; own patient scope | cancelBodySchema | [source](../../app/api/v1/appointments/[appointmentId]/cancel/route.ts) |
| POST | /api/v1/appointments/[appointmentId]/check-in | Staff check-in and queue arrival | Supabase session | [RECEPTIONIST, ADMIN, SUPERADMIN, DOCTOR]; staff MFA; per-target restrictions vary | Path/query/file checks in source; no body schema | [source](../../app/api/v1/appointments/[appointmentId]/check-in/route.ts) |
| POST | /api/v1/appointments/[appointmentId]/confirm-attendance | Confirm or decline attendance | Supabase session | verified patient; own patient scope | attendanceSchema | [source](../../app/api/v1/appointments/[appointmentId]/confirm-attendance/route.ts) |
| GET | /api/v1/appointments/[appointmentId] | Appointment detail and financial/history/offer data | Supabase session | active User (INVITED allowed where stated); NO staff MFA; owner/assigned doctor/admin/reception | Path/query/file checks in source; no body schema | [source](../../app/api/v1/appointments/[appointmentId]/route.ts) |
| POST | /api/v1/appointments/[appointmentId]/transfer | Decide transfer/refund/reschedule offer | Supabase session | verified patient; own patient scope | transferDecisionSchema | [source](../../app/api/v1/appointments/[appointmentId]/transfer/route.ts) |
| GET | /api/v1/appointments | Own cursor list / temporary booking hold | Supabase session | verified patient; own patient scope | Path/query/file checks in source; no body schema | [source](../../app/api/v1/appointments/route.ts) |
| POST | /api/v1/appointments | Own cursor list / temporary booking hold | Supabase session | verified patient; own patient scope | createAppointmentSchema | [source](../../app/api/v1/appointments/route.ts) |
| GET | /api/v1/auth/mfa-status | Read session/device MFA satisfaction | Supabase session | getMfaState identity lookup; POST trust requires fresh aal2 | Path/query/file checks in source; no body schema | [source](../../app/api/v1/auth/mfa-status/route.ts) |
| POST | /api/v1/auth/trusted-device | Issue or revoke own device trust | Supabase session | getMfaState identity lookup; POST trust requires fresh aal2 | Path/query/file checks in source; no body schema | [source](../../app/api/v1/auth/trusted-device/route.ts) |
| DELETE | /api/v1/auth/trusted-device | Issue or revoke own device trust | Supabase session | getMfaState identity lookup; POST trust requires fresh aal2 | Path/query/file checks in source; no body schema | [source](../../app/api/v1/auth/trusted-device/route.ts) |
| POST | /api/v1/bootstrap | First-superadmin provisioning | x-bootstrap-secret | first SUPERADMIN existence check | Raw JSON/type assertion; explicit checks only | [source](../../app/api/v1/bootstrap/route.ts) |
| GET | /api/v1/departments | Active department discovery | None | public discovery/readiness | Path/query/file checks in source; no body schema | [source](../../app/api/v1/departments/route.ts) |
| GET | /api/v1/doctors/[doctorId]/availability/calendar | Multi-day availability summary | None | public discovery/readiness | Path/query/file checks in source; no body schema | [source](../../app/api/v1/doctors/[doctorId]/availability/calendar/route.ts) |
| GET | /api/v1/doctors/[doctorId]/availability | Live slot candidates | None | public discovery/readiness | Path/query/file checks in source; no body schema | [source](../../app/api/v1/doctors/[doctorId]/availability/route.ts) |
| GET | /api/v1/doctors/[doctorId] | Clinician profile/departments/fee rows | None | public discovery/readiness | Path/query/file checks in source; no body schema | [source](../../app/api/v1/doctors/[doctorId]/route.ts) |
| GET | /api/v1/doctors/[doctorId]/status | Preview/change clinical status window | Supabase session | own Doctor + MFA OR reception/admin/superadmin + MFA | Path/query/file checks in source; no body schema | [source](../../app/api/v1/doctors/[doctorId]/status/route.ts) |
| PATCH | /api/v1/doctors/[doctorId]/status | Preview/change clinical status window | Supabase session | own Doctor + MFA OR reception/admin/superadmin + MFA | doctorStatusSchema | [source](../../app/api/v1/doctors/[doctorId]/status/route.ts) |
| GET | /api/v1/doctors | Active clinician discovery (includes contact/status) | None | public discovery/readiness | Path/query/file checks in source; no body schema | [source](../../app/api/v1/doctors/route.ts) |
| GET | /api/v1/documents/[documentId]/view | Authorized signed medical-file redirect | Supabase session | active User; owner patient or linked assigned doctor; NO staff MFA | Path/query/file checks in source; no body schema | [source](../../app/api/v1/documents/[documentId]/view/route.ts) |
| GET | /api/v1/health/live | Process liveness | None | public discovery/readiness | Path/query/file checks in source; no body schema | [source](../../app/api/v1/health/live/route.ts) |
| GET | /api/v1/health | Database readiness | None | public discovery/readiness | Path/query/file checks in source; no body schema | [source](../../app/api/v1/health/route.ts) |
| POST | /api/v1/invitations/accept | Accept latest valid own-email staff invitation | Supabase session | authenticated email → latest pending Invitation; expiry | Path/query/file checks in source; no body schema | [source](../../app/api/v1/invitations/accept/route.ts) |
| POST | /api/v1/jobs/expire-holds | Close stale Stripe sessions and expire clinical holds | Cron secret | shared cron secret (not user RBAC) | Path/query/file checks in source; no body schema | [source](../../app/api/v1/jobs/expire-holds/route.ts) |
| GET | /api/v1/jobs/expire-holds | Close stale Stripe sessions and expire clinical holds | Cron secret | shared cron secret (not user RBAC) | Path/query/file checks in source; no body schema | [source](../../app/api/v1/jobs/expire-holds/route.ts) |
| POST | /api/v1/jobs/expire-waitlist | Expire unanswered offers and promote queue | Cron secret | shared cron secret (not user RBAC) | Path/query/file checks in source; no body schema | [source](../../app/api/v1/jobs/expire-waitlist/route.ts) |
| GET | /api/v1/jobs/expire-waitlist | Expire unanswered offers and promote queue | Cron secret | shared cron secret (not user RBAC) | Path/query/file checks in source; no body schema | [source](../../app/api/v1/jobs/expire-waitlist/route.ts) |
| POST | /api/v1/jobs/process-outbox | Mark pending outbox/notifications SENT (no external delivery) | Cron secret | shared cron secret (not user RBAC) | Path/query/file checks in source; no body schema | [source](../../app/api/v1/jobs/process-outbox/route.ts) |
| GET | /api/v1/jobs/process-outbox | Mark pending outbox/notifications SENT (no external delivery) | Cron secret | shared cron secret (not user RBAC) | Path/query/file checks in source; no body schema | [source](../../app/api/v1/jobs/process-outbox/route.ts) |
| POST | /api/v1/jobs/send-reminders | Enqueue in-app appointment reminders | Cron secret | shared cron secret (not user RBAC) | Path/query/file checks in source; no body schema | [source](../../app/api/v1/jobs/send-reminders/route.ts) |
| GET | /api/v1/jobs/send-reminders | Enqueue in-app appointment reminders | Cron secret | shared cron secret (not user RBAC) | Path/query/file checks in source; no body schema | [source](../../app/api/v1/jobs/send-reminders/route.ts) |
| PATCH | /api/v1/me/doctor/appointments/[appointmentId]/consult | Start/complete/update consultation text | Supabase session | doctor + MFA; own clinician scope | consultSchema | [source](../../app/api/v1/me/doctor/appointments/[appointmentId]/consult/route.ts) |
| GET | /api/v1/me/doctor/appointments/[appointmentId]/note | Read/save draft/finalized clinical note | Supabase session | doctor + MFA; own clinician scope | Path/query/file checks in source; no body schema | [source](../../app/api/v1/me/doctor/appointments/[appointmentId]/note/route.ts) |
| PUT | /api/v1/me/doctor/appointments/[appointmentId]/note | Read/save draft/finalized clinical note | Supabase session | doctor + MFA; own clinician scope | consultationNoteSchema | [source](../../app/api/v1/me/doctor/appointments/[appointmentId]/note/route.ts) |
| POST | /api/v1/me/doctor/appointments/[appointmentId]/transfer | Request assigned-visit referral | Supabase session | doctor + MFA; own clinician scope | doctorTransferRequestSchema | [source](../../app/api/v1/me/doctor/appointments/[appointmentId]/transfer/route.ts) |
| GET | /api/v1/me/doctor/appointments | Assigned active/recent visits | Supabase session | doctor + MFA; own clinician scope | Path/query/file checks in source; no body schema | [source](../../app/api/v1/me/doctor/appointments/route.ts) |
| PUT | /api/v1/me/doctor/availability/[ruleId] | Replace/delete own rule | Supabase session | doctor + MFA; own clinician scope | availabilityRuleSchema | [source](../../app/api/v1/me/doctor/availability/[ruleId]/route.ts) |
| DELETE | /api/v1/me/doctor/availability/[ruleId] | Replace/delete own rule | Supabase session | doctor + MFA; own clinician scope | Path/query/file checks in source; no body schema | [source](../../app/api/v1/me/doctor/availability/[ruleId]/route.ts) |
| GET | /api/v1/me/doctor/availability | Own effective-dated recurring rules | Supabase session | doctor + MFA; own clinician scope | Path/query/file checks in source; no body schema | [source](../../app/api/v1/me/doctor/availability/route.ts) |
| POST | /api/v1/me/doctor/availability | Own effective-dated recurring rules | Supabase session | doctor + MFA; own clinician scope | availabilityRuleSchema | [source](../../app/api/v1/me/doctor/availability/route.ts) |
| POST | /api/v1/me/doctor/availability/week/[dayOfWeek]/copy | Copy weekday template to target days | Supabase session | doctor + MFA; own clinician scope | copyDaySchema | [source](../../app/api/v1/me/doctor/availability/week/[dayOfWeek]/copy/route.ts) |
| PUT | /api/v1/me/doctor/availability/week/[dayOfWeek] | Replace or toggle weekday template | Supabase session | doctor + MFA; own clinician scope | dayTemplateSchema | [source](../../app/api/v1/me/doctor/availability/week/[dayOfWeek]/route.ts) |
| PATCH | /api/v1/me/doctor/availability/week/[dayOfWeek] | Replace or toggle weekday template | Supabase session | doctor + MFA; own clinician scope | dayToggleSchema | [source](../../app/api/v1/me/doctor/availability/week/[dayOfWeek]/route.ts) |
| GET | /api/v1/me/doctor/availability/week | Own reconstructed weekly template | Supabase session | doctor + MFA; own clinician scope | Path/query/file checks in source; no body schema | [source](../../app/api/v1/me/doctor/availability/week/route.ts) |
| POST | /api/v1/me/doctor/photo | Upload/remove public doctor portrait | Supabase session | doctor + MFA; own clinician scope | multipart file + service size/signature checks | [source](../../app/api/v1/me/doctor/photo/route.ts) |
| DELETE | /api/v1/me/doctor/photo | Upload/remove public doctor portrait | Supabase session | doctor + MFA; own clinician scope | Path/query/file checks in source; no body schema | [source](../../app/api/v1/me/doctor/photo/route.ts) |
| DELETE | /api/v1/me/doctor/schedule-blocks/[blockId] | Delete own block | Supabase session | doctor + MFA; own clinician scope | Path/query/file checks in source; no body schema | [source](../../app/api/v1/me/doctor/schedule-blocks/[blockId]/route.ts) |
| GET | /api/v1/me/doctor/schedule-blocks | List/create own absence blocks with impact count | Supabase session | doctor + MFA; own clinician scope | Path/query/file checks in source; no body schema | [source](../../app/api/v1/me/doctor/schedule-blocks/route.ts) |
| POST | /api/v1/me/doctor/schedule-blocks | List/create own absence blocks with impact count | Supabase session | doctor + MFA; own clinician scope | scheduleBlockSchema | [source](../../app/api/v1/me/doctor/schedule-blocks/route.ts) |
| GET | /api/v1/me/doctor/visit-durations | Read/upsert visit-type duration policy | Supabase session | doctor + MFA; own clinician scope | Path/query/file checks in source; no body schema | [source](../../app/api/v1/me/doctor/visit-durations/route.ts) |
| PUT | /api/v1/me/doctor/visit-durations | Read/upsert visit-type duration policy | Supabase session | doctor + MFA; own clinician scope | visitTypeDurationSchema | [source](../../app/api/v1/me/doctor/visit-durations/route.ts) |
| DELETE | /api/v1/me/documents/[documentId] | Delete pending own medical document | Supabase session | verified patient; own patient scope | Path/query/file checks in source; no body schema | [source](../../app/api/v1/me/documents/[documentId]/route.ts) |
| GET | /api/v1/me/documents | Own medical document list/upload | Supabase session | verified patient; own patient scope | Path/query/file checks in source; no body schema | [source](../../app/api/v1/me/documents/route.ts) |
| POST | /api/v1/me/documents | Own medical document list/upload | Supabase session | verified patient; own patient scope | multipart file + service size/signature checks | [source](../../app/api/v1/me/documents/route.ts) |
| GET | /api/v1/me/profile | Own staff profile read/update | Supabase session | User ACTIVE or INVITED; NO staff MFA | Path/query/file checks in source; no body schema | [source](../../app/api/v1/me/profile/route.ts) |
| PATCH | /api/v1/me/profile | Own staff profile read/update | Supabase session | User ACTIVE or INVITED; NO staff MFA; explicit staff MFA | profileSchema | [source](../../app/api/v1/me/profile/route.ts) |
| GET | /api/v1/me | Own account/roles/profile read or patient update | Supabase session | User ACTIVE or INVITED; NO staff MFA | Path/query/file checks in source; no body schema | [source](../../app/api/v1/me/route.ts) |
| PATCH | /api/v1/me | Own account/roles/profile read or patient update | Supabase session | active User (INVITED allowed where stated); NO staff MFA | patientProfileSchema | [source](../../app/api/v1/me/route.ts) |
| POST | /api/v1/notifications/[notificationId]/read | Mark one own message read | Supabase session | active User (INVITED allowed where stated); NO staff MFA | Path/query/file checks in source; no body schema | [source](../../app/api/v1/notifications/[notificationId]/read/route.ts) |
| POST | /api/v1/notifications/[notificationId]/archive | Archive one own notification without deleting it | Supabase session | active User; owner-scoped | UUID path parameter | [source](../../app/api/v1/notifications/[notificationId]/archive/route.ts) |
| POST | /api/v1/notifications/[notificationId]/restore | Restore one own archived notification | Supabase session | active User; owner-scoped | UUID path parameter | [source](../../app/api/v1/notifications/[notificationId]/restore/route.ts) |
| POST | /api/v1/notifications/archive-read | Archive all own read inbox notifications | Supabase session | active User; owner-scoped | No body | [source](../../app/api/v1/notifications/archive-read/route.ts) |
| POST | /api/v1/notifications/read-all | Mark all own messages read | Supabase session | active User (INVITED allowed where stated); NO staff MFA | Path/query/file checks in source; no body schema | [source](../../app/api/v1/notifications/read-all/route.ts) |
| GET | /api/v1/notifications | Own inbox/archived cursor page or active inbox summary | Supabase session | active User (INVITED allowed where stated); NO staff MFA | `folder=inbox|archived`, optional UUID cursor; summary mode | [source](../../app/api/v1/notifications/route.ts) |
| POST | /api/v1/payments/checkout | Create priced Stripe/eSewa/cash payment attempt | Supabase session | verified patient; own patient scope | checkoutSchema | [source](../../app/api/v1/payments/checkout/route.ts) |
| POST | /api/v1/payments/stripe/sync | Verify own latest card attempt server-to-server | Supabase session | verified patient; own patient scope | bodySchema | [source](../../app/api/v1/payments/stripe/sync/route.ts) |
| POST | /api/v1/payments/webhooks/esewa | eSewa signed/status-verified callback or browser redirect | eSewa signature/status (with known gaps) | provider transaction binding incomplete | Raw JSON/type assertion; explicit checks only | [source](../../app/api/v1/payments/webhooks/esewa/route.ts) |
| GET | /api/v1/payments/webhooks/esewa | eSewa signed/status-verified callback or browser redirect | eSewa signature/status (with known gaps) | provider transaction binding incomplete | Path/query/file checks in source; no body schema | [source](../../app/api/v1/payments/webhooks/esewa/route.ts) |
| POST | /api/v1/payments/webhooks/stripe | Signed Stripe event settlement | Stripe signature | provider event verification | Path/query/file checks in source; no body schema | [source](../../app/api/v1/payments/webhooks/stripe/route.ts) |
| POST | /api/v1/reception/cash | Record staff cash collection | Supabase session | [RECEPTIONIST, ADMIN, SUPERADMIN]; staff MFA; per-target restrictions vary | cashConfirmSchema | [source](../../app/api/v1/reception/cash/route.ts) |
| GET | /api/v1/reception/attendance-review | List confirmed appointments past their end-time grace period with no recorded check-in | Supabase session | [RECEPTIONIST, ADMIN, SUPERADMIN]; staff MFA | Path/query/file checks in source; no body schema | [source](../../app/api/v1/reception/attendance-review/route.ts) |
| POST | /api/v1/reception/appointments/[appointmentId]/no-show | Confirm no-show after manual attendance review | Supabase session | [RECEPTIONIST, ADMIN, SUPERADMIN]; staff MFA | UUID path parameter | [source](../../app/api/v1/reception/appointments/[appointmentId]/no-show/route.ts) |
| GET | /api/v1/reception/queue | Read dated queue | Supabase session | [RECEPTIONIST, ADMIN, SUPERADMIN]; staff MFA; per-target restrictions vary | Path/query/file checks in source; no body schema | [source](../../app/api/v1/reception/queue/route.ts) |
| POST | /api/v1/reception/walk-in | Register patient/visit and immediately settle cash | Supabase session | [RECEPTIONIST, ADMIN, SUPERADMIN]; staff MFA; per-target restrictions vary | walkInSchema | [source](../../app/api/v1/reception/walk-in/route.ts) |
| GET | /api/v1/recommendations | Earliest slot suggestions across clinicians | None | public discovery/readiness | Path/query/file checks in source; no body schema | [source](../../app/api/v1/recommendations/route.ts) |
| POST | /api/v1/waitlist/[waitlistId]/confirm | Accept own notified offer | Supabase session | verified patient; own patient scope | Path/query/file checks in source; no body schema | [source](../../app/api/v1/waitlist/[waitlistId]/confirm/route.ts) |
| POST | /api/v1/waitlist/[waitlistId]/decline | Decline own notified offer | Supabase session | verified patient; own patient scope | Path/query/file checks in source; no body schema | [source](../../app/api/v1/waitlist/[waitlistId]/decline/route.ts) |
| DELETE | /api/v1/waitlist/[waitlistId] | Cancel own active request | Supabase session | verified patient; own patient scope | Path/query/file checks in source; no body schema | [source](../../app/api/v1/waitlist/[waitlistId]/route.ts) |
| GET | /api/v1/waitlist | Own list/join or earlier-booking request | Supabase session | verified patient; own patient scope | Path/query/file checks in source; no body schema | [source](../../app/api/v1/waitlist/route.ts) |
| POST | /api/v1/waitlist | Own list/join or earlier-booking request | Supabase session | verified patient; own patient scope | joinWaitlistSchema | [source](../../app/api/v1/waitlist/route.ts) |
| GET | /auth/callback | Exchange Auth code then safe internal redirect | Optional Auth callback code | safeAuthRedirect | code/next query; provider exchange | [source](../../app/auth/callback/route.ts) |

## Supported request/response contracts

These are source summaries, not a promise that the workflow succeeds in a deployed environment. Shared schemas: [appointment.ts](../../src/server/validation/appointment.ts), [availability.ts](../../src/server/validation/availability.ts), [admin-and-notes.ts](../../src/server/validation/admin-and-notes.ts).

### POST /appointments

**Request:** doctorId/departmentId UUID, startsAt ISO datetime, patient visitType enum, reason max 1000, symptoms max 2000, and up to three document UUIDs. The strict schema rejects patient-supplied estimatedMinutes and priority. Optional UUID Idempotency-Key (generated if absent).

**Response/limitations:** 201 id/reference/status/startsAt/endsAt/estimatedMinutes/holdExpiresAt/consultationFeeMinor/feeCurrency. The server calculates duration using visit type, doctor/clinic configuration, and age rules; booking validates the full interval against the active schedule. Authorized staff assign triage priority through a separate endpoint.

### GET /appointments

**Request:** scope=history otherwise upcoming; optional UUID cursor and numeric limit (service clamps1–25).

**Response/limitations:** appointments summary array and nullable nextCursor. Fractional limits are not rejected explicitly.

### GET /appointments/[appointmentId]

**Request:** Path appointment ID; object gate after lookup.

**Response/limitations:** Summary + raw payment/history/transfer rows; no patient clinical-note body. Staff MFA missing.

### POST /appointments/[appointmentId]/cancel

**Request:** Optional reasonCode and note<=300; OTHER requires note.

**Response/limitations:** id/status; own patient checked; provider refund not executed.

### POST /appointments/[appointmentId]/confirm-attendance

**Request:** attending boolean.

**Response/limitations:** id/status/attendanceConfirmedAt; false invokes cancellation.

### POST /appointments/[appointmentId]/transfer

**Request:** offerId UUID; decision ACCEPT/REJECT/REFUND/RESCHEDULE; optional rescheduleStartsAt ISO.

**Response/limitations:** id/status/doctorId/startsAt; offer/path association and expiry not enforced.

### POST /payments/checkout

**Request:** appointmentId UUID; provider STRIPE(default)/ESEWA/CASH; UUID Idempotency-Key required.

**Response/limitations:** Stripe clientSecret/provider; eSewa checkoutUrl/paymentId/sessionId/form; cash pending instructions. Key honored for Stripe, ignored for eSewa/cash.

### POST /payments/stripe/sync

**Request:** appointmentId UUID, verified owner.

**Response/limitations:** appointmentId/status/paymentStatus, sometimes sessionStatus. Fast PAID branch reports CONFIRMED without rereading appointment.

### POST /payments/webhooks/stripe

**Request:** Raw body and stripe-signature header.

**Response/limitations:** Settlement summary or ignored/pending event result; invalid signature400; config503; mismatch409.

### GET/POST /payments/webhooks/esewa

**Request:** GET base64 data query; POST JSON string map.

**Response/limitations:** GET redirect to own UI path, POST summary. Signature + status API; invalid signature currently changes ledger row.

### GET /doctors/[doctorId]/availability

**Request:** date required; visitType cast default NEW.

**Response/limitations:** date/slots with startsAt/endsAt/estimatedMinutes/doctorId. Unsupported enum/bad dates may500.

### GET /doctors/[doctorId]/availability/calendar

**Request:** from defaults UTC today, days nominally1–60, visitType default NEW.

**Response/limitations:** dates array: date/available/slotCount; per-day queries.

### GET /recommendations

**Request:** date regex YYYY-MM-DD required; optional departmentId/visitType.

**Response/limitations:** date/recommendations, earliest ranked; primary department metadata may differ from requested filter.

### POST /waitlist

**Request:** doctorId/departmentId UUID; visitType; preferredDate; optional priority/reason/currentAppointmentId.

**Response/limitations:** 201 id/status; currentAppointmentId switches to earlier-request workflow.

### POST /waitlist/[waitlistId]/confirm or decline

**Request:** No request body.

**Response/limitations:** Confirm: appointmentId/status/startsAt; decline: id/status; expired/invalid offers domain errors.

### PATCH /me

**Request:** All profile fields optional; names/contact/address/emergency/health/insurance fields; phone +977 and ten digits.

**Response/limitations:** patient; even empty patch marks profileCompletedAt. Date birth ISO date; future birth date not explicitly rejected.

### PATCH /me/profile

**Request:** displayName2–160; optional license/education/specialization/experience/timezone/default duration.

**Response/limitations:** profile {user,doctor}; explicit MFA; phoneE164 parsed but not persisted here.

### POST /me/documents

**Request:** exactly one multipart file per request: structurally valid PDF/JPEG/PNG, max 3 MiB. The server enforces a streaming multipart body limit and ignores client MIME claims. Malware scanning is temporarily disabled; files are recorded as `NOT_SCANNED`.

**Response/limitations:** 201 document metadata with `scanStatus: NOT_SCANNED` after validation and private storage. 400 malformed/empty request; 413 size; 415 type; 409 limit; 503 storage unavailable. The UI warns that uploaded files have not been virus-scanned.

### GET /documents/[documentId]/view

**Request:** Path ID; owning patient or treating doctor.

**Response/limitations:** 302 short-lived signed URL for approved or `NOT_SCANNED` documents only, no-store/no-referrer, TTL 60 seconds. Default opens supported files inline in a browser; `?download=1` requests attachment/download disposition after the UI asks the user to confirm. Rejected, unauthorized, or missing documents return 404.

### PUT /me/doctor/availability/week/[dayOfWeek]

**Request:** Day0–6; grossStart/grossEnd HH:mm; interval; breaks; effectiveFrom.

**Response/limitations:** day template; replaces all weekday rules. PATCH expects active boolean; copy POST targetDays.

### POST /me/doctor/availability

**Request:** dayOfWeek0–6, local start/end, effectiveFrom/optionalTo, interval5–60.

**Response/limitations:** 201 id; PUT specific rule returns rule; own rule DELETE204.

### POST /me/doctor/schedule-blocks

**Request:** startsAt/endsAt ISO, kind BREAK/LEAVE/EMERGENCY/ADMINISTRATIVE, optional reason.

**Response/limitations:** 201 block with affectedAppointments/isPast; does not automatically relocate affected patients.

### PUT /me/doctor/visit-durations

**Request:** visitType, min/max/default integer minutes5–240, ordered bounds.

**Response/limitations:** duration; GET reports defaults/custom flags.

### PATCH /me/doctor/appointments/[appointmentId]/consult

**Request:** action START/COMPLETE/NOTE, optional note<=8000.

**Response/limitations:** id/status/consultationNote; NOTE follows startConsultation behavior; writes not atomic with history/queue.

### PUT /me/doctor/appointments/[appointmentId]/note

**Request:** action SAVE_DRAFT/FINALIZE and bounded optional clinical fields; FINALIZE requires some clinical content.

**Response/limitations:** note; only assigned doctor, correct consult state; finalized content overwritten/version incremented.

### POST /me/doctor/appointments/[appointmentId]/transfer

**Request:** targetDepartmentId UUID; optional targetDoctorId; reason1–1000.

**Response/limitations:** offer id/toDoctorId/departmentId/proposed times/expiresAt; model reason max500, API bound1000 mismatch.

### PATCH /doctors/[doctorId]/status

**Request:** clinicalStatus; reason<=500; durationMinutes5–1440 or until offset datetime for non-AVAILABLE.

**Response/limitations:** doctorId/clinicalStatus/statusUntil/offersCreated/patientsNotified. GET durationMinutes returns affectedPatients.

### POST /admin/invitations

**Request:** email, enum role; UUID Idempotency-Key required.

**Response/limitations:** 201 invitation; limited raw-body validation; ADMIN/SUPERADMIN grant restrictions in service.

### POST /bootstrap

**Request:** email, password>=12, optional displayName; x-bootstrap-secret.

**Response/limitations:** 201 userId;401 secret;409 already bootstrapped;400 missing fields;502 provider. No shared jsonError/transaction/audit.

### PATCH /admin/staff/[userId]/status

**Request:** status type-asserted ACTIVE/SUSPENDED/DISABLED, optional departmentId.

**Response/limitations:** userId/status; self and non-superadmin→superadmin denied; target MFA not checked.

### POST /admin/fees

**Request:** scope GLOBAL/DOCTOR, optional doctorId/departmentId required together for DOCTOR; visitType, positive amountMinor<=100000000, effectiveFrom not past, reasonCode/note.

**Response/limitations:** fee; NPR persisted; effective previous interval closed; no verified concurrent interval policy.

### GET /notifications

**Request:** `folder=inbox|archived` and optional UUID `cursor`; optional truthy `summary` returns the bell summary.

**Response/limitations:** Folder pages return up to 50 notifications and `nextCursor`; summary unreadCount/items<=5 and excludes archived rows. Archive/restore endpoints are owner-scoped. Bulk archive moves all read inbox notifications to Archived; it does not delete records.

### GET/POST /jobs/*

**Request:** Cron secret only.

**Response/limitations:** expire-holds expired/closedCheckouts; expire-waitlist expired; send-reminders created; process-outbox processed. These mutate state even for GET aliases.

## Error behavior and missing verification

ApiAuthError401/403; missing resource usually404; DomainError400 unless specified; BookingConflict409; internal/config cases vary. Invalid request JSON and invalid enum casts can surface500. Prisma record-not-found/unique/serialization errors are not universally normalized. No API rate limiter/pagination standard/version negotiation or OpenAPI artifact found. Complete endpoint source links above are authoritative for fields not summarized here. No endpoint is claimed tested merely because it appears here.
