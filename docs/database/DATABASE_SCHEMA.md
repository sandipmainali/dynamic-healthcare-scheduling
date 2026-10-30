# Database schema catalog

Baseline 2026-10-17, v1 / 6e518ac. Sources: [schema](../../prisma/schema.prisma), [migrations](../../prisma/migrations). Repository schema does not establish live database state. Schema validation passed; migration replay/drift NOT EXECUTED.

27 models; 20 enums. PostgreSQL provider; ignored generated client in src/generated/prisma. Prisma UUID defaults/@updatedAt are client behavior; raw SQL must supply values when DDL lacks defaults.

Annotations below are copied from the schema. ? is nullable; [] denotes a relation collection here. @map/@@map: SQL names; @db: native type; @id/@@id: primary key; @unique/@@unique: uniqueness; @@index: index. Relations identify FK fields/targets/delete policy. UUID scalars alone do not imply FKs.

| Model | SQL table | Purpose |
| --- | --- | --- |
| [User](#user) | users | Application identity/status linked to Supabase. |
| [Invitation](#invitation) | invitations | Staff invitation issuer/role/expiration/acceptance. |
| [Role](#role) | roles | Role codes. |
| [UserRole](#userrole) | user_roles | User-role membership. |
| [Department](#department) | departments | Clinical department. |
| [Patient](#patient) | patients | Patient identity/contact/health/insurance profile. |
| [Doctor](#doctor) | doctors | Clinician licensing/status/profile/offboarding. |
| [VisitTypeDuration](#visittypeduration) | visit_type_durations | Per-doctor visit-type duration bounds. |
| [DoctorDepartment](#doctordepartment) | doctor_departments | Doctor-department membership. |
| [ConsultationFee](#consultationfee) | consultation_fees | Effective global or doctor/department fee. |
| [AvailabilityRule](#availabilityrule) | availability_rules | Recurring effective-dated working window. |
| [ScheduleBlock](#scheduleblock) | schedule_blocks | Dated absence/break/administrative interval. |
| [Appointment](#appointment) | appointments | Reserved clinical visit, intake, quoted fee and state. |
| [AppointmentStatusHistory](#appointmentstatushistory) | appointment_status_history | Explicit state-transition history. |
| [TransferOffer](#transferoffer) | transfer_offers | Proposed doctor/department/time transfer. |
| [IntakeFile](#intakefile) | intake_files | Legacy intake metadata; no active workflow found. |
| [QueueEntry](#queueentry) | queue_entries | One appointment queue row. |
| [WaitlistEntry](#waitlistentry) | waitlist_entries | Preferred-day or earlier-slot request. |
| [Payment](#payment) | payments | Provider attempt and minor-unit ledger. |
| [Notification](#notification) | notifications | User notification/read/delivery metadata. |
| [OutboxMessage](#outboxmessage) | outbox_messages | Persisted delivery work; processor incomplete. |
| [DurationPrediction](#durationprediction) | duration_predictions | Heuristic estimate; actual duration not populated. |
| [AuditLog](#auditlog) | audit_logs | Selected action metadata, not immutable. |
| [ConsultationNote](#consultationnote) | consultation_notes | Draft/finalized note with private doctor field. |
| [MedicalDocument](#medicaldocument) | medical_documents | Private storage metadata and optional visit link. |
| [TrustedDevice](#trusteddevice) | trusted_devices | Hashed 24-hour MFA trust token. |
| [SiteSetting](#sitesetting) | site_settings | JSON setting by key (login branding). |

## User

Application identity/status linked to Supabase.

| Field | Prisma type | Native/default/key/relation annotations |
| --- | --- | --- |
| id | String | @id @default(uuid()) @db.Uuid |
| authSubject | String | @unique @map("auth_subject") @db.Uuid |
| email | String | @unique @db.VarChar(320) |
| displayName | String? | @map("display_name") @db.VarChar(160) |
| status | UserStatus | @default(ACTIVE) |
| createdAt | DateTime | @default(now()) @map("created_at") @db.Timestamptz(6) |
| updatedAt | DateTime | @updatedAt @map("updated_at") @db.Timestamptz(6) |
| roles | UserRole[] | ? |
| patient | Patient? | ? |
| doctor | Doctor? | ? |
| appointmentEvents | AppointmentStatusHistory[] | @relation("AppointmentEventActor") |
| notifications | Notification[] | ? |
| audits | AuditLog[] | @relation("AuditActor") |
| createdBlocks | ScheduleBlock[] | @relation("BlockCreator") |
| createdDoctors | Doctor[] | @relation("DoctorCreatedBy") |
| sentInvitations | Invitation[] | @relation("InvitationInviter") |
| acceptedInvitation | Invitation? | @relation("InvitationAcceptedUser") |
| trustedDevices | TrustedDevice[] | ? |

Table mapping/composite keys/indexes:

- @@map("users")

## Invitation

Staff invitation issuer/role/expiration/acceptance.

| Field | Prisma type | Native/default/key/relation annotations |
| --- | --- | --- |
| id | String | @id @default(uuid()) @db.Uuid |
| email | String | @db.VarChar(320) |
| role | InvitationRole | ? |
| status | InvitationStatus | @default(PENDING) |
| expiresAt | DateTime | @map("expires_at") @db.Timestamptz(6) |
| revokedAt | DateTime? | @map("revoked_at") @db.Timestamptz(6) |
| acceptedAt | DateTime? | @map("accepted_at") @db.Timestamptz(6) |
| lastSentAt | DateTime? | @map("last_sent_at") @db.Timestamptz(6) |
| idempotencyKey | String | @map("idempotency_key") @db.Uuid |
| invitedById | String | @map("invited_by_id") @db.Uuid |
| acceptedUserId | String? | @unique @map("accepted_user_id") @db.Uuid |
| createdAt | DateTime | @default(now()) @map("created_at") @db.Timestamptz(6) |
| updatedAt | DateTime | @updatedAt @map("updated_at") @db.Timestamptz(6) |
| invitedBy | User | @relation("InvitationInviter", fields: [invitedById], references: [id], onDelete: Restrict) |
| acceptedUser | User? | @relation("InvitationAcceptedUser", fields: [acceptedUserId], references: [id], onDelete: SetNull) |

Table mapping/composite keys/indexes:

- @@unique([email, role, idempotencyKey])
- @@index([email, status])
- @@index([expiresAt])
- @@map("invitations")

## Role

Role codes.

| Field | Prisma type | Native/default/key/relation annotations |
| --- | --- | --- |
| id | String | @id @default(uuid()) @db.Uuid |
| code | String | @unique @db.VarChar(64) |
| description | String? | @db.VarChar(255) |
| users | UserRole[] | ? |

Table mapping/composite keys/indexes:

- @@map("roles")

## UserRole

User-role membership.

| Field | Prisma type | Native/default/key/relation annotations |
| --- | --- | --- |
| userId | String | @map("user_id") @db.Uuid |
| roleId | String | @map("role_id") @db.Uuid |
| assignedAt | DateTime | @default(now()) @map("assigned_at") @db.Timestamptz(6) |
| user | User | @relation(fields: [userId], references: [id], onDelete: Cascade) |
| role | Role | @relation(fields: [roleId], references: [id], onDelete: Restrict) |

Table mapping/composite keys/indexes:

- @@id([userId, roleId])
- @@index([roleId])
- @@map("user_roles")

## Department

Clinical department.

| Field | Prisma type | Native/default/key/relation annotations |
| --- | --- | --- |
| id | String | @id @default(uuid()) @db.Uuid |
| code | String | @unique @db.VarChar(32) |
| name | String | @unique @db.VarChar(120) |
| description | String? | @db.Text |
| active | Boolean | @default(true) |
| doctors | DoctorDepartment[] | ? |
| appointments | Appointment[] | ? |
| fees | ConsultationFee[] | ? |
| transferOffers | TransferOffer[] | ? |
| waitlistEntries | WaitlistEntry[] | ? |
| createdAt | DateTime | @default(now()) @map("created_at") @db.Timestamptz(6) |

Table mapping/composite keys/indexes:

- @@map("departments")

## Patient

Patient identity/contact/health/insurance profile.

| Field | Prisma type | Native/default/key/relation annotations |
| --- | --- | --- |
| id | String | @id @default(uuid()) @db.Uuid |
| userId | String? | @unique @map("user_id") @db.Uuid |
| medicalRecordNo | String | @unique @map("medical_record_no") @db.VarChar(40) |
| givenName | String | @map("given_name") @db.VarChar(100) |
| familyName | String | @map("family_name") @db.VarChar(100) |
| dateOfBirth | DateTime? | @map("date_of_birth") @db.Date |
| gender | Gender | @default(UNDISCLOSED) |
| bloodGroup | String? | @map("blood_group") @db.VarChar(8) |
| phoneE164 | String? | @unique @map("phone_e164") @db.VarChar(20) |
| preferredLocale | String | @default("en") @map("preferred_locale") @db.VarChar(10) |
| addressLine1 | String? | @map("address_line1") @db.VarChar(200) |
| addressLine2 | String? | @map("address_line2") @db.VarChar(200) |
| city | String? | @db.VarChar(100) |
| stateProvince | String? | @map("state_province") @db.VarChar(100) |
| postalCode | String? | @map("postal_code") @db.VarChar(20) |
| country | String? | @db.VarChar(100) |
| emergencyContactName | String? | @map("emergency_contact_name") @db.VarChar(150) |
| emergencyContactPhone | String? | @map("emergency_contact_phone") @db.VarChar(20) |
| emergencyContactRelation | String? | @map("emergency_contact_relation") @db.VarChar(60) |
| allergies | String? | @db.Text |
| chronicConditions | String? | @map("chronic_conditions") @db.Text |
| currentMedications | String? | @map("current_medications") @db.Text |
| insuranceProvider | String? | @map("insurance_provider") @db.VarChar(150) |
| insurancePolicyNo | String? | @map("insurance_policy_no") @db.VarChar(80) |
| profileCompletedAt | DateTime? | @map("profile_completed_at") @db.Timestamptz(6) |
| createdAt | DateTime | @default(now()) @map("created_at") @db.Timestamptz(6) |
| updatedAt | DateTime | @updatedAt @map("updated_at") @db.Timestamptz(6) |
| user | User? | @relation(fields: [userId], references: [id], onDelete: SetNull) |
| appointments | Appointment[] | ? |
| intakeFiles | IntakeFile[] | ? |
| waitlistEntries | WaitlistEntry[] | ? |
| consultationNotes | ConsultationNote[] | ? |
| medicalDocuments | MedicalDocument[] | ? |

Table mapping/composite keys/indexes:

- @@index([familyName, givenName])
- @@map("patients")

## Doctor

Clinician licensing/status/profile/offboarding.

| Field | Prisma type | Native/default/key/relation annotations |
| --- | --- | --- |
| id | String | @id @default(uuid()) @db.Uuid |
| userId | String | @unique @map("user_id") @db.Uuid |
| licenseNo | String | @unique @map("license_no") @db.VarChar(80) |
| consultationTimezone | String | @default("Asia/Kathmandu") @map("consultation_timezone") @db.VarChar(64) |
| defaultDurationMinutes | Int | @default(25) @map("default_duration_minutes") |
| clinicalStatus | DoctorClinicalStatus | @default(AVAILABLE) @map("clinical_status") |
| statusUntil | DateTime? | @map("status_until") @db.Timestamptz(6) |
| statusReason | String? | @map("status_reason") @db.VarChar(500) |
| statusChangedAt | DateTime? | @map("status_changed_at") @db.Timestamptz(6) |
| education | String? | @db.VarChar(255) |
| specialization | String? | @db.VarChar(160) |
| experienceYears | Int? | @map("experience_years") |
| photoUrl | String? | @map("photo_url") @db.VarChar(500) |
| active | Boolean | @default(true) |
| deactivatedAt | DateTime? | @map("deactivated_at") @db.Timestamptz(6) |
| deactivationReason | String? | @map("deactivation_reason") @db.VarChar(500) |
| createdById | String? | @map("created_by_id") @db.Uuid |
| createdAt | DateTime | @default(now()) @map("created_at") @db.Timestamptz(6) |
| user | User | @relation(fields: [userId], references: [id], onDelete: Restrict) |
| createdBy | User? | @relation("DoctorCreatedBy", fields: [createdById], references: [id], onDelete: SetNull) |
| departments | DoctorDepartment[] | ? |
| availabilityRules | AvailabilityRule[] | ? |
| scheduleBlocks | ScheduleBlock[] | ? |
| appointments | Appointment[] | ? |
| predictions | DurationPrediction[] | ? |
| outgoingTransfers | TransferOffer[] | @relation("TransferFromDoctor") |
| incomingTransfers | TransferOffer[] | @relation("TransferToDoctor") |
| fees | ConsultationFee[] | ? |
| visitDurations | VisitTypeDuration[] | ? |
| waitlistEntries | WaitlistEntry[] | ? |
| consultationNotes | ConsultationNote[] | ? |

Table mapping/composite keys/indexes:

- @@map("doctors")

## VisitTypeDuration

Per-doctor visit-type duration bounds.

| Field | Prisma type | Native/default/key/relation annotations |
| --- | --- | --- |
| id | String | @id @default(uuid()) @db.Uuid |
| doctorId | String | @map("doctor_id") @db.Uuid |
| visitType | VisitType | @map("visit_type") |
| minMinutes | Int | @map("min_minutes") |
| maxMinutes | Int | @map("max_minutes") |
| defaultMinutes | Int | @map("default_minutes") |
| createdAt | DateTime | @default(now()) @map("created_at") @db.Timestamptz(6) |
| updatedAt | DateTime | @updatedAt @map("updated_at") @db.Timestamptz(6) |
| doctor | Doctor | @relation(fields: [doctorId], references: [id], onDelete: Cascade) |

Table mapping/composite keys/indexes:

- @@unique([doctorId, visitType])
- @@map("visit_type_durations")

## DoctorDepartment

Doctor-department membership.

| Field | Prisma type | Native/default/key/relation annotations |
| --- | --- | --- |
| doctorId | String | @map("doctor_id") @db.Uuid |
| departmentId | String | @map("department_id") @db.Uuid |
| isPrimary | Boolean | @default(false) @map("is_primary") |
| doctor | Doctor | @relation(fields: [doctorId], references: [id], onDelete: Cascade) |
| department | Department | @relation(fields: [departmentId], references: [id], onDelete: Restrict) |

Table mapping/composite keys/indexes:

- @@id([doctorId, departmentId])
- @@index([departmentId])
- @@map("doctor_departments")

## ConsultationFee

Effective global or doctor/department fee.

| Field | Prisma type | Native/default/key/relation annotations |
| --- | --- | --- |
| id | String | @id @default(uuid()) @db.Uuid |
| scope | FeeScope | @default(DOCTOR) |
| doctorId | String? | @map("doctor_id") @db.Uuid |
| departmentId | String? | @map("department_id") @db.Uuid |
| visitType | VisitType | @map("visit_type") |
| amountMinor | Int | @map("amount_minor") |
| currency | String | @default("NPR") @db.Char(3) |
| effectiveFrom | DateTime | @map("effective_from") @db.Date |
| effectiveTo | DateTime? | @map("effective_to") @db.Date |
| reasonCode | String | @default("ANNUAL_REVIEW") @map("reason_code") @db.VarChar(60) |
| reasonNote | String? | @map("reason_note") @db.VarChar(500) |
| doctor | Doctor? | @relation(fields: [doctorId], references: [id], onDelete: Cascade) |
| department | Department? | @relation(fields: [departmentId], references: [id], onDelete: Restrict) |

Table mapping/composite keys/indexes:

- @@index([scope, visitType, effectiveFrom])
- @@index([doctorId, departmentId, visitType, effectiveFrom])
- @@map("consultation_fees")

## AvailabilityRule

Recurring effective-dated working window.

| Field | Prisma type | Native/default/key/relation annotations |
| --- | --- | --- |
| id | String | @id @default(uuid()) @db.Uuid |
| doctorId | String | @map("doctor_id") @db.Uuid |
| dayOfWeek | Int | @map("day_of_week") |
| startLocalTime | DateTime | @map("start_local_time") @db.Time(0) |
| endLocalTime | DateTime | @map("end_local_time") @db.Time(0) |
| effectiveFrom | DateTime | @map("effective_from") @db.Date |
| effectiveTo | DateTime? | @map("effective_to") @db.Date |
| slotIntervalMinutes | Int | @default(5) @map("slot_interval_minutes") |
| active | Boolean | @default(true) |
| doctor | Doctor | @relation(fields: [doctorId], references: [id], onDelete: Cascade) |

Table mapping/composite keys/indexes:

- @@index([doctorId, dayOfWeek, effectiveFrom])
- @@map("availability_rules")

## ScheduleBlock

Dated absence/break/administrative interval.

| Field | Prisma type | Native/default/key/relation annotations |
| --- | --- | --- |
| id | String | @id @default(uuid()) @db.Uuid |
| doctorId | String | @map("doctor_id") @db.Uuid |
| startsAt | DateTime | @map("starts_at") @db.Timestamptz(6) |
| endsAt | DateTime | @map("ends_at") @db.Timestamptz(6) |
| kind | BlockKind | ? |
| reason | String? | @db.VarChar(500) |
| createdById | String? | @map("created_by_id") @db.Uuid |
| createdAt | DateTime | @default(now()) @map("created_at") @db.Timestamptz(6) |
| doctor | Doctor | @relation(fields: [doctorId], references: [id], onDelete: Cascade) |
| createdBy | User? | @relation("BlockCreator", fields: [createdById], references: [id], onDelete: SetNull) |

Table mapping/composite keys/indexes:

- @@index([doctorId, startsAt, endsAt])
- @@map("schedule_blocks")

## Appointment

Reserved clinical visit, intake, quoted fee and state.

| Field | Prisma type | Native/default/key/relation annotations |
| --- | --- | --- |
| id | String | @id @default(uuid()) @db.Uuid |
| publicReference | String | @unique @map("public_reference") @db.VarChar(40) |
| requestId | String? | @unique @map("request_id") @db.Uuid |
| patientId | String | @map("patient_id") @db.Uuid |
| doctorId | String | @map("doctor_id") @db.Uuid |
| departmentId | String | @map("department_id") @db.Uuid |
| visitType | VisitType | @map("visit_type") |
| status | AppointmentStatus | @default(HELD) |
| priority | AppointmentPriority | @default(ROUTINE) |
| startsAt | DateTime | @map("starts_at") @db.Timestamptz(6) |
| endsAt | DateTime | @map("ends_at") @db.Timestamptz(6) |
| estimatedMinutes | Int | @map("estimated_minutes") |
| holdExpiresAt | DateTime? | @map("hold_expires_at") @db.Timestamptz(6) |
| attendanceConfirmedAt | DateTime? | @map("attendance_confirmed_at") @db.Timestamptz(6) |
| delayMinutes | Int | @default(0) @map("delay_minutes") |
| etaStartsAt | DateTime? | @map("eta_starts_at") @db.Timestamptz(6) |
| reason | String? | @db.VarChar(1000) |
| consultationNote | String? | @map("consultation_note") @db.Text |
| intakeAnswers | Json? | @map("intake_answers") |
| checkedInAt | DateTime? | @map("checked_in_at") @db.Timestamptz(6) |
| checkedOutAt | DateTime? | @map("checked_out_at") @db.Timestamptz(6) |
| consultationFeeMinor | Int | @default(0) @map("consultation_fee_minor") |
| feeCurrency | String | @default("NPR") @map("fee_currency") @db.Char(3) |
| version | Int | @default(1) |
| createdAt | DateTime | @default(now()) @map("created_at") @db.Timestamptz(6) |
| updatedAt | DateTime | @updatedAt @map("updated_at") @db.Timestamptz(6) |
| patient | Patient | @relation(fields: [patientId], references: [id], onDelete: Restrict) |
| doctor | Doctor | @relation(fields: [doctorId], references: [id], onDelete: Restrict) |
| department | Department | @relation(fields: [departmentId], references: [id], onDelete: Restrict) |
| statusHistory | AppointmentStatusHistory[] | ? |
| queueEntry | QueueEntry? | ? |
| payments | Payment[] | ? |
| predictions | DurationPrediction[] | ? |
| transferOffers | TransferOffer[] | ? |
| intakeFiles | IntakeFile[] | ? |
| consultationNoteRecord | ConsultationNote? | ? |
| documents | MedicalDocument[] | ? |
| earlierWaitlistEntries | WaitlistEntry[] | @relation("WaitlistCurrentAppointment") |

Table mapping/composite keys/indexes:

- @@index([doctorId, startsAt])
- @@index([patientId, startsAt])
- @@index([departmentId, status, startsAt])
- @@index([status, startsAt])
- @@index([status, holdExpiresAt])
- @@map("appointments")

## AppointmentStatusHistory

Explicit state-transition history.

| Field | Prisma type | Native/default/key/relation annotations |
| --- | --- | --- |
| id | String | @id @default(uuid()) @db.Uuid |
| appointmentId | String | @map("appointment_id") @db.Uuid |
| fromStatus | AppointmentStatus? | @map("from_status") |
| toStatus | AppointmentStatus | @map("to_status") |
| reason | String? | @db.VarChar(500) |
| actorType | ActorType | @default(USER) @map("actor_type") |
| actorUserId | String? | @map("actor_user_id") @db.Uuid |
| occurredAt | DateTime | @default(now()) @map("occurred_at") @db.Timestamptz(6) |
| appointment | Appointment | @relation(fields: [appointmentId], references: [id], onDelete: Cascade) |
| actorUser | User? | @relation("AppointmentEventActor", fields: [actorUserId], references: [id], onDelete: SetNull) |

Table mapping/composite keys/indexes:

- @@index([appointmentId, occurredAt])
- @@map("appointment_status_history")

## TransferOffer

Proposed doctor/department/time transfer.

| Field | Prisma type | Native/default/key/relation annotations |
| --- | --- | --- |
| id | String | @id @default(uuid()) @db.Uuid |
| appointmentId | String | @map("appointment_id") @db.Uuid |
| fromDoctorId | String | @map("from_doctor_id") @db.Uuid |
| toDoctorId | String | @map("to_doctor_id") @db.Uuid |
| departmentId | String | @map("department_id") @db.Uuid |
| initiatedBy | TransferInitiator | @default(SYSTEM) @map("initiated_by") |
| reason | String? | @db.VarChar(500) |
| proposedStartsAt | DateTime | @map("proposed_starts_at") @db.Timestamptz(6) |
| proposedEndsAt | DateTime | @map("proposed_ends_at") @db.Timestamptz(6) |
| status | TransferOfferStatus | @default(OFFERED) |
| expiresAt | DateTime | @map("expires_at") @db.Timestamptz(6) |
| createdAt | DateTime | @default(now()) @map("created_at") @db.Timestamptz(6) |
| appointment | Appointment | @relation(fields: [appointmentId], references: [id], onDelete: Cascade) |
| fromDoctor | Doctor | @relation("TransferFromDoctor", fields: [fromDoctorId], references: [id], onDelete: Restrict) |
| toDoctor | Doctor | @relation("TransferToDoctor", fields: [toDoctorId], references: [id], onDelete: Restrict) |
| department | Department | @relation(fields: [departmentId], references: [id], onDelete: Restrict) |

Table mapping/composite keys/indexes:

- @@index([appointmentId, status])
- @@map("transfer_offers")

## IntakeFile

Legacy intake metadata; no active workflow found.

| Field | Prisma type | Native/default/key/relation annotations |
| --- | --- | --- |
| id | String | @id @default(uuid()) @db.Uuid |
| patientId | String | @map("patient_id") @db.Uuid |
| appointmentId | String? | @map("appointment_id") @db.Uuid |
| storagePath | String | @map("storage_path") @db.VarChar(500) |
| contentType | String | @map("content_type") @db.VarChar(120) |
| createdAt | DateTime | @default(now()) @map("created_at") @db.Timestamptz(6) |
| patient | Patient | @relation(fields: [patientId], references: [id], onDelete: Cascade) |
| appointment | Appointment? | @relation(fields: [appointmentId], references: [id], onDelete: SetNull) |

Table mapping/composite keys/indexes:

- @@index([patientId, createdAt])
- @@map("intake_files")

## QueueEntry

One appointment queue row.

| Field | Prisma type | Native/default/key/relation annotations |
| --- | --- | --- |
| id | String | @id @default(uuid()) @db.Uuid |
| appointmentId | String | @unique @map("appointment_id") @db.Uuid |
| queueDate | DateTime | @map("queue_date") @db.Date |
| priorityScore | Int | @default(0) @map("priority_score") |
| arrivedAt | DateTime? | @map("arrived_at") @db.Timestamptz(6) |
| calledAt | DateTime? | @map("called_at") @db.Timestamptz(6) |
| completedAt | DateTime? | @map("completed_at") @db.Timestamptz(6) |
| appointment | Appointment | @relation(fields: [appointmentId], references: [id], onDelete: Cascade) |

Table mapping/composite keys/indexes:

- @@index([queueDate, priorityScore, arrivedAt])
- @@map("queue_entries")

## WaitlistEntry

Preferred-day or earlier-slot request.

| Field | Prisma type | Native/default/key/relation annotations |
| --- | --- | --- |
| id | String | @id @default(uuid()) @db.Uuid |
| patientId | String | @map("patient_id") @db.Uuid |
| doctorId | String | @map("doctor_id") @db.Uuid |
| departmentId | String | @map("department_id") @db.Uuid |
| visitType | VisitType | @map("visit_type") |
| priority | AppointmentPriority | @default(ROUTINE) |
| preferredDate | DateTime | @map("preferred_date") @db.Date |
| status | WaitlistStatus | @default(WAITING) |
| priorityScore | Int | @default(0) @map("priority_score") |
| notifiedAt | DateTime? | @map("notified_at") @db.Timestamptz(6) |
| notifyExpiresAt | DateTime? | @map("notify_expires_at") @db.Timestamptz(6) |
| offeredStartsAt | DateTime? | @map("offered_starts_at") @db.Timestamptz(6) |
| offeredEndsAt | DateTime? | @map("offered_ends_at") @db.Timestamptz(6) |
| resultingAppointmentId | String? | @unique @map("resulting_appointment_id") @db.Uuid |
| currentAppointmentId | String? | @map("current_appointment_id") @db.Uuid |
| reason | String? | @db.VarChar(500) |
| createdAt | DateTime | @default(now()) @map("created_at") @db.Timestamptz(6) |
| updatedAt | DateTime | @updatedAt @map("updated_at") @db.Timestamptz(6) |
| currentAppointment | Appointment? | @relation("WaitlistCurrentAppointment", fields: [currentAppointmentId], references: [id], onDelete: SetNull) |
| patient | Patient | @relation(fields: [patientId], references: [id], onDelete: Cascade) |
| doctor | Doctor | @relation(fields: [doctorId], references: [id], onDelete: Cascade) |
| department | Department | @relation(fields: [departmentId], references: [id], onDelete: Restrict) |

Table mapping/composite keys/indexes:

- @@index([doctorId, preferredDate, status, priorityScore])
- @@index([patientId, status])
- @@index([status, notifyExpiresAt])
- @@index([currentAppointmentId])
- @@map("waitlist_entries")

## Payment

Provider attempt and minor-unit ledger.

| Field | Prisma type | Native/default/key/relation annotations |
| --- | --- | --- |
| id | String | @id @default(uuid()) @db.Uuid |
| appointmentId | String | @map("appointment_id") @db.Uuid |
| provider | PaymentProvider | ? |
| providerReference | String | @unique @map("provider_reference") @db.VarChar(255) |
| status | PaymentStatus | @default(PENDING) |
| amountMinor | Int | @map("amount_minor") |
| currency | String | @db.Char(3) |
| idempotencyKey | String | @unique @map("idempotency_key") @db.Uuid |
| providerPayload | Json? | @map("provider_payload") |
| paidAt | DateTime? | @map("paid_at") @db.Timestamptz(6) |
| createdAt | DateTime | @default(now()) @map("created_at") @db.Timestamptz(6) |
| appointment | Appointment | @relation(fields: [appointmentId], references: [id], onDelete: Restrict) |

Table mapping/composite keys/indexes:

- @@index([appointmentId, status])
- @@map("payments")

## Notification

User notification/read/delivery metadata.

| Field | Prisma type | Native/default/key/relation annotations |
| --- | --- | --- |
| id | String | @id @default(uuid()) @db.Uuid |
| userId | String | @map("user_id") @db.Uuid |
| channel | NotificationChannel | ? |
| templateKey | String | @map("template_key") @db.VarChar(100) |
| payload | Json | ? |
| status | DeliveryStatus | @default(PENDING) |
| readAt | DateTime? | @map("read_at") @db.Timestamptz(6) |
| sentAt | DateTime? | @map("sent_at") @db.Timestamptz(6) |
| createdAt | DateTime | @default(now()) @map("created_at") @db.Timestamptz(6) |
| user | User | @relation(fields: [userId], references: [id], onDelete: Cascade) |
| outbox | OutboxMessage? | ? |

Table mapping/composite keys/indexes:

- @@index([userId, createdAt])
- @@map("notifications")

## OutboxMessage

Persisted delivery work; processor incomplete.

| Field | Prisma type | Native/default/key/relation annotations |
| --- | --- | --- |
| id | String | @id @default(uuid()) @db.Uuid |
| notificationId | String | @unique @map("notification_id") @db.Uuid |
| topic | String | @db.VarChar(160) |
| payload | Json | ? |
| status | DeliveryStatus | @default(PENDING) |
| attemptCount | Int | @default(0) @map("attempt_count") |
| availableAt | DateTime | @default(now()) @map("available_at") @db.Timestamptz(6) |
| lockedAt | DateTime? | @map("locked_at") @db.Timestamptz(6) |
| lastError | String? | @map("last_error") @db.Text |
| createdAt | DateTime | @default(now()) @map("created_at") @db.Timestamptz(6) |
| notification | Notification | @relation(fields: [notificationId], references: [id], onDelete: Cascade) |

Table mapping/composite keys/indexes:

- @@index([status, availableAt])
- @@map("outbox_messages")

## DurationPrediction

Heuristic estimate; actual duration not populated.

| Field | Prisma type | Native/default/key/relation annotations |
| --- | --- | --- |
| id | String | @id @default(uuid()) @db.Uuid |
| appointmentId | String | @map("appointment_id") @db.Uuid |
| doctorId | String | @map("doctor_id") @db.Uuid |
| modelVersion | String | @map("model_version") @db.VarChar(100) |
| predictedMinutes | Int | @map("predicted_minutes") |
| confidence | Decimal? | @db.Decimal(5, 4) |
| featureSchemaVersion | String | @map("feature_schema_version") @db.VarChar(100) |
| features | Json | ? |
| actualMinutes | Int? | @map("actual_minutes") |
| createdAt | DateTime | @default(now()) @map("created_at") @db.Timestamptz(6) |
| appointment | Appointment | @relation(fields: [appointmentId], references: [id], onDelete: Cascade) |
| doctor | Doctor | @relation(fields: [doctorId], references: [id], onDelete: Restrict) |

Table mapping/composite keys/indexes:

- @@index([doctorId, modelVersion, createdAt])
- @@index([appointmentId, createdAt])
- @@map("duration_predictions")

## AuditLog

Selected action metadata, not immutable.

| Field | Prisma type | Native/default/key/relation annotations |
| --- | --- | --- |
| id | String | @id @default(uuid()) @db.Uuid |
| actorUserId | String? | @map("actor_user_id") @db.Uuid |
| action | String | @db.VarChar(120) |
| entityType | String | @map("entity_type") @db.VarChar(80) |
| entityId | String | @map("entity_id") @db.Uuid |
| requestId | String? | @map("request_id") @db.Uuid |
| ipHash | String? | @map("ip_hash") @db.VarChar(128) |
| before | Json? | @map("before_data") |
| after | Json? | @map("after_data") |
| occurredAt | DateTime | @default(now()) @map("occurred_at") @db.Timestamptz(6) |
| actorUser | User? | @relation("AuditActor", fields: [actorUserId], references: [id], onDelete: SetNull) |

Table mapping/composite keys/indexes:

- @@index([entityType, entityId, occurredAt])
- @@index([actorUserId, occurredAt])
- @@map("audit_logs")

## ConsultationNote

Draft/finalized note with private doctor field.

| Field | Prisma type | Native/default/key/relation annotations |
| --- | --- | --- |
| id | String | @id @default(uuid()) @db.Uuid |
| appointmentId | String | @unique @map("appointment_id") @db.Uuid |
| doctorId | String | @map("doctor_id") @db.Uuid |
| patientId | String | @map("patient_id") @db.Uuid |
| status | ConsultationNoteStatus | @default(DRAFT) |
| chiefComplaint | String? | @map("chief_complaint") @db.Text |
| findings | String? | @db.Text |
| diagnosis | String? | @db.Text |
| treatmentPlan | String? | @map("treatment_plan") @db.Text |
| medications | String? | @db.Text |
| precautions | String? | @db.Text |
| followUp | String? | @map("follow_up") @db.Text |
| privateNotes | String? | @map("private_notes") @db.Text |
| finalizedAt | DateTime? | @map("finalized_at") @db.Timestamptz(6) |
| version | Int | @default(1) |
| createdAt | DateTime | @default(now()) @map("created_at") @db.Timestamptz(6) |
| updatedAt | DateTime | @updatedAt @map("updated_at") @db.Timestamptz(6) |
| appointment | Appointment | @relation(fields: [appointmentId], references: [id], onDelete: Restrict) |
| doctor | Doctor | @relation(fields: [doctorId], references: [id], onDelete: Restrict) |
| patient | Patient | @relation(fields: [patientId], references: [id], onDelete: Restrict) |

Table mapping/composite keys/indexes:

- @@index([patientId, status, finalizedAt])
- @@index([doctorId, updatedAt])
- @@map("consultation_notes")

## MedicalDocument

Private storage metadata and optional visit link. New rows are stored as NOT_SCANNED after structural validation because malware scanning is temporarily disabled. Legacy rows marked REJECTED remain inaccessible.

| Field | Prisma type | Native/default/key/relation annotations |
| --- | --- | --- |
| id | String | @id @default(uuid()) @db.Uuid |
| patientId | String | @map("patient_id") @db.Uuid |
| appointmentId | String? | @map("appointment_id") @db.Uuid |
| uploadedByUserId | String | @map("uploaded_by_user_id") @db.Uuid |
| kind | MedicalDocumentKind | ? |
| originalName | String | @map("original_name") @db.VarChar(200) |
| mimeType | String | @map("mime_type") @db.VarChar(100) |
| sizeBytes | Int | @map("size_bytes") |
| storagePath | String | @unique @map("storage_path") @db.VarChar(300) |
| scanStatus | MedicalDocumentScanStatus | @default(NOT_SCANNED) @map("scan_status") |
| createdAt | DateTime | @default(now()) @map("created_at") @db.Timestamptz(6) |
| deletedAt | DateTime? | @map("deleted_at") @db.Timestamptz(6) |
| patient | Patient | @relation(fields: [patientId], references: [id], onDelete: Restrict) |
| appointment | Appointment? | @relation(fields: [appointmentId], references: [id], onDelete: SetNull) |

Table mapping/composite keys/indexes:

- @@index([patientId, createdAt])
- @@index([appointmentId])
- @@map("medical_documents")

## TrustedDevice

Hashed 24-hour MFA trust token.

| Field | Prisma type | Native/default/key/relation annotations |
| --- | --- | --- |
| id | String | @id @default(uuid()) @db.Uuid |
| userId | String | @map("user_id") @db.Uuid |
| tokenHash | String | @unique @map("token_hash") @db.VarChar(64) |
| userAgent | String? | @map("user_agent") @db.VarChar(300) |
| createdAt | DateTime | @default(now()) @map("created_at") @db.Timestamptz(6) |
| expiresAt | DateTime | @map("expires_at") @db.Timestamptz(6) |
| revokedAt | DateTime? | @map("revoked_at") @db.Timestamptz(6) |
| user | User | @relation(fields: [userId], references: [id], onDelete: Cascade) |

Table mapping/composite keys/indexes:

- @@index([userId, expiresAt])
- @@map("trusted_devices")

## SiteSetting

JSON setting by key (login branding).

| Field | Prisma type | Native/default/key/relation annotations |
| --- | --- | --- |
| key | String | @id @db.VarChar(64) |
| value | Json | ? |
| updatedAt | DateTime | @updatedAt @map("updated_at") @db.Timestamptz(6) |
| updatedById | String? | @map("updated_by_id") @db.Uuid |

Table mapping/composite keys/indexes:

- @@map("site_settings")

## Enums

| Enum | Values |
| --- | --- |
| UserStatus | ACTIVE, SUSPENDED, INVITED, DISABLED |
| InvitationStatus | PENDING, ACCEPTED, REVOKED, EXPIRED |
| InvitationRole | ADMIN, RECEPTIONIST, DOCTOR, SUPERADMIN |
| AppointmentStatus | HELD, PENDING_PAYMENT, CONFIRMED, CHECKED_IN, IN_CONSULTATION, COMPLETED, CANCELLED, NO_SHOW, RESCHEDULED, EXPIRED |
| AppointmentPriority | ROUTINE, URGENT, EMERGENCY |
| PaymentStatus | PENDING, AUTHORIZED, PAID, FAILED, REFUNDED, PARTIALLY_REFUNDED, VOIDED |
| PaymentProvider | STRIPE, ESEWA, CASH, INSURANCE |
| NotificationChannel | EMAIL, SMS, PUSH, IN_APP, WEBHOOK |
| DeliveryStatus | PENDING, PROCESSING, SENT, FAILED, DEAD_LETTER |
| BlockKind | BREAK, LEAVE, EMERGENCY, ADMINISTRATIVE |
| VisitType | NEW, FOLLOW_UP, TELEHEALTH, PROCEDURE, ROUTINE_CHECKUP, WALK_IN |
| FeeScope | GLOBAL, DOCTOR |
| ActorType | USER, SYSTEM |
| DoctorClinicalStatus | AVAILABLE, BUSY, UNAVAILABLE, EMERGENCY |
| TransferOfferStatus | OFFERED, ACCEPTED, REJECTED, EXPIRED, SUPERSEDED |
| TransferInitiator | SYSTEM, DOCTOR, ADMIN |
| WaitlistStatus | WAITING, NOTIFIED, CONFIRMED, EXPIRED, CANCELLED, DECLINED |
| ConsultationNoteStatus | DRAFT, FINALIZED |
| Gender | FEMALE, MALE, OTHER, UNDISCLOSED |
| MedicalDocumentKind | PDF, IMAGE |
| MedicalDocumentScanStatus | PENDING, APPROVED, REJECTED, NOT_SCANNED |

## Business rules

[DATA_INTEGRITY.md](DATA_INTEGRITY.md) distinguishes application rules, keys and SQL-only guards. [RELATIONSHIPS.md](RELATIONSHIPS.md) diagrams FKs. Fee snapshots, ownership, same-day eligibility, document limits and clinical visibility require service guards. Enum/channel/provider values do not prove integrations.
