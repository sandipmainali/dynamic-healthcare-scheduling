# Doctor portal audit

Overall: **IN PROGRESS**; deployment/browser behavior unverified.

| Capability | Status | Evidence / API | Models / verification |
| --- | --- | --- | --- |
| Professional profile and photo | IMPLEMENTED — UNVERIFIED | [profile form](../../src/components/doctor-profile-form.tsx), /api/v1/me/profile, /me/doctor/photo | User/Doctor + public portrait storage; file signature helpers tested |
| Dashboard and assigned visits | IMPLEMENTED — UNVERIFIED | [dashboard](../../app/doctor/page.tsx), [appointments](../../app/doctor/appointments/page.tsx), /me/doctor/appointments | Appointment/Patient/QueueEntry; no scope/browser tests |
| Weekly hours/breaks/day toggle/copy | NEEDS REFACTOR | [weekly editor](../../src/components/weekly-availability-editor.tsx), [service](../../src/server/services/weekly-template-service.ts), /me/doctor/availability/week family | AvailabilityRule; pure segment/validation tests pass; persistence not tested |
| Effective-date rules/calendar/durations | IMPLEMENTED — UNVERIFIED | /me/doctor/availability, /doctors/[doctorId]/availability/calendar, /me/doctor/visit-durations | AvailabilityRule/VisitTypeDuration; no DB roundtrip |
| Leave/break/emergency blocks | IN PROGRESS | [blocks handler](../../app/api/v1/me/doctor/schedule-blocks/route.ts) | ScheduleBlock; affected count only, not relocation; no booking-shared lock |
| Busy/unavailable/emergency status | IN PROGRESS | [status service](../../src/server/services/doctor-status-service.ts), /doctors/[doctorId]/status GET/PATCH | Doctor/TransferOffer/Notification; no runtime tests |
| Queue/check-in/start/complete | IN PROGRESS | [queue UI](../../src/components/doctor-queue.tsx), /appointments/[appointmentId]/check-in; /me/doctor/appointments/[appointmentId]/consult PATCH | Appointment/History/QueueEntry; check-in lacks assigned-doctor check; separate writes |
| Notes/history | IN PROGRESS | [note service](../../src/server/services/consultation-note-service.ts), [consultation pages](../../app/doctor/consultations), /note GET/PUT | ConsultationNote; finalized content overwrite/version conflicts untested |
| Referrals/transfers | IN PROGRESS | /me/doctor/appointments/[appointmentId]/transfer POST | TransferOffer; current-doctor service check; acceptance gaps |

Time-boxed non-AVAILABLE status requires return time no more than 24 hours away. BUSY notifies affected patients; UNAVAILABLE/EMERGENCY proposes peers. Effective status reads AVAILABLE after expiry without a cleanup job rewriting the row. Open-ended offline rows can still exist through offboarding.

Weekly save deletes all stored weekday rows, including effective periods; copy applies one target at a time. Raw rules and weekly templates share persistence, so two editors can overwrite each other's assumptions.

Notes are own-doctor scoped in source, allow draft/finalized edits for IN_CONSULTATION/COMPLETED visits, and hide privateNotes from patient projections. Prior finalized content is not retained. Generic document/appointment reads skip MFA even though doctor-specific clinical pages use doctor guards.

Next: DOC-001/002/003/004, RBAC-001/002, SCH-003, DB-003, ADM-002, TEST-003/004. [Acceptance criteria](../engineering/TASK_TRACKER.md).
