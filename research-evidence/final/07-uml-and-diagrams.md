# UML and editable diagrams

These diagrams were authored against the earlier 31 October 2026 source snapshot. They are retained as editable historical design artifacts, not as current workflow evidence. Booking, security, and deployment behavior has changed since they were drawn; refresh and review each diagram before including it in a current viva or paper. They do not establish live topology, and no renderer/export verification is recorded.

## D01 — system architecture

```mermaid
flowchart LR
  B["Browser: React client components"] -->|"HTTP with cookies"| H["Next app/api/v1 handlers"]
  B -->|"password and TOTP SDK"| A["Supabase Auth: external"]
  SC["Next server components"] --> G["requireUser / role / patient / doctor guards"]
  H --> G
  H --> S["Server domain services"]
  SC --> DB["PrismaClient and PrismaPg"]
  G --> A
  G --> DB
  S --> DB
  DB --> PG["PostgreSQL"]
  S --> ST["Supabase Storage: external"]
  S --> PAY["Stripe or eSewa: external"]
  B -->|"Elements or signed form"| PAY
  PAY -->|"provider callback"| H
  J["Scheduled GitHub workflow definition"] -->|"bearer job requests"| H
```

Source: [src/lib/api.ts:1–14](../../src/lib/api.ts#L1-L14), [src/server/auth/require-user.ts:14–98](../../src/server/auth/require-user.ts#L14-L98), [src/server/db.ts:1–15](../../src/server/db.ts#L1-L15), [app/api/v1/appointments/route.ts:30–61](../../app/api/v1/appointments/route.ts#L30-L61), [src/server/services/payment-service.ts:119–174](../../src/server/services/payment-service.ts#L119-L174), [.github/workflows/scheduled-jobs.yml:31–37](../../.github/workflows/scheduled-jobs.yml#L31-L37). Arrows show observed calls, not independently deployed microservices or proven active jobs.

## D02 — ER diagram of declared model relationships

Entities use Prisma model names; mapped physical tables and all scalar columns appear in [database dictionary](04-database-design.md). Optional parent endpoints follow nullable relation fields; child endpoints are optional one for unique FK, otherwise many. Multiple User/Doctor edges distinguish creator/author/assignee relationships. This is a full declared-FK view, not a claim of semantic normalization.

```mermaid
erDiagram
  User ||--o{ Invitation : invitedBy
  User o|--o| Invitation : acceptedUser
  User ||--o{ UserRole : user
  Role ||--o{ UserRole : role
  User o|--o| Patient : user
  User ||--o| Doctor : user
  User o|--o{ Doctor : createdBy
  Doctor ||--o{ VisitTypeDuration : doctor
  Doctor ||--o{ DoctorDepartment : doctor
  Department ||--o{ DoctorDepartment : department
  Doctor o|--o{ ConsultationFee : doctor
  Department o|--o{ ConsultationFee : department
  Doctor ||--o{ AvailabilityRule : doctor
  Doctor ||--o{ ScheduleBlock : doctor
  User o|--o{ ScheduleBlock : createdBy
  Patient ||--o{ Appointment : patient
  Doctor ||--o{ Appointment : doctor
  Department ||--o{ Appointment : department
  Appointment ||--o{ AppointmentStatusHistory : appointment
  User o|--o{ AppointmentStatusHistory : actorUser
  Appointment ||--o{ TransferOffer : appointment
  Doctor ||--o{ TransferOffer : fromDoctor
  Doctor ||--o{ TransferOffer : toDoctor
  Department ||--o{ TransferOffer : department
  Patient ||--o{ IntakeFile : patient
  Appointment o|--o{ IntakeFile : appointment
  Appointment ||--o| QueueEntry : appointment
  Appointment o|--o{ WaitlistEntry : currentAppointment
  Patient ||--o{ WaitlistEntry : patient
  Doctor ||--o{ WaitlistEntry : doctor
  Department ||--o{ WaitlistEntry : department
  Appointment ||--o{ Payment : appointment
  User ||--o{ Notification : user
  Notification ||--o| OutboxMessage : notification
  Appointment ||--o{ DurationPrediction : appointment
  Doctor ||--o{ DurationPrediction : doctor
  User o|--o{ AuditLog : actorUser
  Appointment ||--o| ConsultationNote : appointment
  Doctor ||--o{ ConsultationNote : doctor
  Patient ||--o{ ConsultationNote : patient
  Patient ||--o{ MedicalDocument : patient
  Appointment o|--o{ MedicalDocument : appointment
  User ||--o{ TrustedDevice : user
  SiteSetting {
    string key PK
    json value
  }
```

Evidence: [prisma/schema.prisma:151–722](../../prisma/schema.prisma#L151-L722) (43 relation declarations transcribed). No arrow is invented for WaitlistEntry.resultingAppointmentId, MedicalDocument.uploadedByUserId, SiteSetting.updatedById or AuditLog.entityId because they lack declared FKs. Supabase auth.users is an external auth object, not a Prisma User relation. Entity participation does not guarantee every parent has a child.

## D03 — use-case view

Mermaid flowchart approximates UML use-case notation; it is not a formal authorization model. Cases are source-supported capabilities with qualifications in security/workflow chapters.

```mermaid
flowchart LR
  V["Visitor"] --> Discover(["Discover doctors and advisory slots"])
  V --> Auth(["Register / login / recover account"])
  P["Patient"] --> Hold(["Hold own appointment and initiate payment"])
  P --> Manage(["Own cancel / attendance / waitlist"])
  P --> Records(["Upload/view own documents and shared notes"])
  D["Doctor"] --> Schedule(["Own sessions / blocks / visit durations"])
  D --> Clinical(["Assigned consultation and clinical notes"])
  D --> Status(["Doctor status / transfer request"])
  R["Receptionist"] --> Desk(["Queue / walk-in / cash received / check-in"])
  R --> Status
  ADM["Admin / superadmin"] --> Catalogue(["Departments / fees / doctors / staff / branding"])
  ADM --> Desk
  ADM --> Status
  SA["Superadmin"] --> Elevated(["Create elevated-role invitations"])
```

Evidence: [app/api/v1/appointments/route.ts:14–67](../../app/api/v1/appointments/route.ts#L14-L67), [app/api/v1/me/doctor/appointments/[appointmentId]/note/route.ts:10–39](../../app/api/v1/me/doctor/appointments/[appointmentId]/note/route.ts#L10-L39), [app/api/v1/doctors/[doctorId]/status/route.ts:10–55](../../app/api/v1/doctors/[doctorId]/status/route.ts#L10-L55), [app/api/v1/reception/cash/route.ts:10–22](../../app/api/v1/reception/cash/route.ts#L10-L22), [src/server/services/invitation-service.ts:16–23](../../src/server/services/invitation-service.ts#L16-L23). Doctor check-in is also permitted broadly by actual handler; omitted edge is not a denial. Admin high-role resend/revoke exceptions and staff MFA read gaps remain.

## D04 — selected implemented service classes

Methods are selected real symbols; diagram omits signatures/other helpers for readability. Dashed dependency means uses/calls, not inheritance. BookingService does **not** call AvailabilityService to validate working sessions.

```mermaid
classDiagram
  class PrismaClient
  class DurationEstimator {
    +estimate(features, bounds)
  }
  class BookingService {
    +create(input)
    +expireHolds()
    +markPendingPayment(appointmentId, paymentId)
    +confirmPaidAppointment(paymentId, actorUserId)
    +cancel(appointmentId, actorUserId, reason, options)
    +confirmAttendance(appointmentId, attending, actorUserId)
  }
  class AvailabilityService {
    +listSlots(doctorId, localDate, visitType, options)
    +listAvailableDates(doctorId, fromDate, days, visitType)
  }
  class PaymentService {
    +createCheckout(appointmentId, patientUserId, provider, idempotencyKey)
    +createCashHold(appointmentId)
    +handleStripeWebhook(rawBody, signature)
    +handleEsewaWebhook(payload)
    +syncStripePayment(appointmentId)
  }
  class WaitlistService {
    +join(input)
    +notifyNext(doctorId, preferredDate)
    +confirm(waitlistId, patientId, actorUserId)
    +expireStaleOffers()
  }
  class DoctorStatusService {
    +setStatus(doctorId, status, actorUserId)
    +requestManualTransfer(params)
    +decideTransfer(params)
  }
  class ConsultationNoteService {
    +getForDoctor(appointmentId, doctorId)
    +save(input)
    +listForPatient(patientId)
  }
  class MedicalDocumentService {
    +upload(input)
    +assertAttachable(patientId, documentIds)
    +attach(appointmentId, patientId, documentIds)
    +signedUrlFor(documentId, viewer, options)
  }
  BookingService ..> PrismaClient
  BookingService ..> DurationEstimator
  AvailabilityService ..> PrismaClient
  AvailabilityService ..> DurationEstimator
  PaymentService ..> BookingService
  PaymentService ..> PrismaClient
  WaitlistService ..> BookingService
  WaitlistService ..> AvailabilityService
  DoctorStatusService ..> AvailabilityService
  DoctorStatusService ..> BookingService
  ConsultationNoteService ..> PrismaClient
  MedicalDocumentService ..> PrismaClient
```

Evidence: [src/server/services/booking-service.ts:55–62](../../src/server/services/booking-service.ts#L55-L62), [src/server/services/availability-service.ts:17–32](../../src/server/services/availability-service.ts#L17-L32), [src/server/services/payment-service.ts:1–33](../../src/server/services/payment-service.ts#L1-L33), [src/server/services/waitlist-service.ts:46–57](../../src/server/services/waitlist-service.ts#L46-L57), [src/server/services/doctor-status-service.ts:12–36](../../src/server/services/doctor-status-service.ts#L12-L36), [src/server/services/consultation-note-service.ts:24–35](../../src/server/services/consultation-note-service.ts#L24-L35), [src/server/services/medical-document-service.ts:146–148](../../src/server/services/medical-document-service.ts#L146-L148). Full method implementations are cited by workflow chapter.

## D05 — registration and guarded access

```mermaid
sequenceDiagram
  actor U as User
  participant UI as AuthForm
  participant AU as Supabase Auth
  participant SQL as Signup trigger SQL
  participant DB as Application tables
  participant G as Server guard
  U->>UI: Submit signup
  UI->>AU: signUp(email, password, metadata)
  opt Latest signup hook installed
    AU->>SQL: auth.users insert trigger
    SQL->>DB: User / intended PATIENT role / profile
  end
  Note over AU,SQL: Provider configuration and installed trigger UNKNOWN
  U->>UI: Login
  UI->>AU: signInWithPassword
  U->>G: Protected operation with session
  G->>AU: getUser
  G->>DB: Lookup authSubject, ACTIVE, roles/profile
  opt Doctor or role guard
    G->>AU: Get assurance
    G->>DB: Check trusted device
  end
  Note over G: Basic requireUserContext omits staff MFA
```

Source: [src/components/auth-form.tsx:71–110](../../src/components/auth-form.tsx#L71-L110), [supabase/migrations/20260914220000_auth_signup_prerequisites.sql:19–53](../../supabase/migrations/20260914220000_auth_signup_prerequisites.sql#L19-L53), [src/server/auth/require-user.ts:14–98](../../src/server/auth/require-user.ts#L14-L98), [src/server/auth/mfa.ts:31–56](../../src/server/auth/mfa.ts#L31-L56).

## D06 — booking with actual replay/attachment boundaries

```mermaid
sequenceDiagram
  actor P as Patient
  participant H as appointments POST
  participant G as requirePatientContext
  participant MD as MedicalDocumentService
  participant BS as BookingService
  participant DB as PostgreSQL through Prisma
  P->>H: Payload + optional UUID key
  H->>G: Verify patient
  H->>MD: assertAttachable(patient, documentIds)
  H->>BS: create(input)
  BS->>BS: Reject past start
  BS->>DB: Begin Serializable / lookup requestId
  alt Existing requestId
    DB-->>BS: Existing appointment
    Note over BS,DB: No replay owner/body comparison
  else New requestId
    BS->>DB: Lock doctor / eligibility, offers, block, fee checks
    Note over BS: No recurring-session or grid validation
    BS->>DB: Insert HELD / history / prediction / audit
    opt Exclusion installed and overlap exists
      DB-->>BS: Conflict / rollback
    end
  end
  BS-->>H: Committed or replayed appointment
  H->>MD: attach after booking transaction
  MD->>DB: Separate updateMany
  Note over MD,DB: Target appointment patient not checked here
  H-->>P: 201 fields or error
```

Source: [app/api/v1/appointments/route.ts:29–67](../../app/api/v1/appointments/route.ts#L29-L67), [src/server/services/booking-service.ts:62–245](../../src/server/services/booking-service.ts#L62-L245), [src/server/services/medical-document-service.ts:225–244](../../src/server/services/medical-document-service.ts#L225-L244). Success arrows represent the success branch; any thrown check/constraint aborts that branch. This diagram intentionally does not draw the planned atomic attachment fix.

## D07 — Stripe attempt and signed settlement

```mermaid
sequenceDiagram
  actor P as Patient
  participant H as Checkout handler
  participant PS as PaymentService
  participant DB as PostgreSQL
  participant S as Stripe
  participant WH as Stripe webhook handler
  participant BS as BookingService
  P->>H: Owned appointment + key
  H->>PS: createCheckout STRIPE
  PS->>DB: Persist pending attempt
  PS->>BS: markPendingPayment
  PS->>S: Create session with provider idempotency
  S-->>PS: Session
  PS->>DB: Save remote reference
  PS-->>P: Client secret for Elements
  S->>WH: Signed raw-body event
  WH->>PS: handleStripeWebhook
  PS->>PS: Verify signature / settled status / amount / currency / reference
  PS->>DB: Find by session or payment metadata
  PS->>BS: confirmPaidAppointment
  BS->>DB: Lock appointment / record PAID
  alt HELD or PENDING_PAYMENT
    BS->>DB: CONFIRMED / queue / history / notification
  else Other current state
    BS->>DB: Retain money fact / audit without reopening
  end
```

Source: [src/server/services/payment-service.ts:253–390](../../src/server/services/payment-service.ts#L253-L390), [src/server/services/payment-service.ts:452–458](../../src/server/services/payment-service.ts#L452-L458), [src/server/services/booking-service.ts:312–402](../../src/server/services/booking-service.ts#L312-L402). Same-key replay/provider/network errors omitted for readability; they are not fully recovered. SQL HELD→CONFIRMED incompatibility and hold-deadline/duplicate-attempt gaps remain. No provider refund is implied.

## D08 — eSewa invalid-signature behavior

```mermaid
sequenceDiagram
  participant E as eSewa callback caller
  participant H as eSewa callback route
  participant PS as PaymentService
  participant DB as PostgreSQL
  participant V as Provider status service
  participant BS as BookingService
  E->>H: Callback data
  H->>PS: handleEsewaWebhook
  PS->>DB: Find stored transaction reference
  alt Already PAID
    PS-->>H: CONFIRMED shortcut
  else Pending or other attempt
    PS->>PS: verifyEsewaSignature
    alt Invalid signature
      PS->>DB: Set FAILED
      PS-->>H: Reject invalid signature
    else Valid signature
      PS->>V: Verify stored amount / merchant / reference status
      alt Complete and matching
        PS->>BS: confirmPaidAppointment
      else Not complete or mismatching
        PS->>DB: Set FAILED
      end
    end
  end
```

Source: [src/server/services/payment-service.ts:177–224](../../src/server/services/payment-service.ts#L177-L224), [app/api/v1/payments/webhooks/esewa/route.ts:8–31](../../app/api/v1/payments/webhooks/esewa/route.ts#L8-L31). This is a documented defect path, not recommended authentication ordering. A nonexistent reference/error also aborts; it is not a successful callback.

## D09 — cancellation and local refund labels

```mermaid
sequenceDiagram
  actor P as Patient
  participant H as Cancel handler
  participant BS as BookingService
  participant DB as PostgreSQL
  participant WL as WaitlistService
  P->>H: Cancel own appointment
  H->>BS: cancel with patient refund policy
  BS->>DB: Begin transaction / load appointment / lock doctor
  BS->>DB: Read PAID online payments
  BS->>BS: Calculate refund tier
  BS->>DB: Local refund enum + processed false
  BS->>DB: CANCELLED + history / commit
  BS->>WL: Release/promote related waitlist work
  H-->>P: Response
  Note over BS,DB: No Stripe/eSewa refund execution in this path
```

Source: [app/api/v1/appointments/[appointmentId]/cancel/route.ts:24–45](../../app/api/v1/appointments/[appointmentId]/cancel/route.ts#L24-L45), [src/server/services/booking-service.ts:405–462](../../src/server/services/booking-service.ts#L405-L462), [src/lib/refund-policy.ts:20–25](../../src/lib/refund-policy.ts#L20-L25). Invalid status/SQL transition can reject; diagram does not imply every request succeeds.

## Diagram validation and future revisions

Cross-check each actor/action/class/entity/arrow against source before exporting. Use synthetic-only screenshots and a recorded Mermaid renderer/version for a paper. Rendering/layout checks are **NOT RUN**. Update this file only when implementation changes are evidenced; target architecture remains in [remediation recommendations](../03-security-architecture-recommendations.md), not silently merged here.

