# Relationships and referential integrity

Source: [schema.prisma](../../prisma/schema.prisma). [Field catalog](DATABASE_SCHEMA.md). Diagram shows declared FK edges only; repeated model pairs represent different named associations. Live deployment/access unverified.

~~~mermaid
erDiagram
  User ||--o{ Invitation : "invitedBy"
  User |o--o| Invitation : "acceptedUser"
  User ||--o{ UserRole : "user"
  Role ||--o{ UserRole : "role"
  User |o--o| Patient : "user"
  User ||--o| Doctor : "user"
  User |o--o{ Doctor : "createdBy"
  Doctor ||--o{ VisitTypeDuration : "doctor"
  Doctor ||--o{ DoctorDepartment : "doctor"
  Department ||--o{ DoctorDepartment : "department"
  Doctor |o--o{ ConsultationFee : "doctor"
  Department |o--o{ ConsultationFee : "department"
  Doctor ||--o{ AvailabilityRule : "doctor"
  Doctor ||--o{ ScheduleBlock : "doctor"
  User |o--o{ ScheduleBlock : "createdBy"
  Patient ||--o{ Appointment : "patient"
  Doctor ||--o{ Appointment : "doctor"
  Department ||--o{ Appointment : "department"
  Appointment ||--o{ AppointmentStatusHistory : "appointment"
  User |o--o{ AppointmentStatusHistory : "actorUser"
  Appointment ||--o{ TransferOffer : "appointment"
  Doctor ||--o{ TransferOffer : "fromDoctor"
  Doctor ||--o{ TransferOffer : "toDoctor"
  Department ||--o{ TransferOffer : "department"
  Patient ||--o{ IntakeFile : "patient"
  Appointment |o--o{ IntakeFile : "appointment"
  Appointment ||--o| QueueEntry : "appointment"
  Appointment |o--o{ WaitlistEntry : "currentAppointment"
  Patient ||--o{ WaitlistEntry : "patient"
  Doctor ||--o{ WaitlistEntry : "doctor"
  Department ||--o{ WaitlistEntry : "department"
  Appointment ||--o{ Payment : "appointment"
  User ||--o{ Notification : "user"
  Notification ||--o| OutboxMessage : "notification"
  Appointment ||--o{ DurationPrediction : "appointment"
  Doctor ||--o{ DurationPrediction : "doctor"
  User |o--o{ AuditLog : "actorUser"
  Appointment ||--o| ConsultationNote : "appointment"
  Doctor ||--o{ ConsultationNote : "doctor"
  Patient ||--o{ ConsultationNote : "patient"
  Patient ||--o{ MedicalDocument : "patient"
  Appointment |o--o{ MedicalDocument : "appointment"
  User ||--o{ TrustedDevice : "user"
~~~

| Child | Relation | Target | Local FK | Delete policy |
| --- | --- | --- | --- | --- |
| Invitation | invitedBy | User | invitedById | Restrict |
| Invitation | acceptedUser | User | acceptedUserId | SetNull |
| UserRole | user | User | userId | Cascade |
| UserRole | role | Role | roleId | Restrict |
| Patient | user | User | userId | SetNull |
| Doctor | user | User | userId | Restrict |
| Doctor | createdBy | User | createdById | SetNull |
| VisitTypeDuration | doctor | Doctor | doctorId | Cascade |
| DoctorDepartment | doctor | Doctor | doctorId | Cascade |
| DoctorDepartment | department | Department | departmentId | Restrict |
| ConsultationFee | doctor | Doctor | doctorId | Cascade |
| ConsultationFee | department | Department | departmentId | Restrict |
| AvailabilityRule | doctor | Doctor | doctorId | Cascade |
| ScheduleBlock | doctor | Doctor | doctorId | Cascade |
| ScheduleBlock | createdBy | User | createdById | SetNull |
| Appointment | patient | Patient | patientId | Restrict |
| Appointment | doctor | Doctor | doctorId | Restrict |
| Appointment | department | Department | departmentId | Restrict |
| AppointmentStatusHistory | appointment | Appointment | appointmentId | Cascade |
| AppointmentStatusHistory | actorUser | User | actorUserId | SetNull |
| TransferOffer | appointment | Appointment | appointmentId | Cascade |
| TransferOffer | fromDoctor | Doctor | fromDoctorId | Restrict |
| TransferOffer | toDoctor | Doctor | toDoctorId | Restrict |
| TransferOffer | department | Department | departmentId | Restrict |
| IntakeFile | patient | Patient | patientId | Cascade |
| IntakeFile | appointment | Appointment | appointmentId | SetNull |
| QueueEntry | appointment | Appointment | appointmentId | Cascade |
| WaitlistEntry | currentAppointment | Appointment | currentAppointmentId | SetNull |
| WaitlistEntry | patient | Patient | patientId | Cascade |
| WaitlistEntry | doctor | Doctor | doctorId | Cascade |
| WaitlistEntry | department | Department | departmentId | Restrict |
| Payment | appointment | Appointment | appointmentId | Restrict |
| Notification | user | User | userId | Cascade |
| OutboxMessage | notification | Notification | notificationId | Cascade |
| DurationPrediction | appointment | Appointment | appointmentId | Cascade |
| DurationPrediction | doctor | Doctor | doctorId | Restrict |
| AuditLog | actorUser | User | actorUserId | SetNull |
| ConsultationNote | appointment | Appointment | appointmentId | Restrict |
| ConsultationNote | doctor | Doctor | doctorId | Restrict |
| ConsultationNote | patient | Patient | patientId | Restrict |
| MedicalDocument | patient | Patient | patientId | Restrict |
| MedicalDocument | appointment | Appointment | appointmentId | SetNull |
| TrustedDevice | user | User | userId | Cascade |

## Cardinality and omissions

- Unique User patient/doctor links are optional one-to-one; UserRole/DoctorDepartment are composite-key joins.
- Appointment has at most one QueueEntry and ConsultationNote; Notification at most one OutboxMessage.
- WaitlistEntry.resultingAppointmentId is unique UUID without an FK; currentAppointmentId has an optional FK/SetNull.
- MedicalDocument.uploadedByUserId and SiteSetting.updatedById lack User FKs. AuditLog.entityId is polymorphic metadata.
- Note doctorId/patientId and transfer doctor/department FKs do not guarantee agreement with the linked appointment.
- Restrict on notes/documents/payments preserves references; Cascade on history/queue/predictions/notifications is not approved retention and can erase evidence if parent deletion is allowed.
- Supabase auth.users is outside Prisma; authSubject is unique but not a Prisma FK. Signup trigger creates app identities; no reverse deletion/sync trigger found.

[Migration/integrity review](DATA_INTEGRITY.md).
