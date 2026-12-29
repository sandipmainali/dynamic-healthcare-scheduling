# Patient portal audit

Overall: **IN PROGRESS**. Operational browser/provider behavior **unverified**.

| Capability | Status | Evidence / endpoints | Models / tests |
| --- | --- | --- | --- |
| Profile details and completion | IN PROGRESS | [profile](../../app/profile/page.tsx), [me GET/PATCH](../../app/api/v1/me/route.ts), [form](../../src/components/patient-details-form.tsx) | User/Patient; schema helper tests; empty PATCH marks completion |
| Dashboard | IMPLEMENTED — UNVERIFIED | [dashboard](../../app/(clinic)/dashboard/page.tsx) queries own counts/upcoming visit/notifications | Appointment/Notification/ConsultationNote; no UI tests |
| Department/doctor/availability search | IMPLEMENTED — UNVERIFIED | [wizard](../../src/components/booking-wizard.tsx), /api/v1/departments, /doctors, /doctors/[doctorId]/availability, /recommendations | Department/Doctor/AvailabilityRule; no API/browser verification |
| Booking/fee/checkout | IN PROGRESS | /api/v1/appointments POST; /payments/checkout; [payment picker](../../src/components/payment-method-picker.tsx) | Appointment/Payment/DurationPrediction; mocked Stripe tests only |
| Upcoming/history/detail | IMPLEMENTED — UNVERIFIED | [list service](../../src/server/services/patient-appointment-list.ts), /appointments GET, /appointments/[appointmentId] GET | Appointment/Payment/TransferOffer/History; cursor pages untested |
| Cancellation/attendance | IN PROGRESS | [actions](../../src/components/appointment-actions.tsx), /cancel, /confirm-attendance; reception attendance review and no-show action | Staff confirms no-show after grace and manual review; payment is unchanged |
| Reschedule/transfer | IN PROGRESS | /appointments/[appointmentId]/transfer; earlier-slot waitlist | No general safe self-reschedule; cancel-before-create risk |
| Waitlist | IN PROGRESS | [waitlist page](../../app/(clinic)/waitlist/page.tsx), /api/v1/waitlist family | WaitlistEntry; no automated workflow test |
| Medical documents | IN PROGRESS | [documents page](../../app/(clinic)/documents/page.tsx), /me/documents, /documents/[documentId]/view | MedicalDocument/private storage; helper type tests only |
| Finalized visit notes | IMPLEMENTED — UNVERIFIED | [consultations page](../../app/(clinic)/consultations/page.tsx), patientVisibleNoteSelect | ConsultationNote; excludes drafts/privateNotes in source |
| Notifications | IMPLEMENTED — UNVERIFIED | /notifications family, [bell](../../src/components/notification-bell.tsx) | Notification; polling/read-state; no delivery tests |

Patient IDs are derived from the server session rather than request body. The strict booking schema rejects client-supplied duration and clinical priority. The booking service derives duration and validates the complete appointment interval against active doctor schedule rules; staff assign triage priority through a separate authorized route.

Attendance lifecycle remains distinct: a scheduled end passing does not itself mean a no-show. Reception review automatically lists appointments still `CONFIRMED`, without `checkedInAt`, after `NO_SHOW_GRACE_MINUTES` (default 15 minutes after `endsAt`); the reception dashboard refreshes this list every 30 seconds. Reception verifies check-in, consultation, and cancellation records, then records arrival or explicitly confirms absence. Check-in records attendance independently of payment. Confirming absence records `NO_SHOW` and the staff actor in appointment history, queues a generic patient notification/email when an account exists, and leaves payment records unchanged. Checked-in, in-consultation, completed, cancelled, and already-no-show appointments are not candidates. No-show appointments are not returned in the patient upcoming appointment scope.

Document policy: PDF/JPEG/PNG, at most 3 MiB/file, one pending PDF/two images; files attach after booking. A 60-second signed view URL is issued to owner/assigned doctor. No storage runtime or cross-user test was executed.

No patient workflow is marked COMPLETED. Tasks: PAT-001/002/003, APT-001/002/003/004, PAY-001, WAIT-001/002, TEST-003/004. [Tracker](../engineering/TASK_TRACKER.md).
