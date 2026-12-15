# Database design evidence

Evidence date: 2026-10-29 (Asia/Katmandu); branch `v1`; HEAD `60a23510395aee3bc7b3c80818ea002736eab06e`, with pre-existing working-tree changes. Definitions were inspected; no database was contacted. **IMPLEMENTED AND VERIFIED** below means schema/SQL source only; deployed constraints, indexes, grants and migration state are **UNKNOWN**.

The PostgreSQL datasource and Prisma generator are declared in [schema.prisma](../prisma/schema.prisma), lines 1–8. Runtime access uses [db.ts](../src/server/db.ts), `createPrismaClient`. Model names below are Prisma names; `@@map` in each model supplies its SQL table name.

## Entity, relation and index catalog

All 27 model definitions are included. Every row cites the relevant range in `prisma/schema.prisma`. Most models declare a UUID `id` primary key; exceptions are the two composite join keys and the settings key. The index column lists declared secondary/unique keys, not measured query-plan behavior.

| Entity and schema lines | Verified purpose and foreign-key relations | Declared unique keys / secondary indexes |
| --- | --- | --- |
| User, 151–172 | Application identity; optional patient/doctor profiles; roles, notifications, actor records and devices | Unique authSubject, email |
| Invitation, 174–195 | Required inviter User; optional accepted User | Unique acceptedUserId; unique (email, role, idempotencyKey); indexes (email, status), expiresAt |
| Role, 197–204 | Role code referenced by UserRole | Unique code |
| UserRole, 206–216 | Required User and Role | Composite PK (userId, roleId); index roleId |
| Department, 218–232 | Department catalog referenced by appointments, memberships, fees, offers and waitlist | Unique code, name |
| Patient, 234–271 | Optional User link allows a patient without an account; appointment/clinical/document parent | Unique userId, medicalRecordNo, phoneE164; index (familyName, givenName) |
| Doctor, 273–308 | Required User, optional creator User; schedule and clinical-status fields | Unique userId, licenseNo |
| VisitTypeDuration, 313–326 | Per-doctor bounds/defaults for a visit type | Unique (doctorId, visitType) |
| DoctorDepartment, 328–338 | Required Doctor and Department; isPrimary flag | Composite PK (doctorId, departmentId); index departmentId |
| ConsultationFee, 340–358 | Optional Doctor/Department links and GLOBAL/DOCTOR scope; effective-date price | Indexes (scope, visitType, effectiveFrom), (doctorId, departmentId, visitType, effectiveFrom); supplemental unique indexes below |
| AvailabilityRule, 360–374 | Required Doctor; recurring local times and effective dates | Index (doctorId, dayOfWeek, effectiveFrom) |
| ScheduleBlock, 376–390 | Required Doctor; optional creator User; absolute interval | Index (doctorId, startsAt, endsAt) |
| Appointment, 392–438 | Required Patient, Doctor and Department; status, interval, fee snapshot, hold and version | Unique publicReference, requestId; indexes (doctorId, startsAt), (patientId, startsAt), (departmentId, status, startsAt), (status, startsAt), (status, holdExpiresAt) |
| AppointmentStatusHistory, 440–454 | Required Appointment; optional actor User | Index (appointmentId, occurredAt) |
| TransferOffer, 456–476 | Required Appointment, from/to Doctors and Department; proposed interval/status/expiry | Index (appointmentId, status) |
| IntakeFile, 478–490 | Required Patient; optional Appointment; storage metadata | Index (patientId, createdAt); model presence does not prove a separate intake-file upload journey |
| QueueEntry, 492–504 | Required Appointment with unique association; arrival/call/completion fields | Unique appointmentId; index (queueDate, priorityScore, arrivedAt) |
| WaitlistEntry, 511–542 | Required Patient, Doctor, Department; optional current Appointment for earlier requests | Unique resultingAppointmentId; indexes (doctorId, preferredDate, status, priorityScore), (patientId, status), (status, notifyExpiresAt), currentAppointmentId |
| Payment, 544–560 | Required Appointment; provider/status, amount, currency and payload | Unique providerReference, idempotencyKey; index (appointmentId, status) |
| Notification, 562–577 | Required User; payload/channel/status/read timestamps | Index (userId, createdAt) |
| OutboxMessage, 579–594 | Required Notification, at most one outbox row per notification | Unique notificationId; index (status, availableAt) |
| DurationPrediction, 596–613 | Required Appointment and Doctor; versioned feature/prediction fields | Indexes (doctorId, modelVersion, createdAt), (appointmentId, createdAt) |
| AuditLog, 615–631 | Optional actor User; generic entity metadata | Indexes (entityType, entityId, occurredAt), (actorUserId, occurredAt) |
| ConsultationNote, 635–660 | Required Appointment, Doctor and Patient; draft/finalized content and version | Unique appointmentId; indexes (patientId, status, finalizedAt), (doctorId, updatedAt) |
| MedicalDocument, 669–687 | Required Patient; optional Appointment; object metadata and deletion marker | Unique storagePath; indexes (patientId, createdAt), appointmentId |
| TrustedDevice, 691–703 | Required User; hashed token and expiry/revocation | Unique tokenHash; index (userId, expiresAt) |
| SiteSetting, 706–713 | Keyed JSON configuration | String key PK; no secondary index declared |

The following apparent identifiers are scalar fields without declared Prisma relations: `WaitlistEntry.resultingAppointmentId`, `MedicalDocument.uploadedByUserId`, `SiteSetting.updatedById`, and `AuditLog.entityId`. They are not drawn as foreign-key edges. A generic audit entity is not a foreign key to every audited table. Sources: schema lines 525,621,672–680,706–711.

## ER diagram source

This is the declared relational model, not a live introspection result. Optional cardinalities reflect nullable foreign keys; join models express many-to-many relationships. All edges are supported by the model ranges above. SiteSetting is intentionally standalone because its updater ID is not a declared relation.

```mermaid
erDiagram
  User ||--o{ UserRole : has
  Role ||--o{ UserRole : grants
  User o|--o| Patient : account
  User ||--o| Doctor : account
  User o|--o{ Doctor : creates
  User ||--o{ Invitation : invites
  User o|--o| Invitation : accepts
  Doctor ||--o{ DoctorDepartment : belongs
  Department ||--o{ DoctorDepartment : includes
  Doctor ||--o{ VisitTypeDuration : configures
  Doctor o|--o{ ConsultationFee : overrides
  Department o|--o{ ConsultationFee : scopes
  Doctor ||--o{ AvailabilityRule : schedules
  Doctor ||--o{ ScheduleBlock : blocks
  User o|--o{ ScheduleBlock : creates
  Patient ||--o{ Appointment : books
  Doctor ||--o{ Appointment : assigned
  Department ||--o{ Appointment : categorizes
  Appointment ||--o{ AppointmentStatusHistory : records
  User o|--o{ AppointmentStatusHistory : acts
  Appointment ||--o| QueueEntry : queues
  Appointment ||--o{ Payment : charges
  Appointment ||--o{ TransferOffer : proposes
  Doctor ||--o{ TransferOffer : from_doctor
  Doctor ||--o{ TransferOffer : to_doctor
  Department ||--o{ TransferOffer : destination
  Patient ||--o{ WaitlistEntry : requests
  Doctor ||--o{ WaitlistEntry : serves
  Department ||--o{ WaitlistEntry : categorizes
  Appointment o|--o{ WaitlistEntry : current_booking
  Patient ||--o{ IntakeFile : owns
  Appointment o|--o{ IntakeFile : attaches
  Patient ||--o{ MedicalDocument : owns
  Appointment o|--o{ MedicalDocument : attaches
  Appointment ||--o| ConsultationNote : documents
  Doctor ||--o{ ConsultationNote : authors
  Patient ||--o{ ConsultationNote : receives
  Appointment ||--o{ DurationPrediction : predicts
  Doctor ||--o{ DurationPrediction : contextualizes
  User ||--o{ Notification : receives
  Notification ||--o| OutboxMessage : dispatch_record
  User o|--o{ AuditLog : acts
  User ||--o{ TrustedDevice : trusts
  SiteSetting {
    string key PK
  }
```

The diagram is source-reviewed; rendered layout and renderer compatibility are **UNVERIFIED**.

## Referential behavior

Explicit `onDelete` rules matter independently of diagram cardinality. Examples: Appointment links to Patient/Doctor/Department are Restrict (schema 419–421); AppointmentStatusHistory and QueueEntry cascade with Appointment (449,500); ConsultationNote restricts parent deletion (653–655); MedicalDocument's optional appointment becomes null (682); Patient's optional user becomes null (262). Other declared actions are available in the model ranges. This is not a tested retention, legal-erasure or backup policy.

## Supplemental integrity SQL

**IMPLEMENTED BUT NOT TESTED.** [postgres_integrity.sql](../prisma/sql/postgres_integrity.sql) is applied by a separate script, [apply-integrity.ts](../prisma/apply-integrity.ts), lines 6–13. Ordinary Prisma migration execution alone is not evidence this file ran.

| SQL definition | Source lines | Exact scope and limitation |
| --- | --- | --- |
| Extension declarations | 2–3 | btree_gist and pgcrypto requested; availability/privileges unknown |
| Availability checks | 5–31 | Weekday 0–6; local start before end; interval 5–60; optional end date not before start |
| Interval checks | 33–45 | ScheduleBlock start before end; Appointment start before end and positive estimated duration |
| Doctor overlap exclusion | 47–54 | Same doctor cannot have overlapping half-open timestamptz ranges when status is not CANCELLED, NO_SHOW, RESCHEDULED or EXPIRED. COMPLETED is still included in the predicate. No equivalent patient-wide overlap exclusion is declared here. |
| Amount/currency checks | 56–75 | Nonnegative Payment/ConsultationFee amounts; Payment currency has three uppercase letters |
| Update transition guard | 77–96 | Whitelists changed appointment statuses on UPDATE; does not constrain initial inserts or unchanged status updates |

The trigger permits HELD to PENDING_PAYMENT/EXPIRED/CANCELLED; PENDING_PAYMENT to CONFIRMED/CANCELLED/EXPIRED; CONFIRMED to CHECKED_IN/CANCELLED/RESCHEDULED/NO_SHOW; CHECKED_IN to IN_CONSULTATION/CANCELLED; IN_CONSULTATION to COMPLETED. This whitelist is not proof that every transition has a corresponding API action.

The fee migration [20261015000000_global_doctor_fee_scopes/migration.sql](../prisma/migrations/20261015000000_global_doctor_fee_scopes/migration.sql), lines 14–27, defines partial unique schedules for doctor-specific and global fees, plus a scope-field check: GLOBAL requires both links null and DOCTOR requires both nonnull. Subsequent [fee index migration](../prisma/migrations/20261015022630_global_doctor_fee/migration.sql), lines 1–5, and [cleanup migration](../prisma/migrations/20261015023000_cleanup_legacy_fee_index/migration.sql), line 1, rename/drop fee indexes. Exact deployed catalog names and successful replay are **UNKNOWN**.

## Policy and consistency boundaries

**PARTIALLY IMPLEMENTED AT AUDIT TIME:** RLS SQL covered selected tables in [auth_profiles_rls.sql](../supabase/migrations/20260826_auth_profiles_rls.sql), lines 55–144. RLS enabling statements also occurred in the trusted-device/settings migration. Comparable consultation-note/document policy coverage was not found in that migration search. This does not establish deployed exposure: effective roles, grants, policies and storage configuration are **UNKNOWN**.

A foreign key on each of an appointment's doctor/department columns does not itself enforce a matching DoctorDepartment membership. Likewise separate note doctor/patient foreign keys do not assert they match the linked appointment. The service performs some such checks, but the schema is not a complete cross-entity clinical invariant specification. A `version` field does not automatically provide compare-and-swap protection. Resulting behavior must be tested as specified in [evaluation-plan.md](evaluation-plan.md).
