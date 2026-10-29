# Research limitations and unknowns

Evidence date: 2026-10-29 (Asia/Katmandu). Branch `v1`; source HEAD `60a23510395aee3bc7b3c80818ea002736eab06e`. Findings apply to the inspected working tree, including pre-existing changes, not to every deployment or later revision.

## Evidentiary boundary

This package contains a static repository assessment and a proposed evaluation protocol. **No product tests, build, migrations, seeded database, provider requests, browser journeys, dependency advisory lookup, production inspection or user study were executed.** Existing test assertions and CI configuration do not establish passing results. Documentation-link/reference checks, if reported, concern these artifacts only.

The source supports a web appointment-scheduling implementation with authentication/roles, availability generation, timed holds, payment integration code, waitlists, consultation records and document access paths. It also exposes source-level gaps. “Implemented” must not be expanded into “secure,” “clinically effective,” “production-ready,” or “evaluated.”

See [implementation-evidence.md](implementation-evidence.md) for exact classifications and paths.

## Threats to validity

| Limitation | Evidence / consequence |
| --- | --- |
| Dirty source specimen | HEAD alone omits audited modifications/untracked files. Preserve a redacted snapshot and hashes before publication; line references may drift. |
| Static rather than dynamic observation | E03–E26 identify code behavior and gaps; exceptions, transaction semantics, integration contracts and complete journeys remain untested. |
| Partial inspection depth | All 67 API route files were inventoried/searched, but selected handlers received detailed reads. The manifest is not an exhaustive formal proof or complete vulnerability assessment. |
| Declared schema versus deployed database | The 27-model schema, supplemental integrity SQL and Supabase policies were read. Their successful application, consistency, grants, extensions and live catalog are unknown. See database-design.md. |
| Conditional and incomplete test coverage | 67 unit declarations and four integration declarations were inspected, not executed. Mocked Stripe construction does not prove actual signature validation; fixture/order-dependent integration tests do not cover all writers. See security-and-testing-matrix.md. |
| Historical results differ in specimen | `docs/testing/TEST_COVERAGE.md:3–13` identifies an earlier commit/inventory. Those results cannot be attributed to the current working tree. |
| Missing empirical outcomes | No current measured performance, availability, usability, clinical, fairness or comparative outcome evidence was found. No effect size, satisfaction score or waiting-time reduction can be reported. |
| Prototype financial semantics | Local refund labels do not demonstrate returned funds (`booking-service.ts:412–428`, `doctor-status-service.ts:352–358`); eSewa points to UAT (`payment-service.ts:119–174`). Provider/currency/operational fitness is unknown. |
| Heuristic rather than learned inference | `duration-estimator.ts:38–43` performs fixed arithmetic. `booking-service.ts:209–216` records a fixed confidence value, not measured uncertainty. Accuracy/calibration and clinical suitability are unknown. |
| Local notification states | `outbox-service.ts:10–36` sets SENT without transport acknowledgment. Notification enums do not prove delivered email/SMS/push. |
| Context dependence | Timezone boundaries, priority/refund policies, staffing permissions, concurrency and failure recovery may affect outcomes; no external validity to other clinics is established. |

## Claims that must remain qualified

**IMPLEMENTED BUT NOT TESTED:** source paths for authentication, MFA, calendar generation, booking, Stripe/eSewa/cash, waiting lists, records and uploads exist. They are candidate features for evaluation, not demonstrated successful real-world workflows.

**PARTIALLY IMPLEMENTED:** authoritative schedule enforcement, replay scope, all-writer concurrency, MFA/resource coverage, refund execution, atomic transfer/reschedule, notification delivery and end-to-end accessibility have documented gaps. Refer to E05,E08–E12,E17–E18,E20–E21,E24–E26. Source omission is direct evidence; a particular exploit, failure frequency or harm was not reproduced.

**PLANNED:** learned duration inference is explicitly deferred (`duration-estimator.ts:31`); roadmap wording does not implement it.

**NOT FOUND:** executed current integration/security/accessibility/performance studies, validated clinical decisions, clinical outcomes, model calibration, proven fairness, regulatory compliance and causal scheduling improvements in the inspected evidence. Absence is scoped to this assessment; external evidence, if any, must be independently supplied and reviewed.

Enum values such as TELEHEALTH, INSURANCE, NO_SHOW and DEAD_LETTER do not by themselves demonstrate video consultations, insurance billing, automatic no-show management or a working dead-letter pipeline.

## Explicit operational unknowns

The deployed release/topology, effective runtime/dependency versions, database migrations/constraints/RLS/grants, storage policies, identity/password/MFA configuration, provider accounts/currency support, refund reconciliation, scheduler operation, monitoring, log redaction, dependency vulnerability status, backup/restore and incident response are **UNKNOWN**. No secret/configuration values or personal/clinical records were inspected to resolve them.

The intended assignment scope for staff check-in, trusted source of clinical priority, doctor activation criteria, schedule-change handling, cancellation/refund policy, retention requirements, performance targets, accessibility target and clinical/privacy approval are **HUMAN VERIFICATION REQUIRED**. Repository UI text is not evidence of that approval.

## Research use and publication

A supportable description is: “A source-inspected web appointment-scheduling implementation was analyzed for architecture, data design, implemented workflows and verification gaps; a reproducible evaluation protocol was proposed.” Do not describe this as a completed clinical evaluation, a learned optimization system or a proven improvement over existing care.

This package supplies no external academic citations and makes no literature-review claim. Any future comparative argument needs independently verified literature and a defined comparator. Any human study needs an appropriate protocol, recruitment/consent and institutional/ethics review where applicable; none is supplied here.

Publish only a reviewed source snapshot and de-identified/synthetic evaluation evidence. Keep credentials, environment values, payment instruments, personal data and patient records out of the evidence package. Record contrary results and missing evidence rather than silently replacing them with expected outcomes.
