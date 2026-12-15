# Documentation index

This index links the current engineering documentation and retained historical records. The [project status report](PROJECT_STATUS_REPORT.md) and the “current disposition” section of the [security findings](security/SECURITY_AUDIT.md) are the current summaries as of 14 December 2026. Older counts, implementation states, and audit conclusions are tied to their stated dates and should not be reused as current facts.

## Architecture

- [System architecture](architecture/SYSTEM_ARCHITECTURE.md)
- [Repository inventory](architecture/PROJECT_STRUCTURE.md)
- [Data flow](architecture/DATA_FLOW.md)
- [Observed decisions](architecture/ARCHITECTURE_DECISIONS.md)

## Modules

- [Authentication](modules/AUTHENTICATION.md)
- [Patient](modules/PATIENT_MODULE.md)
- [Doctor](modules/DOCTOR_MODULE.md)
- [Administration and reception](modules/ADMIN_MODULE.md)
- [Scheduling](modules/APPOINTMENT_SCHEDULING.md)
- [Waitlist](modules/WAITLIST_MANAGEMENT.md)
- [Payments](modules/PAYMENTS.md)
- [Notifications](modules/NOTIFICATIONS.md)

## Data, interfaces, security

- [Schema/fields](database/DATABASE_SCHEMA.md)
- [Relationships/ER diagram](database/RELATIONSHIPS.md)
- [Integrity/migrations](database/DATA_INTEGRITY.md)
- [API reference](api/API_REFERENCE.md)
- [API security](api/API_SECURITY.md)
- [Security audit](security/SECURITY_AUDIT.md)
- [Access matrix](security/ACCESS_CONTROL.md)

## Engineering and operations

- [Implementation status](engineering/IMPLEMENTATION_STATUS.md)
- [Canonical tasks and acceptance criteria](engineering/TASK_TRACKER.md)
- [Verified completed work](engineering/COMPLETED_WORK.md)
- [Pending work/roadmap](engineering/PENDING_WORK.md)
- [Bugs](engineering/BUG_TRACKER.md)
- [Technical debt](engineering/TECHNICAL_DEBT.md)
- [Changelog](engineering/CHANGELOG.md)
- [Production readiness](engineering/PRODUCTION_READINESS.md)
- [Test strategy](testing/TEST_STRATEGY.md)
- [Checks/coverage inventory](testing/TEST_COVERAGE.md)
- [Local setup/environment reference](deployment/LOCAL_SETUP.md)
- [Deployment guide](deployment/DEPLOYMENT_GUIDE.md)

## Retained documentation

Earlier counts, completion labels, commands, and hosting statements are historical/design evidence, not current verification. These files are preserved:

- [Progress: 2026-09-17](PROJECT_PROGRESS.md)
- [Assessment: 2026-09-24](PROJECT_STATUS_ASSESSMENT.md)
- [Status report: 2026-09-30](archive/PROJECT_STATUS_REPORT_2026-09-30.md)
- [Production runbook](PRODUCTION_RUNBOOK.md) and [Stripe operations](STRIPE_PAYMENT_OPERATIONS.md)
- [Auth requirements](requirements/authentication-and-authorization.md) and [frontend requirements](requirements/frontend-authentication.md)
- [Earlier auth architecture](architecture/authentication-authorization.md)
- [Auth rollout](plans/authentication-rollout.md) and [frontend plan](plans/frontend-delivery-plan.md)
- [Legacy auth tracker](tracking/authentication.md) and [frontend tracker](tracking/frontend-delivery.md)

Legacy AUTH identifiers form a separate historical namespace. The new canonical tracker is `engineering/TASK_TRACKER.md`; do not join these files by bare task ID.

## Maintenance rules

Link status changes to source and executed verification, recording commit/environment. Mark omitted checks NOT EXECUTED. Security finding IDs SEC-F* and bug IDs BUG-* point to remediation tasks. Regenerate route/model catalogs after source changes and review their contract/security notes. Keep private data and raw sensitive logs out of documentation.
