# Data integrity and migration review

Status: **IN PROGRESS**. On 2026-12-14, the 16 Prisma migrations present at that deployment and the server-only RLS migration were applied to a fresh staging project; the RLS migration was also applied to production. Post-commit checks verified RLS and restrictive browser-deny policies on all 28 public tables (27 Prisma tables plus `_prisma_migrations`) in both projects, with no `anon`/`authenticated` table or sequence grants. An anonymous production PostgREST request for patients returned HTTP 401. Supplemental integrity SQL, the other Supabase auth migrations, Supabase Advisor review, authenticated-role direct-data checks, and broader live drift review remain outstanding. A 17th migration was added after that check to install the doctor-overlap exclusion constraint through normal Prisma deployment; it is pending deployment and live verification. Sources: [schema](../../prisma/schema.prisma), [Prisma SQL](../../prisma/migrations), [supplemental SQL](../../prisma/sql/postgres_integrity.sql), [Supabase SQL](../../supabase/migrations).

## Enforcement map

| Business invariant | Application code | Database evidence | Assessment |
| --- | --- | --- | --- |
| Doctor active appointment intervals cannot overlap | Doctor row lock + SERIALIZABLE in BookingService.create | appointments_no_active_overlap EXCLUDE gist on doctor_id and half-open tstzrange; now included in the Prisma migration chain and retained in db:integrity for legacy installs | Migration added; deployment and concurrency verification pending |
| Adjacent appointments may touch at boundary | Candidate overlap compares strict inequalities | '[)' range | Covered structurally, no executed DB check |
| One active same-patient/doctor booking per local day | BookingService uses localDayRangeInTimeZone and doctor lock | No corresponding constraint | Applies only to this writer; transfers/moves differ; end helper returns last millisecond yet query uses lt |
| Patient cannot overlap visits across doctors | None found | None | Policy unresolved, DB-003 |
| Working hours/grid/active offer exclusive to patient | Availability displays hours/grid/offers; booking insertion rejects active waitlist offers under the doctor lock | No cross-table appointment invariant | Active offers are serialized across the application booking and promotion paths; working-hours/grid enforcement at insertion and direct database writers remain open (APT-001) |
| Idempotent booking | Authenticated patient and canonical payload fingerprint checked before replay | Unique Appointment.requestId | Current source scopes replay; concurrent replay regression remains |
| Legal appointment transitions | Service status checks | SQL trigger permits specific state changes, not inserts or history completeness | HELD→CONFIRMED service branch conflicts; APT-004 |
| Positive duration and valid interval | Zod/service partial validation | appointment/block/rule checks in supplemental SQL | Not installed by migrate deploy alone |
| Valid fees/payments | Fee/checkout services | Nonnegative amount/currency checks in supplemental SQL; fee scope check/partial uniques in Prisma migration | No refund accounting invariant or fee interval exclusion |
| One queue/note/outbox per parent | Service upsert/create | Unique appointmentId/notificationId | Settlement and reception check-in are serialized per appointment in those routes; other payment-provider callback paths still require provider idempotency testing |
| No duplicate active waitlist requests/offers | Read-before-create/promote | No active-request/offer overlap uniqueness | WAIT-001 |
| Offer validity at acceptance | Waitlist checks expiry before transaction; transfer does not | No expiry guard | WAIT-001 / SCH-003 |
| Medical file ownership/attachment limits | Service counts/checks | FKs/storagePath unique; no per-patient limit or atomic attachment count assertion | PAT-003 |
| Note patient/doctor match appointment | Service creates from appointment | Independent FKs, no composite agreement constraint | Test every writer; DB-003 |
| Clinical/audit retention | Restrict/soft-delete patterns in some paths | Mixed Restrict/Cascade/SetNull | No approved retention/immutability policy; SEC-003 |

Cash-at-clinic appointments stay `PENDING_PAYMENT` until reception records the cash. The cash reservation deadline defaults to 30 minutes after appointment start (`CASH_PAYMENT_GRACE_MINUTES`); the existing expiry job releases overdue holds. Cash settlement, appointment confirmation, queue creation, status history, notification enqueue, and the staff audit entry run in one transaction. Reception check-in separately locks the appointment and requires a paid balance before writing check-in/history/queue-arrival state. This does not replace financial receipt/fiscalization requirements that may apply to the clinic.

The SQL overlap predicate excludes CANCELLED/NO_SHOW/RESCHEDULED/EXPIRED, so **COMPLETED still occupies its original interval**. That can preserve history but is different from a future-only capacity predicate. `CREATE EXTENSION btree_gist/pgcrypto` requires database privileges. SQL uses parameterized tagged raw query for doctor locking; no raw unsafe SQL input interpolation was found.

## Migration ledger

| Prisma migration | Main change / caveat |
| --- | --- |
| 20260827124102_init | Core tables/enums/FKs/indexes; overlap/state rules remain separate SQL |
| 20260915213000_staff_invitations | Invitation enums/table, issuer/accepted-user FK/unique |
| 20260918073824_transfer_offer_department_and_initiator | Adds required department_id without default/backfill; populated transfers can block upgrade |
| 20260919092712_visit_durations_waitlist_checkout | VisitTypeDuration, WaitlistEntry, checked_out_at |
| 20260920080356_patient_profile_details | Additional patient profile fields |
| 20261005020000_consultation_notes_doctor_offboarding | Structured notes and doctor deactivation metadata |
| 20261006000000_medical_documents | Medical metadata/FKs; no RLS enable statement |
| 20261007000000_trusted_devices_site_settings | Device/settings tables with RLS enabled, no browser policies |
| 20261015000000_global_doctor_fee_scopes | Nullable scoped fee FKs, reason, scope checks, normal/partial unique indexes |
| 20261015022630_global_doctor_fee | Drops old department index; renames new long fee index |
| 20261015023000_cleanup_legacy_fee_index | Drops the index renamed immediately above |
| 20261017000000_doctor_status_window | Return-time/reason/status-change timestamp |
| 20261018000000_earlier_appointment_waitlist | Optional existing-appointment FK/index for earlier requests |

Supabase SQL files: `20260826_auth_profiles_rls.sql` is the retained copy of the old trigger/selected-policy migration; its byte-identical duplicate was removed. `20260914220000_auth_signup_prerequisites.sql` replaces the trigger with explicit IDs/timestamps and a PATIENT prerequisite seed. `20261214000000_server_only_public_data_access.sql` adds deny-by-default RLS and privilege revocations across `public`. [apply-supabase](../../prisma/apply-supabase.ts) replays all files lexically with no migration ledger. Reapplication and deployment ordering need isolated verification.

## Repository discrepancies requiring confirmation

1. Prisma declares `@@index([doctorId, departmentId, visitType, effectiveFrom])`. The 20261015 sequence creates the long index (PostgreSQL truncates names), renames it, then drops that renamed index. This appears to leave schema/index drift. The original init unique index `consultation_fees_doctor_id_department_id_visit_type_effect_key` is not dropped in this sequence, while new scope-specific unique indexes also exist. Static inference only; inspect pg_indexes and Prisma diff on a disposable replay before a repair.
2. Supplemental integrity SQL has no Prisma migration tracking. A valid Prisma schema/migration ledger cannot prove exclusions/checks/trigger are installed.
3. `20261214000000_server_only_public_data_access.sql` enables RLS and installs restrictive deny policies for browser roles on every public table, with explicit coverage assertions for all 27 Prisma tables. Staging and production application and effective table/sequence grants were verified; an anonymous production patient request returned HTTP 401. Supabase Advisor review and authenticated-role direct PostgREST tests remain outstanding. See DB-002 and [security](../security/SECURITY_AUDIT.md).
4. `resultingAppointmentId`, `uploadedByUserId`, `updatedById` are scalar identifiers without corresponding FKs where noted in [relationships](RELATIONSHIPS.md).
5. UUID/updatedAt defaults are often Prisma client defaults, not database defaults. Newest auth trigger compensates explicitly; earlier trigger definitions do not.

## Transaction and operational gaps

Creation locks doctor but block/template/status changes do not consistently acquire that lock. Serializable retries are absent. Payment settlement is transactional but prior-state reads are not serialized. Check-in/consult/history/queue changes span commits. Version counters increment but are not matched for optimistic concurrency. Transfers and normal waitlist acceptance are multi-write workflows; documentation must not claim atomic swaps.

Seed deletes many tables without wrapping a transaction or comprehensively deleting newer restricted records, can create external Auth users and logs a password. It is unsuitable for production/bootstrap and can fail after partial deletes on populated modern schemas. Integration tests also delete appointment rows and depend on demo IDs/order.

Tasks DB-001/002/003, TEST-002, APT-001/003/004, PAY-002, WAIT-001. [Detailed tracker](../engineering/TASK_TRACKER.md).
