# Actual workflows and algorithms

All steps below describe source behavior, not successful executions. References establish implementations and omissions. See [diagrams](07-uml-and-diagrams.md) and [test status](08-testing-and-quality.md).

## Registration, login, recovery and staff access

1. Browser signup validates UI fields and calls Supabase signUp; login calls signInWithPassword. The callback exchanges code and restricts the next destination to a safe internal path. [src/components/auth-form.tsx:34–110](../../src/components/auth-form.tsx#L34-L110), [app/auth/callback/route.ts:5–16](../../app/auth/callback/route.ts#L5-L16), [src/server/auth/redirect.ts:1–3](../../src/server/auth/redirect.ts#L1-L3).
2. If installed, `handle_new_auth_user` maps auth identity into public app rows, granting PATIENT only for the intended patient account type; other signup types are INVITED, not arbitrary staff grants. [supabase/migrations/20260914220000_auth_signup_prerequisites.sql:19–53](../../supabase/migrations/20260914220000_auth_signup_prerequisites.sql#L19-L53).
3. Server guards call provider getUser, map authSubject→User, require ACTIVE normally, and check operation role/profile. Patient context additionally checks email confirmation. [src/server/auth/require-user.ts:14–98](../../src/server/auth/require-user.ts#L14-L98).
4. Active doctor/role guards invoke existing MFA policy. UI enrolls TOTP, displays setup QR/manual secret, challenges and verifies. A fresh AAL2 or valid app trusted device satisfies the policy; basic context reads skip this step. [src/components/auth/mfa-flow.tsx:55–95](../../src/components/auth/mfa-flow.tsx#L55-L95), [src/server/auth/mfa.ts:31–56](../../src/server/auth/mfa.ts#L31-L56).
5. Forgot/reset flows use provider recovery, optionally verify existing factor, update password and attempt device revocation. Provider TTL/email/password/rate/recovery settings remain UNKNOWN. [src/components/auth/forgot-password-form.tsx:13–30](../../src/components/auth/forgot-password-form.tsx#L13-L30), [app/reset-password/page.tsx:20–106](../../app/reset-password/page.tsx#L20-L106).
6. Staff invitation sends provider invite and stores application invitation; acceptance email-matches a pending entry and adds role. Existing ACTIVE user is not automatically put into new approval state; hierarchy/atomicity/revocation gaps remain. [src/server/services/invitation-service.ts:10–45](../../src/server/services/invitation-service.ts#L10-L45), [app/api/v1/invitations/accept/route.ts:19–50](../../app/api/v1/invitations/accept/route.ts#L19-L50).

## Weekly sessions and live slot generation

`computeSegments` sorts breaks and subtracts them from gross working range; invalid/reversed/out-of-range/overlapping breaks are rejected. `reconstructDay` derives gross range/gaps from stored windows. Template preview steps by interval and ignores live bookings. [src/server/services/weekly-template-service.ts:47–98](../../src/server/services/weekly-template-service.ts#L47-L98).

`AvailabilityService.listSlots` ([src/server/services/availability-service.ts:32–120](../../src/server/services/availability-service.ts#L32-L120)):
- Checks date shape; looks up active doctor, status, active weekday/effective rules.
- Converts doctor's local day/session wall times to instants, preserving stored `@db.Time` via UTC getters.
- Loads appointments except CANCELLED/NO_SHOW/RESCHEDULED/EXPIRED, overlapping blocks and live NOTIFIED offer intervals; adds active doctor-status window.
- Resolves visit duration using routine/no-patient-age features and iterates each session at configured interval.
- Includes a candidate when its whole estimated interval fits the session and overlaps none of the unavailable periods.
- Returns start/end/duration/doctor. Calendar summary repeats slot queries across dates; recommendation loops eligible doctors and chooses/sorts early slots.

**Actual defects:** UTC-created date plus host-local weekday, today-only past filter, date/type validation, routine display vs age/priority booking duration and missing authoritative session/grid check in booking. Computation is advisory, not reservation. [src/server/lib/wall-time.ts:12–33](../../src/server/lib/wall-time.ts#L12-L33), [src/server/services/recommendation-service.ts:8–37](../../src/server/services/recommendation-service.ts#L8-L37).

## Deterministic duration and queue heuristics

`DurationEstimator.estimate` begins at bounds.defaultMinutes, adds five minutes for age≥65, five for URGENT or ten for EMERGENCY, then clamps min/max. The `defaultDurationMinutes` feature exists but the method uses bounds default. Defaults by visit type are literal configuration, not learned estimates. [src/server/services/duration-estimator.ts:22–43](../../src/server/services/duration-estimator.ts#L22-L43).

Booking stores `heuristic-v1`, feature version and literal confidence 0.7000 ([src/server/services/booking-service.ts:209–217](../../src/server/services/booking-service.ts#L209-L217)). This is not measured accuracy/calibration or an implemented Python ML service.

Queue score is acuity base 100/500/1000 plus elapsed waiting minutes rounded; doctor UI helper uses stored score or fallback. Reception sorts by appointment time. [src/server/services/duration-estimator.ts:47–50](../../src/server/services/duration-estimator.ts#L47-L50), [src/lib/queue.ts:6–18](../../src/lib/queue.ts#L6-L18), [src/server/services/reception-service.ts:14–35](../../src/server/services/reception-service.ts#L14-L35). No validated clinical triage/fairness claim.

## Appointment hold: actual command order

Endpoint [app/api/v1/appointments/route.ts:29–67](../../app/api/v1/appointments/route.ts#L29-L67) validates payload, patient identity and request UUID, checks document eligibility, calls BookingService.create, then attaches documents outside the booking transaction.

Within [src/server/services/booking-service.ts:62–245](../../src/server/services/booking-service.ts#L62-L245) (`create`):
1. Reject nonfuture requested start.
2. Begin Serializable transaction; replay any matching requestId immediately (**no owner/body check**).
3. Lock doctor row; require doctor active/membership and acceptable clinical-status window.
4. Validate waitlist offer, patient profile, resolve visit bounds/age, use caller estimatedMinutes if supplied or deterministic estimate.
5. Reject overlap with live reserved offer; reject a nonoverlapping same-patient/same-doctor booking on the same clinic day; reject ScheduleBlock overlap.
6. Resolve latest effective doctor-specific fee or global fallback; require positive fee.
7. Create HELD with expiry, price/duration/intake snapshot, status history/prediction/audit; mark linked waitlist confirmed in transaction.
8. Commit; translate exclusion errors to booking conflict. Supplied DB exclusion is needed for actual ordinary overlap rejection.
9. Route attaches files and returns 201 fields. A later attachment failure can leave a committed hold.

No server recurring-rule/grid/full-session validation occurs, and patient can submit clinical priority/duration. Global UUID secrecy is not authorization. Exact current behavior must appear in sequence diagrams, not the RM01/RM04 target design.

## Payment selection and settlement

**Stripe:** patient-owned checkout route requires UUID key. Service stores local pending attempt, marks booking PENDING_PAYMENT, creates provider Checkout/Elements session from stored fee with stable provider key, then stores session reference. Signed raw-body events verify amount/currency/reference and invoke shared settlement. Metadata fallback can locate payment if session-reference persistence failed. [app/api/v1/payments/checkout/route.ts:11–29](../../app/api/v1/payments/checkout/route.ts#L11-L29), [src/server/services/payment-service.ts:253–390](../../src/server/services/payment-service.ts#L253-L390), [src/server/services/payment-service.ts:452–458](../../src/server/services/payment-service.ts#L452-L458).

**eSewa:** new local transaction UUID, HMAC-signed browser form and UAT checkout URL. Callback verifies signature and makes server status query against stored amount/merchant/reference. Caller checkout key is not used; invalid signature changes attempt to FAILED before rejection, and noncomplete status also marks failure. [src/server/services/payment-service.ts:119–224](../../src/server/services/payment-service.ts#L119-L224). No production provider activation established.

**Cash:** creates/reuses pending cash attempt under appointment lock, checks hold/deadline, refuses unresolved online/paid attempts, extends hold to clinic deadline and returns PENDING_PAYMENT. Reception records received cash with staff role/MFA and shared settlement. Wizard wrongly moves to “Appointment confirmed” on cash selection, although server is pending. [src/server/services/payment-service.ts:36–116](../../src/server/services/payment-service.ts#L36-L116), [src/server/services/reception-service.ts:72–99](../../src/server/services/reception-service.ts#L72-L99), [src/components/booking-wizard.tsx:477–500](../../src/components/booking-wizard.tsx#L477-L500).

**Shared settlement:** locks appointment, handles same PAID attempt idempotently, writes PAID, confirms if status HELD/PENDING_PAYMENT, adds queue/history/notification/audit, otherwise retains payment without reopening closed appointment. Does not enforce hold deadline/one-charge aggregate; second distinct payments may be recorded. Paid-only sync can report CONFIRMED after cancellation. [src/server/services/booking-service.ts:312–402](../../src/server/services/booking-service.ts#L312-L402), [src/server/services/payment-service.ts:430–449](../../src/server/services/payment-service.ts#L430-L449).

## Cancellation, holds and status transitions

Owner cancellation invokes service transaction, rejects selected closed states, calculates patient online-refund quote, updates local refund enum/payload, sets CANCELLED/history, then promotes waitlist outside commit. No provider refund call exists in that path. [src/server/services/booking-service.ts:405–462](../../src/server/services/booking-service.ts#L405-L462).

Quote ≥24 hours is full, ≥2 and <24 hours is 50%, below two hours none. This is a **refund quote**, not an implemented cancellation deadline. Cash and doctor cancellation use different/incomplete follow-up. [src/lib/refund-policy.ts:6–25](../../src/lib/refund-policy.ts#L6-L25).

Expiry job tries Stripe cleanup then changes expired HELD/PENDING_PAYMENT to EXPIRED with conditional update/history and promotes waitlist. Job timing/provider expiry errors may leave temporary stale capacity/money uncertainty. [src/server/services/booking-service.ts:249–280](../../src/server/services/booking-service.ts#L249-L280), [src/server/services/payment-service.ts:398–421](../../src/server/services/payment-service.ts#L398-L421).

Supplemental SQL `appointments_transition_guard` allows:
- HELD→PENDING_PAYMENT/EXPIRED/CANCELLED.
- PENDING_PAYMENT→CONFIRMED/CANCELLED/EXPIRED.
- CONFIRMED→CHECKED_IN/CANCELLED/RESCHEDULED/NO_SHOW.
- CHECKED_IN→IN_CONSULTATION/CANCELLED.
- IN_CONSULTATION→COMPLETED.

[prisma/sql/postgres_integrity.sql:77–96](../../prisma/sql/postgres_integrity.sql#L77-L96). Installation UNKNOWN; not every app path aligns (e.g. direct HELD settlement). Enum NO_SHOW does not imply an automatic no-show job.

## Waitlist and earlier movement

Normal join runs duplicate/owner checks under doctor lock; priority is fixed acuity weight×10+visit-type weight; order is score descending then createdAt ascending. Patient API does not accept arbitrary clinical priority here. Joining does not enforce “no slots available.” [src/server/services/waitlist-service.ts:15–96](../../src/server/services/waitlist-service.ts#L15-L96), [app/api/v1/waitlist/route.ts:35–55](../../app/api/v1/waitlist/route.ts#L35-L55).

`notifyNext` locks doctor, loads waiting candidates and computes availability for each; reserves a selected interval, marks NOTIFIED and enqueues notice. Normal offer window is 30 minutes, earlier movement 10. Earlier helper requires ≥30-minute lead and strictly before current booking, excluding previously skipped start. [src/server/services/waitlist-service.ts:10–27](../../src/server/services/waitlist-service.ts#L10-L27), [src/server/services/waitlist-service.ts:195–252](../../src/server/services/waitlist-service.ts#L195-L252), [src/server/lib/earlier-slot.ts:11–21](../../src/server/lib/earlier-slot.ts#L11-L21).

Normal confirm calls booking service with active offer. Earlier confirm updates the existing CONFIRMED appointment/queue/history/audit within doctor-locked transaction; expiry/decline releases/promotes. This is distinct from less-atomic doctor-transfer acceptance. [src/server/services/waitlist-service.ts:256–408](../../src/server/services/waitlist-service.ts#L256-L408), [src/server/services/waitlist-service.ts:425–459](../../src/server/services/waitlist-service.ts#L425-L459).

## Role-specific clinical/admin workflows

Check-in requires allowed staff/doctor role, MFA, CONFIRMED and aggregate PAID≥fee; locks appointment and writes state/history/queue. It does not require doctor assignment or check-in time window. Consultation start/complete have assigned-doctor API checks but status/history/queue span separate writes. [app/api/v1/appointments/[appointmentId]/check-in/route.ts:9–51](../../app/api/v1/appointments/[appointmentId]/check-in/route.ts#L9-L51), [app/api/v1/me/doctor/appointments/[appointmentId]/consult/route.ts:11–36](../../app/api/v1/me/doctor/appointments/[appointmentId]/consult/route.ts#L11-L36), [src/server/services/reception-service.ts:102–159](../../src/server/services/reception-service.ts#L102-L159).

Clinical notes are DRAFT/FINALIZED after consultation begins, allow later shared update and omit privateNotes in patient projection. No expected-version CAS or immutable revisions. [src/server/services/consultation-note-service.ts:8–127](../../src/server/services/consultation-note-service.ts#L8-L127).

Doctor status can be changed by that doctor or receptionist/admin/superadmin, with MFA; status can generate transfers. Patient offer acceptance lacks expiry/current-state/URL binding and full transaction, can choose a new live time silently, and does not reconcile fee/queue. Offboarding misses already-started visits in upcoming filter. [app/api/v1/doctors/[doctorId]/status/route.ts:10–55](../../app/api/v1/doctors/[doctorId]/status/route.ts#L10-L55), [src/server/services/doctor-status-service.ts:304–372](../../src/server/services/doctor-status-service.ts#L304-L372), [src/server/services/admin-doctor-service.ts:97–175](../../src/server/services/admin-doctor-service.ts#L97-L175).

Medical upload bounds multipart body, validates structural type/limits/private bucket, stores NOT_SCANNED; serving permits APPROVED or NOT_SCANNED for owner/treating doctor with short signed URL. No malware scan, attachment transaction/quota races remain. [app/api/v1/me/documents/route.ts:11–88](../../app/api/v1/me/documents/route.ts#L11-L88), [src/server/services/medical-document-service.ts:148–278](../../src/server/services/medical-document-service.ts#L148-L278).

In-app notifications are stored and polled; outbox processor merely marks SENT, reminders use read-then-create dedup. No external SMS/email dispatch or worker lease guarantee. [src/server/services/outbox-service.ts:10–81](../../src/server/services/outbox-service.ts#L10-L81).

All fixes to these workflows remain RECOMMENDED/PLANNED in the remediation records. No corrected-state algorithm or successful regression is claimed.

