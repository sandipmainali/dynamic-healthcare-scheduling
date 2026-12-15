# Academic project evidence

## Project ownership and contribution

I developed this project as an academic software-engineering project focused on outpatient appointment scheduling. My contribution is the design and implementation of the web application, its scheduling and booking workflows, the supporting database schema, and the review of their engineering limits. The current source demonstrates a rules-based scheduling system with dynamic availability and appointment holds.

The application does not contain a trained duration-prediction model. Its duration estimator is a deterministic heuristic based on visit type, configured defaults, and an age policy. Triage priority is assigned by authorized clinic staff and changes queue order; it does not alter reserved duration. I do not claim predictive accuracy, clinical benefit, improved capacity, production readiness, or regulatory compliance.

## Evidence retained

The files in this directory provide a concise academic narrative and source-linked evidence. Implementation statements identify the source path that supports them. Test claims are tied to preserved run dates and scope. Evaluation documents describe work to perform; an empty protocol or table is not a result.

| File | Purpose |
| --- | --- |
| [01-project-overview.md](01-project-overview.md) | Project problem, scope, contribution, and boundaries |
| [02-requirements.md](02-requirements.md) | Functional and quality requirements with evidence limits |
| [03-architecture.md](03-architecture.md) | Current application and data boundaries |
| [04-database-design.md](04-database-design.md) | Schema and integrity design |
| [05-security-design.md](05-security-design.md) | Current controls and unresolved access risks |
| [06-workflow-and-algorithms.md](06-workflow-and-algorithms.md) | Scheduling, duration heuristic, booking, and waitlist behavior |
| [07-uml-and-diagrams.md](07-uml-and-diagrams.md) | Historical Mermaid diagrams; refresh before current use |
| [08-testing-and-quality.md](08-testing-and-quality.md) | Test scope and dated execution evidence |
| [09-performance-evaluation.md](09-performance-evaluation.md) | Evaluation protocol; no performance result is claimed |
| [10-technology-stack.md](10-technology-stack.md) | Current package versions and roles |
| [11-installation-and-environment.md](11-installation-and-environment.md) | Reproducible local setup guidance |
| [12-limitations-and-future-work.md](12-limitations-and-future-work.md) | Known limitations and research extensions |
| [13-academic-evidence-index.md](13-academic-evidence-index.md) | Claim-to-source and claim-to-evidence guide |

## How I classify evidence

- **Implemented in source** means the relevant code or SQL exists in this checkout. It does not establish deployment or correct behavior in every runtime condition.
- **Executed** means a named command or check was run, on the stated date and source state, with its scope recorded.
- **Not executed** means no result is available. A test file, checklist, or proposed procedure is not a passing result.
- **Deployment-reported** identifies a result recorded for a named environment. It is not independently reproducible from this local checkout alone.
- **Proposed** marks design or research work that has not been implemented or evaluated.

## AI assistance disclosure

AI tools assisted with code suggestions, test-case drafts, and editing or summarizing portions of this documentation and evidence package. I reviewed and revised material retained here and take responsibility for the claims in my submission. AI-generated text is not treated as source evidence, test execution, deployment verification, or academic research results. Where a claim cannot be reproduced or linked to a source, I do not present it as a finding.

## Limits of this package

No hardware inventory is included because the developer laptop's specifications do not demonstrate application requirements or deployment capacity. Raw tool logs, local browser reports, environment inventories, and copied command transcripts were removed; only material used to explain or substantiate a project claim is retained. Historical source assessments remain identified as historical in their own files. They should not be cited as the current implementation state.

