# Healthcare scheduling: academic evidence package

**Examined:** 2026-10-31 (Asia/Katmandu). **Commit:** `639fe3a8333569bca56e53c2499cd475785f61e8`. **Branch:** `v1`. **Project manifest version:** 0.1.0 ([package.json:1–4](../../package.json#L1-L4)). **Method:** local static source/SQL/test-definition review, Git history/status and file-integrity checks.

## What this package establishes

This package describes the **actual current implementation**, not the proposed production architecture. No remediation implementation or new regression result is evidenced after the original audit: HEAD remains the examined commit, there are no tracked source changes, and the remediation plan explicitly says proposed/not implemented ([original plan](../02-production-remediation-plan.md)). A first RM13 test-isolation group was proposed in the conversation but no item/implementation approval or completed change is recorded. Do not call this a remediated release merely because the directory is named `final`.

The current tree includes the committed document-upload/download work and previous scheduling/payment changes. Existing audit/planning documents were untracked at package creation and were retained unchanged. This directory is a new synthesis with corrections/qualifications; it does not overwrite historical evidence.

## Contents

| File | Purpose |
|---|---|
| [01-project-overview.md](01-project-overview.md) | Domain, intended users and scope boundaries |
| [02-requirements.md](02-requirements.md) | Evidence-linked functional/non-functional requirements |
| [03-architecture.md](03-architecture.md) | Actual component/service/data/deployment boundaries |
| [04-database-design.md](04-database-design.md) | All 27 model structures, keys/FKs/indexes and qualified normal-form analysis |
| [05-security-design.md](05-security-design.md) | Implemented controls, gaps and deployment unknowns |
| [06-workflow-and-algorithms.md](06-workflow-and-algorithms.md) | Actual lifecycle and deterministic algorithms |
| [07-uml-and-diagrams.md](07-uml-and-diagrams.md) | Editable Mermaid architecture/ER/use-case/class/sequence sources |
| [08-testing-and-quality.md](08-testing-and-quality.md) | Named tests, honest results status and development/remediation history |
| [09-performance-evaluation.md](09-performance-evaluation.md) | No invented metrics; repeatable benchmark protocol and empty result forms |
| [10-technology-stack.md](10-technology-stack.md) | Locked versions, observed uses and rationale limits |
| [11-installation-and-environment.md](11-installation-and-environment.md) | Isolated setup with placeholders and explicit hazardous-script boundaries |
| [12-limitations-and-future-work.md](12-limitations-and-future-work.md) | Defects, constraints and separately labeled proposals |
| [13-academic-evidence-index.md](13-academic-evidence-index.md) | Chapter/claim/source/diagram/test and screenshot evidence mapping |

## Evidence vocabulary

| Label | Meaning |
|---|---|
| **IMPLEMENTED** | A relevant body of code/SQL was inspected. This proves source presence, not deployed enforcement. |
| **TESTED** | An identified test actually ran against a named commit/environment and has preserved output. **No application feature is newly assigned this label here.** |
| **PARTIAL** | Relevant implementation exists with an evidenced gap or inconsistent path. |
| **ABSENT** | No authored implementation found for the specifically named capability. Vendor support is separate. |
| **UNKNOWN** | Configuration, behavior or outcome cannot be established from available evidence. |
| **NOT APPLICABLE** | Mechanism does not exist in this design, so that mechanism-specific assessment does not apply. |
| **RECOMMENDED / PLANNED** | Proposed control/work only; not counted as implemented. |
| **FUTURE ENHANCEMENT** | Optional scope requiring a stated need and evaluation. |

Original audit classifications remain historical. IMPLEMENTED corresponds broadly to source-verified/implemented-but-runtime-unverified; PARTIAL to partially implemented; ABSENT to not implemented. “Test defined” never means TESTED. Supplied SQL objects are declarations until an installed catalog and negative tests establish enforcement.

## Evidence precedence and history

1. Current code/schema/migration/test bodies at the recorded commit take precedence over diagrams, README prose and earlier reports.
2. [Original technical audit](../01-technical-audit.md) preserves original findings. [Remediation plan](../02-production-remediation-plan.md), [security recommendations](../03-security-architecture-recommendations.md) and [acceptance specification](../04-test-acceptance-criteria.md) preserve proposed work, including 38 cases marked NOT RUN.
3. Corrections retained here: the actual SQL trigger is `appointments_transition_guard`; integration gate is DATABASE_URL presence, not a dedicated safe-test flag; its four cases are concurrent/overlap/same-day/different-day, not past-time/block cases. Stripe event metadata provides an existing recovery fallback ([src/server/services/payment-service.ts:452–458](../../src/server/services/payment-service.ts#L452-L458)).
4. Additional cache evidence: installed Supabase SSR supplies privacy headers as a second `setAll` argument, while the app middleware ignores it ([node_modules/@supabase/ssr/src/types.ts:32–59](../../node_modules/@supabase/ssr/src/types.ts#L32-L59), [src/lib/supabase/middleware.ts:10–17](../../src/lib/supabase/middleware.ts#L10-L17)). That is a source gap, not proof of a deployed cache leak.
5. [Development history and results ledger](08-testing-and-quality.md) separates Git subjects, actual code, proposed fixes and absent verification.

## Limits and safe academic use

No app/test/build/migration, database query, browser session, production/private environment inspection, payment operation or deployment was performed to create this package. Node CLI version was read without executing application code. No real user, feedback, clinical validation, compliance, capacity or production success is established. No screenshots were captured; required synthetic screenshots are listed as missing.

Third-party/generated code was inspected selectively; private `.env*`, `.vercel` configuration, production records, managed-service settings and prior test logs were not used as evidence. `.next` presence is not a current passing build. Source links use repository-relative paths with line anchors; line references must be regenerated after source changes. Mermaid is editable source; rendering/export verification remains future work.

The installation and evaluation files are **instructions/protocols for later isolated execution**, not records of execution. Preserve secret values, tokens, clinical data and personal identifiers outside academic artifacts. Readiness statements require actual evidence, including failures and unresolved assumptions.

