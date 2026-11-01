# Technical audit evidence — 1 November 2026

Read [REPORT.md](REPORT.md) for the complete university-report-ready assessment, actual hardware table, proposed deployment table, security/reliability findings, measurement register, test cases, limitations, source references and prioritized roadmap.

Audited source: `639fe3a8333569bca56e53c2499cd475785f61e8`, branch `v1`.

Key results: TypeScript, full ESLint, Prisma validation, isolated webpack build and all 80 existing unit tests passed. Additional acceptance probes exposed booking/notification defects; the report distinguishes those synthetic tests from real database integration. Four Lighthouse reports and separate all/production dependency audits are preserved as JSON.

Application source, dependency lockfile, database records and persistent environment configuration were not modified. Isolated audit servers were stopped. Existing research evidence was preserved. This directory is intentionally separate from older reports.

Audit helper code is retained as `.cjs.txt` and `.mjs.txt` to avoid changing application lint/build scope. To reproduce, review the helpers and restore their original suffixes at the same relative path. `run-checks` runs only unit tests, not the destructive integration suite. Runtime helpers use temporary source snapshots, dummy loopback services and explicit child-process configuration; never replace those with production credentials for load tests.

The temporary snapshots were left on disk, rather than recursively deleted; their location is recorded in `runtime-location.json`. They exclude environment files and contain generated build artifacts. No audit server remains intentionally running. Lighthouse uses temporary browser profiles and npm-cache tooling without editing project dependencies.

See [verification.json](verification.json) for the final local-link, unchanged-source and evidence consistency checks.
