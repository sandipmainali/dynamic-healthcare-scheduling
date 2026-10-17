# Observed architecture decisions

These are reconstructed observations, not retroactively approved ADRs. Dates/approval are not inferred from timestamps.

| Decision | Evidence | Tradeoff / follow-up |
| --- | --- | --- |
| One UI/API deployment | app/, next.config.ts, Dockerfile | Simple operations; handlers/pages still contain domain logic |
| Separate identity and application authorization | require-user.ts, auth trigger SQL | Direct DB routes need explicit status/role/resource guards |
| PostgreSQL overlap invariant | postgres_integrity.sql | Strong when installed; separate deployment step |
| Temporary reservation before payment | BookingService | Cleanup cadence, replay scope, settlement races need correction |
| Rules-based duration estimation | duration-estimator.ts; heuristic-v1 | Explainable baseline; no learned-model accuracy evidence |
| Patient decides transfer offers | DoctorStatusService; appointment-actions.tsx | Changed-time substitution and multi-write failure need correction |
| Private clinical storage | medical-document-service.ts | Short-lived URLs; existing bucket security and malware controls unverified |
| 24-hour staff device trust | mfa-policy.ts; trusted-device.ts | Hashed tokens; guard coverage/revocation inconsistent |
| Persisted notification outbox | schema; outbox-service.ts | Adapter/retry semantics unfinished |
| Standalone image and HTTP jobs | Dockerfile; workflows | Branch policy and job/runtime evidence unresolved |

Sources are linked in [architecture](SYSTEM_ARCHITECTURE.md) and the [inventory](PROJECT_STRUCTURE.md).

## Decisions still needed

1. Clinical priority authority, patient booking/overlap policy, canonical schedule validation/locking: APT-001, APT-002, DB-003.
2. Refund-request versus settled accounting, transfer fee policy, reconciliation ownership: PAY-001, SCH-003.
3. Waitlist aging/fairness, reserved offer semantics, earlier-slot eligibility: WAIT-001, WAIT-002.
4. Note amendment history, document retention, MFA revocation, staff permissions/privacy promises: SEC-003, DOC-004, RBAC-001.
5. Release branch, job cadence, pool budgets, recovery objectives, license: DEVOPS-001, DEVOPS-003, DOCS-002.

Future ADRs should record options, selected behavior, migration/rollback, and validation. [Task tracker](../engineering/TASK_TRACKER.md).
