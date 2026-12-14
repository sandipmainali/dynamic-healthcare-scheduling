# Database design and normalization

**IMPLEMENTED:** PostgreSQL-oriented Prisma schema/migrations and supplemental SQL definitions. **UNKNOWN:** installed database/catalog, credentials/grants, table volume and data anomalies. No live database was accessed.

## Architecture and schema namespaces

Prisma 7 uses the `prisma-client` generator into `src/generated/prisma`, with PostgreSQL provider ([prisma/schema.prisma:1–9](../../prisma/schema.prisma#L1-L9)). Runtime uses the generated client and `PrismaPg`; CLI can use DIRECT_URL while runtime uses DATABASE_URL ([prisma.config.ts:4–12](../../prisma.config.ts#L4-L12), [src/server/db.ts:1–15](../../src/server/db.ts#L1-L15)). It is not Supabase's REST API acting as an ORM.

Supabase RLS/auth migrations explicitly reference `public` relations and `auth.users` ([supabase/migrations/20260914220000_auth_signup_prerequisites.sql:9–62](../../supabase/migrations/20260914220000_auth_signup_prerequisites.sql#L9-L62), [supabase/migrations/20260826_auth_profiles_rls.sql:55–144](../../supabase/migrations/20260826_auth_profiles_rls.sql#L55-L144)). Prisma schema has no explicit multi-schema list; unqualified runtime SQL depends on configured search_path. Actual namespace/owner configuration is UNKNOWN. Managed Auth/Storage schemas are external prerequisites, not complete objects defined by these Prisma models.

## Data dictionary: all 27 stored models

The following is mechanically transcribed from current schema declarations, not sample data. `?` means nullable, `[]` an array type; `PK`/`UQ` mark single-field declarations, while composite keys/indexes follow separately. Native type annotations appear in brackets when explicitly declared. Column names use `@map` or the logical field name. Relation collections are not physical columns. FKs show actual relation declarations and deletion actions.

### User → `users`

Source: [prisma/schema.prisma:151–172](../../prisma/schema.prisma#L151-L172) (`User`).

**Stored columns:** `id: String [Uuid; PK]`; `auth_subject: String [Uuid; UQ]` (logical `authSubject`); `email: String [VarChar(320); UQ]`; `display_name: String? [VarChar(160)]` (logical `displayName`); `status: UserStatus`; `created_at: DateTime [Timestamptz(6)]` (logical `createdAt`); `updated_at: DateTime [Timestamptz(6)]` (logical `updatedAt`).

**Relations/FKs:** `appointmentEvents AppointmentStatusHistory[] @relation("AppointmentEventActor")`; `audits AuditLog[] @relation("AuditActor")`; `createdBlocks ScheduleBlock[] @relation("BlockCreator")`; `createdDoctors Doctor[] @relation("DoctorCreatedBy")`; `sentInvitations Invitation[] @relation("InvitationInviter")`; `acceptedInvitation Invitation? @relation("InvitationAcceptedUser")`.

### Invitation → `invitations`

Source: [prisma/schema.prisma:174–195](../../prisma/schema.prisma#L174-L195) (`Invitation`).

**Stored columns:** `id: String [Uuid; PK]`; `email: String [VarChar(320)]`; `role: InvitationRole`; `status: InvitationStatus`; `expires_at: DateTime [Timestamptz(6)]` (logical `expiresAt`); `revoked_at: DateTime? [Timestamptz(6)]` (logical `revokedAt`); `accepted_at: DateTime? [Timestamptz(6)]` (logical `acceptedAt`); `last_sent_at: DateTime? [Timestamptz(6)]` (logical `lastSentAt`); `idempotency_key: String [Uuid]` (logical `idempotencyKey`); `invited_by_id: String [Uuid]` (logical `invitedById`); `accepted_user_id: String? [Uuid; UQ]` (logical `acceptedUserId`); `created_at: DateTime [Timestamptz(6)]` (logical `createdAt`); `updated_at: DateTime [Timestamptz(6)]` (logical `updatedAt`).

**Relations/FKs:** `invitedBy User @relation("InvitationInviter", fields: [invitedById], references: [id], onDelete: Restrict)`; `acceptedUser User? @relation("InvitationAcceptedUser", fields: [acceptedUserId], references: [id], onDelete: SetNull)`.

**Composite keys/indexes:** `@@unique([email, role, idempotencyKey])`; `@@index([email, status])`; `@@index([expiresAt])`.

### Role → `roles`

Source: [prisma/schema.prisma:197–204](../../prisma/schema.prisma#L197-L204) (`Role`).

**Stored columns:** `id: String [Uuid; PK]`; `code: String [VarChar(64); UQ]`; `description: String? [VarChar(255)]`.

### UserRole → `user_roles`

Source: [prisma/schema.prisma:206–216](../../prisma/schema.prisma#L206-L216) (`UserRole`).

**Stored columns:** `user_id: String [Uuid]` (logical `userId`); `role_id: String [Uuid]` (logical `roleId`); `assigned_at: DateTime [Timestamptz(6)]` (logical `assignedAt`).

**Relations/FKs:** `user User @relation(fields: [userId], references: [id], onDelete: Cascade)`; `role Role @relation(fields: [roleId], references: [id], onDelete: Restrict)`.

**Composite keys/indexes:** `@@id([userId, roleId])`; `@@index([roleId])`.

### Department → `departments`

Source: [prisma/schema.prisma:218–232](../../prisma/schema.prisma#L218-L232) (`Department`).

**Stored columns:** `id: String [Uuid; PK]`; `code: String [VarChar(32); UQ]`; `name: String [VarChar(120); UQ]`; `description: String? [Text]`; `active: Boolean`; `created_at: DateTime [Timestamptz(6)]` (logical `createdAt`).

### Patient → `patients`

Source: [prisma/schema.prisma:234–271](../../prisma/schema.prisma#L234-L271) (`Patient`).

**Stored columns:** `id: String [Uuid; PK]`; `user_id: String? [Uuid; UQ]` (logical `userId`); `medical_record_no: String [VarChar(40); UQ]` (logical `medicalRecordNo`); `given_name: String [VarChar(100)]` (logical `givenName`); `family_name: String [VarChar(100)]` (logical `familyName`); `date_of_birth: DateTime? [Date]` (logical `dateOfBirth`); `gender: Gender`; `blood_group: String? [VarChar(8)]` (logical `bloodGroup`); `phone_e164: String? [VarChar(20); UQ]` (logical `phoneE164`); `preferred_locale: String [VarChar(10)]` (logical `preferredLocale`); `address_line1: String? [VarChar(200)]` (logical `addressLine1`); `address_line2: String? [VarChar(200)]` (logical `addressLine2`); `city: String? [VarChar(100)]`; `state_province: String? [VarChar(100)]` (logical `stateProvince`); `postal_code: String? [VarChar(20)]` (logical `postalCode`); `country: String? [VarChar(100)]`; `emergency_contact_name: String? [VarChar(150)]` (logical `emergencyContactName`); `emergency_contact_phone: String? [VarChar(20)]` (logical `emergencyContactPhone`); `emergency_contact_relation: String? [VarChar(60)]` (logical `emergencyContactRelation`); `allergies: String? [Text]`; `chronic_conditions: String? [Text]` (logical `chronicConditions`); `current_medications: String? [Text]` (logical `currentMedications`); `insurance_provider: String? [VarChar(150)]` (logical `insuranceProvider`); `insurance_policy_no: String? [VarChar(80)]` (logical `insurancePolicyNo`); `profile_completed_at: DateTime? [Timestamptz(6)]` (logical `profileCompletedAt`); `created_at: DateTime [Timestamptz(6)]` (logical `createdAt`); `updated_at: DateTime [Timestamptz(6)]` (logical `updatedAt`).

**Relations/FKs:** `user User? @relation(fields: [userId], references: [id], onDelete: SetNull)`.

**Composite keys/indexes:** `@@index([familyName, givenName])`.

### Doctor → `doctors`

Source: [prisma/schema.prisma:273–308](../../prisma/schema.prisma#L273-L308) (`Doctor`).

**Stored columns:** `id: String [Uuid; PK]`; `user_id: String [Uuid; UQ]` (logical `userId`); `license_no: String [VarChar(80); UQ]` (logical `licenseNo`); `consultation_timezone: String [VarChar(64)]` (logical `consultationTimezone`); `default_duration_minutes: Int` (logical `defaultDurationMinutes`); `clinical_status: DoctorClinicalStatus` (logical `clinicalStatus`); `status_until: DateTime? [Timestamptz(6)]` (logical `statusUntil`); `status_reason: String? [VarChar(500)]` (logical `statusReason`); `status_changed_at: DateTime? [Timestamptz(6)]` (logical `statusChangedAt`); `education: String? [VarChar(255)]`; `specialization: String? [VarChar(160)]`; `experience_years: Int?` (logical `experienceYears`); `photo_url: String? [VarChar(500)]` (logical `photoUrl`); `active: Boolean`; `deactivated_at: DateTime? [Timestamptz(6)]` (logical `deactivatedAt`); `deactivation_reason: String? [VarChar(500)]` (logical `deactivationReason`); `created_by_id: String? [Uuid]` (logical `createdById`); `created_at: DateTime [Timestamptz(6)]` (logical `createdAt`).

**Relations/FKs:** `user User @relation(fields: [userId], references: [id], onDelete: Restrict)`; `createdBy User? @relation("DoctorCreatedBy", fields: [createdById], references: [id], onDelete: SetNull)`; `outgoingTransfers TransferOffer[] @relation("TransferFromDoctor")`; `incomingTransfers TransferOffer[] @relation("TransferToDoctor")`.

### VisitTypeDuration → `visit_type_durations`

Source: [prisma/schema.prisma:313–326](../../prisma/schema.prisma#L313-L326) (`VisitTypeDuration`).

**Stored columns:** `id: String [Uuid; PK]`; `doctor_id: String [Uuid]` (logical `doctorId`); `visit_type: VisitType` (logical `visitType`); `min_minutes: Int` (logical `minMinutes`); `max_minutes: Int` (logical `maxMinutes`); `default_minutes: Int` (logical `defaultMinutes`); `created_at: DateTime [Timestamptz(6)]` (logical `createdAt`); `updated_at: DateTime [Timestamptz(6)]` (logical `updatedAt`).

**Relations/FKs:** `doctor Doctor @relation(fields: [doctorId], references: [id], onDelete: Cascade)`.

**Composite keys/indexes:** `@@unique([doctorId, visitType])`.

### DoctorDepartment → `doctor_departments`

Source: [prisma/schema.prisma:328–338](../../prisma/schema.prisma#L328-L338) (`DoctorDepartment`).

**Stored columns:** `doctor_id: String [Uuid]` (logical `doctorId`); `department_id: String [Uuid]` (logical `departmentId`); `is_primary: Boolean` (logical `isPrimary`).

**Relations/FKs:** `doctor Doctor @relation(fields: [doctorId], references: [id], onDelete: Cascade)`; `department Department @relation(fields: [departmentId], references: [id], onDelete: Restrict)`.

**Composite keys/indexes:** `@@id([doctorId, departmentId])`; `@@index([departmentId])`.

### ConsultationFee → `consultation_fees`

Source: [prisma/schema.prisma:340–358](../../prisma/schema.prisma#L340-L358) (`ConsultationFee`).

**Stored columns:** `id: String [Uuid; PK]`; `scope: FeeScope`; `doctor_id: String? [Uuid]` (logical `doctorId`); `department_id: String? [Uuid]` (logical `departmentId`); `visit_type: VisitType` (logical `visitType`); `amount_minor: Int` (logical `amountMinor`); `currency: String [Char(3)]`; `effective_from: DateTime [Date]` (logical `effectiveFrom`); `effective_to: DateTime? [Date]` (logical `effectiveTo`); `reason_code: String [VarChar(60)]` (logical `reasonCode`); `reason_note: String? [VarChar(500)]` (logical `reasonNote`).

**Relations/FKs:** `doctor Doctor? @relation(fields: [doctorId], references: [id], onDelete: Cascade)`; `department Department? @relation(fields: [departmentId], references: [id], onDelete: Restrict)`.

**Composite keys/indexes:** `@@index([scope, visitType, effectiveFrom])`; `@@index([doctorId, departmentId, visitType, effectiveFrom])`.

### AvailabilityRule → `availability_rules`

Source: [prisma/schema.prisma:360–374](../../prisma/schema.prisma#L360-L374) (`AvailabilityRule`).

**Stored columns:** `id: String [Uuid; PK]`; `doctor_id: String [Uuid]` (logical `doctorId`); `day_of_week: Int` (logical `dayOfWeek`); `start_local_time: DateTime [Time(0)]` (logical `startLocalTime`); `end_local_time: DateTime [Time(0)]` (logical `endLocalTime`); `effective_from: DateTime [Date]` (logical `effectiveFrom`); `effective_to: DateTime? [Date]` (logical `effectiveTo`); `slot_interval_minutes: Int` (logical `slotIntervalMinutes`); `active: Boolean`.

**Relations/FKs:** `doctor Doctor @relation(fields: [doctorId], references: [id], onDelete: Cascade)`.

**Composite keys/indexes:** `@@index([doctorId, dayOfWeek, effectiveFrom])`.

### ScheduleBlock → `schedule_blocks`

Source: [prisma/schema.prisma:376–390](../../prisma/schema.prisma#L376-L390) (`ScheduleBlock`).

**Stored columns:** `id: String [Uuid; PK]`; `doctor_id: String [Uuid]` (logical `doctorId`); `starts_at: DateTime [Timestamptz(6)]` (logical `startsAt`); `ends_at: DateTime [Timestamptz(6)]` (logical `endsAt`); `kind: BlockKind`; `reason: String? [VarChar(500)]`; `created_by_id: String? [Uuid]` (logical `createdById`); `created_at: DateTime [Timestamptz(6)]` (logical `createdAt`).

**Relations/FKs:** `doctor Doctor @relation(fields: [doctorId], references: [id], onDelete: Cascade)`; `createdBy User? @relation("BlockCreator", fields: [createdById], references: [id], onDelete: SetNull)`.

**Composite keys/indexes:** `@@index([doctorId, startsAt, endsAt])`.

### Appointment → `appointments`

Source: [prisma/schema.prisma:392–438](../../prisma/schema.prisma#L392-L438) (`Appointment`).

**Stored columns:** `id: String [Uuid; PK]`; `public_reference: String [VarChar(40); UQ]` (logical `publicReference`); `request_id: String? [Uuid; UQ]` (logical `requestId`); `patient_id: String [Uuid]` (logical `patientId`); `doctor_id: String [Uuid]` (logical `doctorId`); `department_id: String [Uuid]` (logical `departmentId`); `visit_type: VisitType` (logical `visitType`); `status: AppointmentStatus`; `priority: AppointmentPriority`; `starts_at: DateTime [Timestamptz(6)]` (logical `startsAt`); `ends_at: DateTime [Timestamptz(6)]` (logical `endsAt`); `estimated_minutes: Int` (logical `estimatedMinutes`); `hold_expires_at: DateTime? [Timestamptz(6)]` (logical `holdExpiresAt`); `attendance_confirmed_at: DateTime? [Timestamptz(6)]` (logical `attendanceConfirmedAt`); `delay_minutes: Int` (logical `delayMinutes`); `eta_starts_at: DateTime? [Timestamptz(6)]` (logical `etaStartsAt`); `reason: String? [VarChar(1000)]`; `consultation_note: String? [Text]` (logical `consultationNote`); `intake_answers: Json?` (logical `intakeAnswers`); `checked_in_at: DateTime? [Timestamptz(6)]` (logical `checkedInAt`); `checked_out_at: DateTime? [Timestamptz(6)]` (logical `checkedOutAt`); `consultation_fee_minor: Int` (logical `consultationFeeMinor`); `fee_currency: String [Char(3)]` (logical `feeCurrency`); `version: Int`; `created_at: DateTime [Timestamptz(6)]` (logical `createdAt`); `updated_at: DateTime [Timestamptz(6)]` (logical `updatedAt`).

**Relations/FKs:** `patient Patient @relation(fields: [patientId], references: [id], onDelete: Restrict)`; `doctor Doctor @relation(fields: [doctorId], references: [id], onDelete: Restrict)`; `department Department @relation(fields: [departmentId], references: [id], onDelete: Restrict)`; `earlierWaitlistEntries WaitlistEntry[] @relation("WaitlistCurrentAppointment")`.

**Composite keys/indexes:** `@@index([doctorId, startsAt])`; `@@index([patientId, startsAt])`; `@@index([departmentId, status, startsAt])`; `@@index([status, startsAt])`; `@@index([status, holdExpiresAt])`.

### AppointmentStatusHistory → `appointment_status_history`

Source: [prisma/schema.prisma:440–454](../../prisma/schema.prisma#L440-L454) (`AppointmentStatusHistory`).

**Stored columns:** `id: String [Uuid; PK]`; `appointment_id: String [Uuid]` (logical `appointmentId`); `from_status: AppointmentStatus?` (logical `fromStatus`); `to_status: AppointmentStatus` (logical `toStatus`); `reason: String? [VarChar(500)]`; `actor_type: ActorType` (logical `actorType`); `actor_user_id: String? [Uuid]` (logical `actorUserId`); `occurred_at: DateTime [Timestamptz(6)]` (logical `occurredAt`).

**Relations/FKs:** `appointment Appointment @relation(fields: [appointmentId], references: [id], onDelete: Cascade)`; `actorUser User? @relation("AppointmentEventActor", fields: [actorUserId], references: [id], onDelete: SetNull)`.

**Composite keys/indexes:** `@@index([appointmentId, occurredAt])`.

### TransferOffer → `transfer_offers`

Source: [prisma/schema.prisma:456–476](../../prisma/schema.prisma#L456-L476) (`TransferOffer`).

**Stored columns:** `id: String [Uuid; PK]`; `appointment_id: String [Uuid]` (logical `appointmentId`); `from_doctor_id: String [Uuid]` (logical `fromDoctorId`); `to_doctor_id: String [Uuid]` (logical `toDoctorId`); `department_id: String [Uuid]` (logical `departmentId`); `initiated_by: TransferInitiator` (logical `initiatedBy`); `reason: String? [VarChar(500)]`; `proposed_starts_at: DateTime [Timestamptz(6)]` (logical `proposedStartsAt`); `proposed_ends_at: DateTime [Timestamptz(6)]` (logical `proposedEndsAt`); `status: TransferOfferStatus`; `expires_at: DateTime [Timestamptz(6)]` (logical `expiresAt`); `created_at: DateTime [Timestamptz(6)]` (logical `createdAt`).

**Relations/FKs:** `appointment Appointment @relation(fields: [appointmentId], references: [id], onDelete: Cascade)`; `fromDoctor Doctor @relation("TransferFromDoctor", fields: [fromDoctorId], references: [id], onDelete: Restrict)`; `toDoctor Doctor @relation("TransferToDoctor", fields: [toDoctorId], references: [id], onDelete: Restrict)`; `department Department @relation(fields: [departmentId], references: [id], onDelete: Restrict)`.

**Composite keys/indexes:** `@@index([appointmentId, status])`.

### IntakeFile → `intake_files`

Source: [prisma/schema.prisma:478–490](../../prisma/schema.prisma#L478-L490) (`IntakeFile`).

**Stored columns:** `id: String [Uuid; PK]`; `patient_id: String [Uuid]` (logical `patientId`); `appointment_id: String? [Uuid]` (logical `appointmentId`); `storage_path: String [VarChar(500)]` (logical `storagePath`); `content_type: String [VarChar(120)]` (logical `contentType`); `created_at: DateTime [Timestamptz(6)]` (logical `createdAt`).

**Relations/FKs:** `patient Patient @relation(fields: [patientId], references: [id], onDelete: Cascade)`; `appointment Appointment? @relation(fields: [appointmentId], references: [id], onDelete: SetNull)`.

**Composite keys/indexes:** `@@index([patientId, createdAt])`.

### QueueEntry → `queue_entries`

Source: [prisma/schema.prisma:492–504](../../prisma/schema.prisma#L492-L504) (`QueueEntry`).

**Stored columns:** `id: String [Uuid; PK]`; `appointment_id: String [Uuid; UQ]` (logical `appointmentId`); `queue_date: DateTime [Date]` (logical `queueDate`); `priority_score: Int` (logical `priorityScore`); `arrived_at: DateTime? [Timestamptz(6)]` (logical `arrivedAt`); `called_at: DateTime? [Timestamptz(6)]` (logical `calledAt`); `completed_at: DateTime? [Timestamptz(6)]` (logical `completedAt`).

**Relations/FKs:** `appointment Appointment @relation(fields: [appointmentId], references: [id], onDelete: Cascade)`.

**Composite keys/indexes:** `@@index([queueDate, priorityScore, arrivedAt])`.

### WaitlistEntry → `waitlist_entries`

Source: [prisma/schema.prisma:511–542](../../prisma/schema.prisma#L511-L542) (`WaitlistEntry`).

**Stored columns:** `id: String [Uuid; PK]`; `patient_id: String [Uuid]` (logical `patientId`); `doctor_id: String [Uuid]` (logical `doctorId`); `department_id: String [Uuid]` (logical `departmentId`); `visit_type: VisitType` (logical `visitType`); `priority: AppointmentPriority`; `preferred_date: DateTime [Date]` (logical `preferredDate`); `status: WaitlistStatus`; `priority_score: Int` (logical `priorityScore`); `notified_at: DateTime? [Timestamptz(6)]` (logical `notifiedAt`); `notify_expires_at: DateTime? [Timestamptz(6)]` (logical `notifyExpiresAt`); `offered_starts_at: DateTime? [Timestamptz(6)]` (logical `offeredStartsAt`); `offered_ends_at: DateTime? [Timestamptz(6)]` (logical `offeredEndsAt`); `resulting_appointment_id: String? [Uuid; UQ]` (logical `resultingAppointmentId`); `current_appointment_id: String? [Uuid]` (logical `currentAppointmentId`); `reason: String? [VarChar(500)]`; `created_at: DateTime [Timestamptz(6)]` (logical `createdAt`); `updated_at: DateTime [Timestamptz(6)]` (logical `updatedAt`).

**Relations/FKs:** `currentAppointment Appointment? @relation("WaitlistCurrentAppointment", fields: [currentAppointmentId], references: [id], onDelete: SetNull)`; `patient Patient @relation(fields: [patientId], references: [id], onDelete: Cascade)`; `doctor Doctor @relation(fields: [doctorId], references: [id], onDelete: Cascade)`; `department Department @relation(fields: [departmentId], references: [id], onDelete: Restrict)`.

**Composite keys/indexes:** `@@index([doctorId, preferredDate, status, priorityScore])`; `@@index([patientId, status])`; `@@index([status, notifyExpiresAt])`; `@@index([currentAppointmentId])`.

### Payment → `payments`

Source: [prisma/schema.prisma:544–560](../../prisma/schema.prisma#L544-L560) (`Payment`).

**Stored columns:** `id: String [Uuid; PK]`; `appointment_id: String [Uuid]` (logical `appointmentId`); `provider: PaymentProvider`; `provider_reference: String [VarChar(255); UQ]` (logical `providerReference`); `status: PaymentStatus`; `amount_minor: Int` (logical `amountMinor`); `currency: String [Char(3)]`; `idempotency_key: String [Uuid; UQ]` (logical `idempotencyKey`); `provider_payload: Json?` (logical `providerPayload`); `paid_at: DateTime? [Timestamptz(6)]` (logical `paidAt`); `created_at: DateTime [Timestamptz(6)]` (logical `createdAt`).

**Relations/FKs:** `appointment Appointment @relation(fields: [appointmentId], references: [id], onDelete: Restrict)`.

**Composite keys/indexes:** `@@index([appointmentId, status])`.

### Notification → `notifications`

Source: [prisma/schema.prisma:562–577](../../prisma/schema.prisma#L562-L577) (`Notification`).

**Stored columns:** `id: String [Uuid; PK]`; `user_id: String [Uuid]` (logical `userId`); `channel: NotificationChannel`; `template_key: String [VarChar(100)]` (logical `templateKey`); `payload: Json`; `status: DeliveryStatus`; `read_at: DateTime? [Timestamptz(6)]` (logical `readAt`); `sent_at: DateTime? [Timestamptz(6)]` (logical `sentAt`); `created_at: DateTime [Timestamptz(6)]` (logical `createdAt`).

**Relations/FKs:** `user User @relation(fields: [userId], references: [id], onDelete: Cascade)`.

**Composite keys/indexes:** `@@index([userId, createdAt])`.

### OutboxMessage → `outbox_messages`

Source: [prisma/schema.prisma:579–594](../../prisma/schema.prisma#L579-L594) (`OutboxMessage`).

**Stored columns:** `id: String [Uuid; PK]`; `notification_id: String [Uuid; UQ]` (logical `notificationId`); `topic: String [VarChar(160)]`; `payload: Json`; `status: DeliveryStatus`; `attempt_count: Int` (logical `attemptCount`); `available_at: DateTime [Timestamptz(6)]` (logical `availableAt`); `locked_at: DateTime? [Timestamptz(6)]` (logical `lockedAt`); `last_error: String? [Text]` (logical `lastError`); `created_at: DateTime [Timestamptz(6)]` (logical `createdAt`).

**Relations/FKs:** `notification Notification @relation(fields: [notificationId], references: [id], onDelete: Cascade)`.

**Composite keys/indexes:** `@@index([status, availableAt])`.

### DurationPrediction → `duration_predictions`

Source: [prisma/schema.prisma:596–613](../../prisma/schema.prisma#L596-L613) (`DurationPrediction`).

**Stored columns:** `id: String [Uuid; PK]`; `appointment_id: String [Uuid]` (logical `appointmentId`); `doctor_id: String [Uuid]` (logical `doctorId`); `model_version: String [VarChar(100)]` (logical `modelVersion`); `predicted_minutes: Int` (logical `predictedMinutes`); `confidence: Decimal? [Decimal(5, 4)]`; `feature_schema_version: String [VarChar(100)]` (logical `featureSchemaVersion`); `features: Json`; `actual_minutes: Int?` (logical `actualMinutes`); `created_at: DateTime [Timestamptz(6)]` (logical `createdAt`).

**Relations/FKs:** `appointment Appointment @relation(fields: [appointmentId], references: [id], onDelete: Cascade)`; `doctor Doctor @relation(fields: [doctorId], references: [id], onDelete: Restrict)`.

**Composite keys/indexes:** `@@index([doctorId, modelVersion, createdAt])`; `@@index([appointmentId, createdAt])`.

### AuditLog → `audit_logs`

Source: [prisma/schema.prisma:615–631](../../prisma/schema.prisma#L615-L631) (`AuditLog`).

**Stored columns:** `id: String [Uuid; PK]`; `actor_user_id: String? [Uuid]` (logical `actorUserId`); `action: String [VarChar(120)]`; `entity_type: String [VarChar(80)]` (logical `entityType`); `entity_id: String [Uuid]` (logical `entityId`); `request_id: String? [Uuid]` (logical `requestId`); `ip_hash: String? [VarChar(128)]` (logical `ipHash`); `before_data: Json?` (logical `before`); `after_data: Json?` (logical `after`); `occurred_at: DateTime [Timestamptz(6)]` (logical `occurredAt`).

**Relations/FKs:** `actorUser User? @relation("AuditActor", fields: [actorUserId], references: [id], onDelete: SetNull)`.

**Composite keys/indexes:** `@@index([entityType, entityId, occurredAt])`; `@@index([actorUserId, occurredAt])`.

### ConsultationNote → `consultation_notes`

Source: [prisma/schema.prisma:635–660](../../prisma/schema.prisma#L635-L660) (`ConsultationNote`).

**Stored columns:** `id: String [Uuid; PK]`; `appointment_id: String [Uuid; UQ]` (logical `appointmentId`); `doctor_id: String [Uuid]` (logical `doctorId`); `patient_id: String [Uuid]` (logical `patientId`); `status: ConsultationNoteStatus`; `chief_complaint: String? [Text]` (logical `chiefComplaint`); `findings: String? [Text]`; `diagnosis: String? [Text]`; `treatment_plan: String? [Text]` (logical `treatmentPlan`); `medications: String? [Text]`; `precautions: String? [Text]`; `follow_up: String? [Text]` (logical `followUp`); `private_notes: String? [Text]` (logical `privateNotes`); `finalized_at: DateTime? [Timestamptz(6)]` (logical `finalizedAt`); `version: Int`; `created_at: DateTime [Timestamptz(6)]` (logical `createdAt`); `updated_at: DateTime [Timestamptz(6)]` (logical `updatedAt`).

**Relations/FKs:** `appointment Appointment @relation(fields: [appointmentId], references: [id], onDelete: Restrict)`; `doctor Doctor @relation(fields: [doctorId], references: [id], onDelete: Restrict)`; `patient Patient @relation(fields: [patientId], references: [id], onDelete: Restrict)`.

**Composite keys/indexes:** `@@index([patientId, status, finalizedAt])`; `@@index([doctorId, updatedAt])`.

### MedicalDocument → `medical_documents`

Source: [prisma/schema.prisma:677–696](../../prisma/schema.prisma#L677-L696) (`MedicalDocument`).

**Stored columns:** `id: String [Uuid; PK]`; `patient_id: String [Uuid]` (logical `patientId`); `appointment_id: String? [Uuid]` (logical `appointmentId`); `uploaded_by_user_id: String [Uuid]` (logical `uploadedByUserId`); `kind: MedicalDocumentKind`; `original_name: String [VarChar(200)]` (logical `originalName`); `mime_type: String [VarChar(100)]` (logical `mimeType`); `size_bytes: Int` (logical `sizeBytes`); `storage_path: String [VarChar(300); UQ]` (logical `storagePath`); `scan_status: MedicalDocumentScanStatus` (logical `scanStatus`); `created_at: DateTime [Timestamptz(6)]` (logical `createdAt`); `deleted_at: DateTime? [Timestamptz(6)]` (logical `deletedAt`).

**Relations/FKs:** `patient Patient @relation(fields: [patientId], references: [id], onDelete: Restrict)`; `appointment Appointment? @relation(fields: [appointmentId], references: [id], onDelete: SetNull)`.

**Composite keys/indexes:** `@@index([patientId, createdAt])`; `@@index([appointmentId])`.

### TrustedDevice → `trusted_devices`

Source: [prisma/schema.prisma:700–712](../../prisma/schema.prisma#L700-L712) (`TrustedDevice`).

**Stored columns:** `id: String [Uuid; PK]`; `user_id: String [Uuid]` (logical `userId`); `token_hash: String [VarChar(64); UQ]` (logical `tokenHash`); `user_agent: String? [VarChar(300)]` (logical `userAgent`); `created_at: DateTime [Timestamptz(6)]` (logical `createdAt`); `expires_at: DateTime [Timestamptz(6)]` (logical `expiresAt`); `revoked_at: DateTime? [Timestamptz(6)]` (logical `revokedAt`).

**Relations/FKs:** `user User @relation(fields: [userId], references: [id], onDelete: Cascade)`.

**Composite keys/indexes:** `@@index([userId, expiresAt])`.

### SiteSetting → `site_settings`

Source: [prisma/schema.prisma:715–722](../../prisma/schema.prisma#L715-L722) (`SiteSetting`).

**Stored columns:** `key: String [VarChar(64); PK]`; `value: Json`; `updated_at: DateTime [Timestamptz(6)]` (logical `updatedAt`); `updated_by_id: String? [Uuid]` (logical `updatedById`).

## Enum domains

Values below are schema states/types, not proof of implemented transitions/jobs or clinical policies.

| Enum / source | Values |
|---|---|
| [prisma/schema.prisma:10–15](../../prisma/schema.prisma#L10-L15) (`UserStatus`) | `ACTIVE`, `SUSPENDED`, `INVITED`, `DISABLED` |
| [prisma/schema.prisma:17–22](../../prisma/schema.prisma#L17-L22) (`InvitationStatus`) | `PENDING`, `ACCEPTED`, `REVOKED`, `EXPIRED` |
| [prisma/schema.prisma:24–29](../../prisma/schema.prisma#L24-L29) (`InvitationRole`) | `ADMIN`, `RECEPTIONIST`, `DOCTOR`, `SUPERADMIN` |
| [prisma/schema.prisma:31–42](../../prisma/schema.prisma#L31-L42) (`AppointmentStatus`) | `HELD`, `PENDING_PAYMENT`, `CONFIRMED`, `CHECKED_IN`, `IN_CONSULTATION`, `COMPLETED`, `CANCELLED`, `NO_SHOW`, `RESCHEDULED`, `EXPIRED` |
| [prisma/schema.prisma:44–48](../../prisma/schema.prisma#L44-L48) (`AppointmentPriority`) | `ROUTINE`, `URGENT`, `EMERGENCY` |
| [prisma/schema.prisma:50–58](../../prisma/schema.prisma#L50-L58) (`PaymentStatus`) | `PENDING`, `AUTHORIZED`, `PAID`, `FAILED`, `REFUNDED`, `PARTIALLY_REFUNDED`, `VOIDED` |
| [prisma/schema.prisma:60–65](../../prisma/schema.prisma#L60-L65) (`PaymentProvider`) | `STRIPE`, `ESEWA`, `CASH`, `INSURANCE` |
| [prisma/schema.prisma:67–73](../../prisma/schema.prisma#L67-L73) (`NotificationChannel`) | `EMAIL`, `SMS`, `PUSH`, `IN_APP`, `WEBHOOK` |
| [prisma/schema.prisma:75–81](../../prisma/schema.prisma#L75-L81) (`DeliveryStatus`) | `PENDING`, `PROCESSING`, `SENT`, `FAILED`, `DEAD_LETTER` |
| [prisma/schema.prisma:83–88](../../prisma/schema.prisma#L83-L88) (`BlockKind`) | `BREAK`, `LEAVE`, `EMERGENCY`, `ADMINISTRATIVE` |
| [prisma/schema.prisma:90–97](../../prisma/schema.prisma#L90-L97) (`VisitType`) | `NEW`, `FOLLOW_UP`, `TELEHEALTH`, `PROCEDURE`, `ROUTINE_CHECKUP`, `WALK_IN` |
| [prisma/schema.prisma:99–102](../../prisma/schema.prisma#L99-L102) (`FeeScope`) | `GLOBAL`, `DOCTOR` |
| [prisma/schema.prisma:104–107](../../prisma/schema.prisma#L104-L107) (`ActorType`) | `USER`, `SYSTEM` |
| [prisma/schema.prisma:109–114](../../prisma/schema.prisma#L109-L114) (`DoctorClinicalStatus`) | `AVAILABLE`, `BUSY`, `UNAVAILABLE`, `EMERGENCY` |
| [prisma/schema.prisma:116–122](../../prisma/schema.prisma#L116-L122) (`TransferOfferStatus`) | `OFFERED`, `ACCEPTED`, `REJECTED`, `EXPIRED`, `SUPERSEDED` |
| [prisma/schema.prisma:124–128](../../prisma/schema.prisma#L124-L128) (`TransferInitiator`) | `SYSTEM`, `DOCTOR`, `ADMIN` |
| [prisma/schema.prisma:130–137](../../prisma/schema.prisma#L130-L137) (`WaitlistStatus`) | `WAITING`, `NOTIFIED`, `CONFIRMED`, `EXPIRED`, `CANCELLED`, `DECLINED` |
| [prisma/schema.prisma:139–142](../../prisma/schema.prisma#L139-L142) (`ConsultationNoteStatus`) | `DRAFT`, `FINALIZED` |
| [prisma/schema.prisma:144–149](../../prisma/schema.prisma#L144-L149) (`Gender`) | `FEMALE`, `MALE`, `OTHER`, `UNDISCLOSED` |
| [prisma/schema.prisma:662–665](../../prisma/schema.prisma#L662-L665) (`MedicalDocumentKind`) | `PDF`, `IMAGE` |
| [prisma/schema.prisma:667–672](../../prisma/schema.prisma#L667-L672) (`MedicalDocumentScanStatus`) | `PENDING`, `APPROVED`, `REJECTED`, `NOT_SCANNED` |

## Database-enforced definitions beyond Prisma

| Object / source | Exact purpose / limitation |
|---|---|
| `btree_gist`, `pgcrypto` — [prisma/sql/postgres_integrity.sql:1–3](../../prisma/sql/postgres_integrity.sql#L1-L3) | Extension declarations; availability/privileges/install status UNKNOWN. |
| Availability/block/appointment/payment/fee CHECKs — [prisma/sql/postgres_integrity.sql:5–75](../../prisma/sql/postgres_integrity.sql#L5-L75) | Weekday/time/interval/date/positive duration/nonnegative amount/currency checks. They do not validate business ownership, working-session containment or aggregate financial truth. |
| `appointments_no_active_overlap` — [prisma/sql/postgres_integrity.sql:47–54](../../prisma/sql/postgres_integrity.sql#L47-L54) | GiST same-doctor `tstzrange(starts_at,ends_at,'[)')` overlap exclusion; excludes CANCELLED/NO_SHOW/RESCHEDULED/EXPIRED, includes COMPLETED. Not a patient-across-doctors or unique-start rule. |
| `enforce_appointment_transition` / `appointments_transition_guard` — [prisma/sql/postgres_integrity.sql:77–96](../../prisma/sql/postgres_integrity.sql#L77-L96) | BEFORE UPDATE legal state edges; unchanged status allowed; no INSERT-state, history or authorization enforcement. |
| Fee scope CHECK/partial unique indexes — [prisma/migrations/20261015000000_global_doctor_fee_scopes/migration.sql:10–27](../../prisma/migrations/20261015000000_global_doctor_fee_scopes/migration.sql#L10-L27) | GLOBAL has null doctor/department, DOCTOR both present; effective-start uniqueness by scope. No interval-overlap exclusion across fee periods. |
| `handle_new_auth_user` — [supabase/migrations/20260914220000_auth_signup_prerequisites.sql:9–62](../../supabase/migrations/20260914220000_auth_signup_prerequisites.sql#L9-L62) | SECURITY DEFINER signup hook creates app identity/profile/intended PATIENT role; managed `auth.users` trigger prerequisite. |
| `is_scheduler_or_admin` and named RLS policies — [supabase/migrations/20260826_auth_profiles_rls.sql:55–144](../../supabase/migrations/20260826_auth_profiles_rls.sql#L55-L144) | Selected ownership/staff SELECT and patient update policies; status/MFA and table coverage gaps. |

There are 17 Prisma migration files and three Supabase migration files in the inspected tree. The latest migration tracks the doctor-overlap constraint through Prisma deploy; it has not yet been applied to a deployment environment. The separate runners ([prisma/apply-integrity.ts:6–14](../../prisma/apply-integrity.ts#L6-L14), [prisma/apply-supabase.ts:6–20](../../prisma/apply-supabase.ts#L6-L20)) are not a single tracked migration ledger for all objects. CI applies Prisma/integrity, not the Supabase collection. Fresh/upgrade compatibility and live object validity remain UNKNOWN.

Medical scan migrations initially set existing rows REJECTED then changed defaults to PENDING and later NOT_SCANNED ([prisma/migrations/20261029000000_document_security_scan/migration.sql:1–7](../../prisma/migrations/20261029000000_document_security_scan/migration.sql#L1-L7), [prisma/migrations/20261030000001_default_documents_to_unscanned/migration.sql:1–2](../../prisma/migrations/20261030000001_default_documents_to_unscanned/migration.sql#L1-L2)). These source operations do not establish which migration ran or approve legacy files.

## Keys, functional dependencies and relationship interpretation

Required PK/UQ values are candidate keys under their declared SQL semantics. Examples:
- `User.id`, required `authSubject` and `email` each determine that row's attributes.
- `Role.code → id, description`; `Department.code/name → department row`.
- `(UserRole.userId,roleId) → assignedAt`.
- `(DoctorDepartment.doctorId,departmentId) → isPrimary`.
- `(VisitTypeDuration.doctorId,visitType) → min/max/default duration`.
- `Appointment.publicReference → appointment attributes`; `Payment.idempotencyKey → payment row`.

Evidence is each declaration above. Nullable unique values (Patient.userId/phone, Appointment.requestId, Invitation.acceptedUserId etc.) are not whole-table candidate keys under ordinary NULL semantics. DoctorId does not determine a single department; one appointment can have multiple payment attempts. There is no single “patient appointment payment” relation implied by a simplified diagram.

Undeclared relationships must not be invented: WaitlistEntry.resultingAppointmentId is nullable unique but has no relation/FK; MedicalDocument.uploadedByUserId and SiteSetting.updatedById are identifiers without declared FKs; AuditLog.entityId is polymorphic/unconstrained. Separate doctor/patient FKs on ConsultationNote do not enforce equality with the linked appointment's current values.

## Normal-form analysis

| Form | Supported reasoning | Honest conclusion |
|---|---|---|
| 1NF | Scalar fields and explicit row keys; roles/memberships decomposed. JSON/free clinical text may contain semantically multiple values; one SQL JSON column is not sufficient proof of domain atomicity. | Partial structural support; full semantic 1NF UNKNOWN without attribute dictionary/use cases. |
| 2NF | UserRole non-key assignedAt and DoctorDepartment isPrimary describe the entire membership pair; no partial dependency evidenced for those joins. | Supported for those observed relations under stated semantics; UUID PK alone does not prove whole-schema 2NF or exhaust candidate keys. |
| 3NF | Many descriptions are separated and referenced; all domain FDs, historical identities and JSON content are not specified. ConsultationNote.appointmentId is itself a unique candidate key, so repeated patient/doctor columns are not automatically a transitive-dependency violation. | Whole-schema 3NF UNKNOWN. No genuine normal-form violation established solely from diagram repetition. |

Formal normal-form proof requires all candidate keys/FDs and domain semantics, not just table names. Test synthetic update/insert/delete anomalies after those are specified.

## Stored snapshots and derived data

**IMPLEMENTED:** appointment fee/currency and estimated duration, queue date/priority score, prediction features/confidence, clinical-note identity references and notification event JSON. [src/server/services/booking-service.ts:188–220](../../src/server/services/booking-service.ts#L188-L220), [src/server/services/booking-service.ts:370–397](../../src/server/services/booking-service.ts#L370-L397), [prisma/schema.prisma:596–660](../../prisma/schema.prisma#L596-L660).

**Engineering interpretation, not verified author rationale:** fee/event/prediction snapshots can preserve historical decisions even when current configuration changes. That is reasonable denormalization for history/audit, not automatic 3NF failure. Queue date/score and note identity need explicit invariants; current transfer updates can leave derived values inconsistent ([src/server/services/doctor-status-service.ts:329–344](../../src/server/services/doctor-status-service.ts#L329-L344)). Determine whether note doctor means original author or current assignee before choosing any “normalization fix.”

## Transactions, deletion and recovery

Booking creates hold/history/prediction/audit in one Serializable transaction with doctor lock; documents attach afterward. Payment locks appointment; transfer/consultation/offboarding paths use different write boundaries. Therefore atomicity is feature-specific and incomplete, not a global ORM guarantee. [src/server/services/booking-service.ts:65–245](../../src/server/services/booking-service.ts#L65-L245), [app/api/v1/appointments/route.ts:41–49](../../app/api/v1/appointments/route.ts#L41-L49), [src/server/services/reception-service.ts:102–159](../../src/server/services/reception-service.ts#L102-L159).

CASCADE/RESTRICT/SET NULL are transcribed above; they do not substitute for approved clinical retention or consent. Local volume persistence is not backup/PITR/restore evidence. Database access, encryption, RPO/RTO, live indexes/EXPLAIN and restoration remain UNKNOWN.

[Current diagrams](07-uml-and-diagrams.md) show only declared relationships. [Remediation](../02-production-remediation-plan.md) proposes deployable SQL, restricted roles, consistent commands and safe repair; none was applied.

