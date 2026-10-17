# Administration and reception audit

Overall: **IN PROGRESS**. Role dashboards and APIs exist; none has verified end-to-end acceptance evidence.

| Capability | Status | Source / endpoints | Database / tests |
| --- | --- | --- | --- |
| Admin/superadmin overview | IMPLEMENTED — UNVERIFIED | [admin page](../../app/admin/page.tsx), role-guarded layout | Counts, recent appointments/audits; no analytics test |
| Departments | IMPLEMENTED — UNVERIFIED | [handlers](../../app/api/v1/admin/departments), [manager](../../src/components/admin/department-manager.tsx) | Department; create/update/soft-deactivate, no DELETE endpoint |
| Doctor provision/access/department | IN PROGRESS | [handlers](../../app/api/v1/admin/doctors), [service](../../src/server/services/admin-doctor-service.ts) | User/Doctor/UserRole/DoctorDepartment; no runtime tests |
| Staff invitation/review/status | IN PROGRESS | [invites](../../app/api/v1/admin/invitations), [staff](../../app/api/v1/admin/staff) | Invitation/roles/status; target MFA/reconciliation incomplete |
| Consultation fees | IMPLEMENTED — UNVERIFIED | [fee handlers](../../app/api/v1/admin/fees), [resolver](../../src/server/services/fee-service.ts) | ConsultationFee, snapshots on Appointment; no effective-period tests |
| Branding | IMPLEMENTED — UNVERIFIED | [branding handler](../../app/api/v1/admin/branding/route.ts), [service](../../src/server/services/branding-service.ts) | SiteSetting/public storage; no storage runtime |
| Queue and manual walk-in | IN PROGRESS | [reception](../../app/reception/page.tsx), [service](../../src/server/services/reception-service.ts), /reception/queue, /walk-in | Patient/Appointment/Payment/QueueEntry; no tests |
| Cash/check-in | IN PROGRESS | /reception/cash, /appointments/[appointmentId]/check-in | Payment/History/QueueEntry; ledger/race/assignment gaps |
| Doctor unavailability | IN PROGRESS | /doctors/[doctorId]/status allows admin/reception | Doctor/TransferOffer/Notification; not full staffed oversight |
| Audit/reporting | IN PROGRESS | Recent AuditLog view in admin overview | No dedicated audit search/export/reporting subsystem |
| Role/permission editor and broad system configuration | NOT STARTED beyond fixed roles/branding/fees | No generic capability editor/tenant/settings API found | Role/UserRole are not a permission governance engine |

Direct doctor creation is allowed to ADMIN and SUPERADMIN. Creating ADMIN/SUPERADMIN invitations requires SUPERADMIN. Resend/revoke and staff status guards are less target-specific. Detailed [actual matrix](../security/ACCESS_CONTROL.md).

Offboarding retains clinical history, disables user/doctor, optionally cancels upcoming visits, revokes device trust, and attempts provider ban/signout. Provider result errors are incompletely handled; signout receives an auth subject rather than a demonstrated session token. Source excludes active visits whose start is already past from its upcoming query; reactivation does not reset offline clinical status. These are risks requiring lifecycle tests, not verified revocation guarantees.

The fee resolver chooses doctor-specific schedule before global fallback, latest effective date first, and booking snapshots minor-unit fee/currency. Fee endpoints use NPR. Interval boundary/concurrent edits and removed override fallback remain untested.

Next: ADM-001/002, RBAC-003, AUTH-002/003, PAY-004, SCH-003, DEVOPS-001. [Tracker](../engineering/TASK_TRACKER.md).
