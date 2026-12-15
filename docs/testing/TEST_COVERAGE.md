# Testing and verification report

## Later recorded unit-test result

The 1 November 2026 audit report recorded **80 unit tests across 15 files** passing. Its raw execution transcript was removed during research-evidence cleanup. This is a historical result, not evidence for the current branch. On 14 December 2026, the current branch passed **116 unit tests across 26 files**, lint, Next.js route type generation/typecheck, and Prisma validation. PR #2 CI additionally passed clean PostgreSQL migrations/integrity, the seven-case booking integration suite, all unit tests, and the production image build. Payment/expiry races and Supabase RLS execution remain unverified.

Audit execution date: **2026-10-17** (client timezone Asia/Katmandu). Source branch v1, commit 6e518ac. Node **22.17.1**, npm **10.9.2**, local Windows/PowerShell, existing installed dependencies. No packages installed, migrations/seeds/jobs/provider requests/deployments run. Private environment values were not read.

## Executed checks

| ID | Command | Exit/result | Scope and limits |
| --- | --- | --- | --- |
| V-01 | `npm run lint` | 0, PASS, no ESLint diagnostic output | Existing ESLint configuration; not runtime/security proof |
| V-02 | `npm run typecheck` | 0, PASS | tsc --noEmit, strict config; uses already generated client/Next types |
| V-03 | `npx --no-install vitest run tests/unit` | 0, PASS: **10 files, 58 tests**, reported duration 19.65s | Pure/helper and mocked service tests, no live provider/database |
| V-04 | `npx --no-install prisma validate` | 0, PASS: schema valid | Syntax/config consistency, not migration replay/live constraints |
| V-05 | Documentation consistency script | See final consistency record below | Relative file/anchor links, required outputs, route/model/task inventory, Markdown-only changes |
| V-06 | Git discovery/status/diff | Read-only commands completed | Initial clean tree, source HEAD/branches/history; final path checks below |

PowerShell npm/npx wrappers emitted **Test-Path: Access is denied** while probing a user-level npm-prefix CLI path, then invoked the installed CLIs and completed successfully. These were wrapper diagnostics, not ESLint/TypeScript/Vitest/Prisma failures. Vitest emitted a Vite warning about future native-config-loader behavior for ESM syntax in CommonJS vitest.config.ts. No application verification failed in the four executed checks.

## Existing test inventory

| File | Cases | What assertions cover | What they do not prove |
| --- | ---: | --- | --- |
| [auth-redirect](../../tests/unit/auth-redirect.test.ts) | 2 | Internal paths and external/protocol-relative rejection | Live callback/session lifecycle |
| [availability-validation](../../tests/unit/availability-validation.test.ts) | 3 | Rule schema valid/time/date ranges | Persisted schedules or booking enforcement |
| [availability-week-validation](../../tests/unit/availability-week-validation.test.ts) | 10 | Day/toggle/copy/block schemas | Effective periods, concurrency, DB writes |
| [cron-auth](../../tests/unit/cron-auth.test.ts) | 3 | Production missing-secret failure, configured headers | Job execution, invalid-secret matrix, scheduler uptime |
| [duration-estimator](../../tests/unit/duration-estimator.test.ts) | 2 | Older/new vs young follow-up, emergency vs routine | Model accuracy, boundary policy, calendar/create agreement |
| [patient-profile-validation](../../tests/unit/patient-profile-validation.test.ts) | 7 | Optional booking/profile fields, length/phone checks | Profile persistence/completion or privacy |
| [payment-service](../../tests/unit/payment-service.test.ts) | 6 | Mocked unpaid/paid/mismatch webhook, return sync, server-priced Elements call | Real signature verification/provider, DB settlement/expiry/replay/refunds |
| [trusted-device-and-branding](../../tests/unit/trusted-device-and-branding.test.ts) | 10 | TOTP age/helpers, token hash/expiry, image signatures, redirect backslash | Real cookies/device revocation or branding storage |
| [wall-time](../../tests/unit/wall-time.test.ts) | 4 | UTC/Kathmandu local-day boundaries | All host timezones/DST or whole slot generator |
| [weekly-template-service](../../tests/unit/weekly-template-service.test.ts) | 11 | Segment subtraction/reconstruction/template preview | Database replacement/copy/toggle atomicity |
| [booking integration](../../tests/integration/booking-service.test.ts) | 7 | Concurrent reservation, application conflict mapping, direct database exclusion, and repeatable request-scoped cleanup | **PASS in PR #2 CI** against an ephemeral PostgreSQL service; settlement/expiry races are outside this suite |

No line/branch/statement coverage percentages were measured or invented. Unit assertions are partial evidence; no business workflow is declared production-ready from them.

## NOT EXECUTED

| Check | Reason / affected area |
| --- | --- |
| `npm test` / `npx vitest run tests/integration` | Includes DB-writing/deleting integration setup; no confirmed disposable target. Import loads configured Prisma; do not rely on describe.runIf as a safe target guard |
| `npm run test:api` | No isolated running application/fixtures selected; script can target API_BASE_URL/NEXT_PUBLIC_APP_URL and requires demo data; would contact configured server |
| `npm run build` / Docker build/run | Build loads Next environment files and includes server modules plus next/font/google network resolution; no isolated build/runtime config was prepared in this documentation-only audit |
| `npm ci` / db:generate | Existing dependencies/client sufficient; installs not authorized; no need to regenerate behavior artifacts |
| Migration deploy/dev/integrity/Supabase apply/seed | Schema/data/identity-changing; expressly outside audit verification |
| Prisma migrate status / DB diff/introspection | Would contact configured DB; no selected isolated environment |
| Dependency registry audit / SCA | Network-dependent advisory lookup not run; dependency vulnerability status remains unknown |
| Browser/E2E/accessibility/load/penetration tests | No existing harness and no safe runtime/test identities selected |
| Stripe/eSewa/SMTP/SMS/storage/real identity flows | No authorized isolated external runtime target/test configuration verified |
| CI/image publish/deployment/backup restore | Remote run history/environment and operational sign-off unavailable |

## CI evidence

[CI/CD](../../.github/workflows/ci-cd.yml) runs lint/type generation/typecheck/schema validation, clean Prisma migration and integrity SQL, then seeds only its disposable PostgreSQL service and runs the booking integration and unit suites. PR #2 CI passed these checks and the image build on 14 December 2026. It does not run Supabase policy tests, browser tests, dependency scans, or restore rehearsals. The PR check does not prove a production rollout.

## Final consistency record

The local Python documentation checker was executed after generation and corrections. Final result: **PASS**.

| Check | Result |
| --- | --- |
| Required nonempty outputs | 33/33: updated root README plus 32 new docs |
| Relative file/directory links | 849 checked; zero unresolved targets |
| Markdown heading/explicit-anchor fragments | 129 checked; zero unresolved fragments |
| Tracker index/detail agreement | 49 index entries and 49 unique detailed tasks |
| Task references/dependencies | Zero unknown task IDs; zero dependency cycles |
| Schema catalog | All 27 models have sections; 20 enum catalog entries |
| API catalog | 93/93 explicit v1 method exports represented; callback separately documented |
| Scope | Only README.md modified among tracked files; 32 new Markdown files under docs; no changes outside agreed documentation paths |
| Whitespace | git diff --check exit0 for tracked changes; Git emitted only an LF-normalization advisory |

Initial documentation QA found two bad inventory links and two circular task dependencies; these were corrected and the checker rerun successfully. Mermaid diagrams were source-reviewed, not rendered by a diagram engine. These are documentation checks, not product behavior tests.
