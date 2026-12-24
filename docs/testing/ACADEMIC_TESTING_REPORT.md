# Testing and Defect-Remediation Report

## Abstract

This report evaluates the testing evidence for the Dynamic Healthcare Scheduling System, a web application supporting patient booking and clinic scheduling. It summarizes the verification approach, principal test cases, documented results, and scheduling and access-control defects addressed by merged pull request [#2](https://github.com/sandipmainali/dynamic-healthcare-scheduling/pull/2). The evidence indicates successful automated unit, database-backed scheduling, and build checks. It does not establish that manual integration, browser-based user-interface testing, user acceptance testing, or performance benchmarking was completed. These limits are stated explicitly so that test artifacts and proposed methods are not misrepresented as executed results.

## 1. System and evaluation scope

The application uses a Next.js web interface, server-side scheduling services, PostgreSQL persistence, and Supabase identity and storage. Appointment creation depends on doctor availability, visit type, appointment duration, temporary holds, and protection against concurrent allocation. Patient and staff access also require server-side authorization.

This evaluation uses repository test documentation and the CI results reported for merged PR #2, commit `8c8b6c4`. It distinguishes four evidence levels: authored test code, tests reported as passing, checks not reported as executed, and future evaluation recommendations. A green build or test suite is not treated as proof of production deployment, clinical safety, or regulatory compliance.

## 2. Testing strategy and evidence

| Test level | Engineering approach | Evidence and status |
|---|---|---|
| **Unit testing** | Isolate scheduling rules, input validation, authentication helpers, payment logic, and service behavior using Vitest. | **Passed:** PR #2 reports 128 unit tests passing in CI. Tests are fast regression checks; mocked provider and database behavior does not prove live integrations. |
| **API testing** | Exercise request validation, authorization, HTTP status/error mapping, rate limiting, and persistence. Use the repository API smoke script only against an explicitly isolated application and fixture set. | Scheduling and rate-limit integration checks are reported in CI. A separate `npm run test:api` execution is not documented; therefore a complete HTTP/API smoke pass is **not claimed**. |
| **Automated integration testing** | Run scheduling services against PostgreSQL to verify persisted invariants, overlap protection, and conflict handling; run migrations and integrity checks against disposable CI data. | **Passed:** PR #2 reports 11 scheduling/rate-limit integration test cases in each of UTC and America/New_York. The booking suite covers database conflict behavior. These CI checks are not equivalent to testing a deployed database. |
| **Manual integration testing** | Follow end-to-end patient and staff workflows across identity, scheduling, payment, and appointment lifecycle boundaries, including recovery from provider failures. | **Not evidenced as completed.** No manual test log, test environment, or execution record is cited. |
| **User-interface testing** | Verify browser rendering, form validation, keyboard and focus behavior, responsive layouts, and accessible error feedback on supported devices. | **Not evidenced as completed.** No browser automation or device/browser compatibility matrix is reported. |
| **User acceptance testing (UAT)** | Have representative patients and clinic staff execute agreed scenarios against acceptance criteria and record feedback and sign-off. | **Not evidenced as completed.** No user study, acceptance record, or clinical workflow sign-off is claimed. |

The CI verification also reports passing lint, type generation/type checking, Prisma schema validation, migration and integrity setup, database seeding in the test environment, and production image build. The PR’s check records show successful completed checks. See [test coverage and verification limits](TEST_COVERAGE.md) and [test strategy](TEST_STRATEGY.md).

## 3. Principal test cases

| Case | Setup and action | Expected result | Evidence interpretation |
|---|---|---|---|
| **User authentication and authorization** | Exercise internal versus external redirects, staff MFA routing, and protected-resource access under applicable identity and role conditions. | Unsafe redirect targets are rejected; protected staff access enforces the required MFA policy; unauthorized access does not disclose protected resources. | Unit coverage includes redirect and MFA-related behavior. Full identity-provider journeys and role-by-resource authorization testing remain unverified. |
| **Appointment booking** | Request a slot within and outside doctor working hours; compare offered availability with booking validation; attempt a duplicate same-day booking; retry an idempotency key. | Only valid, available slots are accepted; invalid requests receive a controlled error; permitted retries return the original result only to the owning patient. | The PostgreSQL booking integration suite exercises schedule validation, duplicate booking, hold expiry, and idempotency ownership. The PR also reports server-owned duration and priority validation. |
| **Concurrent booking** | Submit overlapping reservations concurrently, then attempt an overlapping write outside the booking service. | At most one overlapping active reservation is committed; the conflicting request is returned as HTTP 409 rather than creating inconsistent allocations. | **Passed in CI:** database-backed overlap protection and conflict mapping are included in the scheduling integration evidence. This verifies tested PostgreSQL behavior, not arbitrary production load or every race involving payments and expiry. |

Tests should run against disposable databases and synthetic fixtures. Integration setup can write or delete appointment rows; the repository testing guidance warns against using shared or production data.

## 4. Results

### 4.1 Passed functional and build checks

The merged PR’s CI report records **128 passing unit tests**, **11 scheduling/rate-limit integration tests in each of two configured time zones**, and successful lint, type checking, Prisma validation, migration/integrity setup, seed, and production image build. The database-backed booking suite checks overlapping reservations and conflict responses. These are positive functional regression results for the tested code and isolated CI environment.

The 14 December local status report records 116 unit tests on the pre-merge working baseline. The later PR CI result of 128 is the result cited above; the earlier count is historical and should not be combined with it.

### 4.2 Performance metrics

**No performance benchmark or capacity measurement is recorded.** Latency percentiles, throughput, maximum concurrency, error rates under load, resource consumption, and database query timing are therefore **not available**, rather than passed or zero. The [performance evaluation plan](../../research-evidence/final/09-performance-evaluation.md) correctly identifies benchmarking as future work. Any performance claim requires a controlled workload, reproducible environment, pre-agreed thresholds, and integrity checks during load.

### 4.3 Cross-platform and time-zone evidence

The CI scheduling suite passed in **UTC and America/New_York**, providing evidence that the tested scheduling behavior is not tied to only one configured time zone. Project verification also reports a successful production image build. This is limited compatibility evidence: it does not establish support across browsers, mobile devices, operating systems, locales, or daylight-saving transitions beyond the tested cases. The report therefore does not claim full cross-platform compatibility.

## 5. Defects addressed in merged PR #2

PR #2, titled “Fix production appointment scheduling and access controls,” merged on 15 December 2026. Its summary reports the following engineering remediations:

| Defect or risk | Remediation recorded in the PR | Verification boundary |
|---|---|---|
| Client-influenced appointment duration or priority and incomplete schedule enforcement | Made booking duration and priority server-owned; enforced working-hour and age-aware availability rules. | Scheduling tests passed in CI; full clinical-policy validation is not established. |
| Concurrent requests could allocate overlapping appointments | Added database-level overlap protection and mapped a conflict to HTTP 409. | The PostgreSQL integration suite verifies conflict behavior, including concurrent reservations. |
| Stale appointment holds could continue to affect scheduling | Expired stale holds across availability, booking, and settlement paths; scheduled hold-expiry and related jobs. | The CI booking suite includes hold-expiry coverage. Live scheduler configuration and a fresh production job run remain unverified. |
| Staff MFA enforcement was inconsistent across protected access paths | Applied staff MFA checks consistently. | Automated checks are reported; complete identity-provider and authorization-matrix testing remains outstanding. |
| Browser-facing database access lacked sufficient default-deny restrictions | Applied deny-by-default row-level security and restricted browser-role database access. | CI verifies migration/integrity setup; hosted Supabase policy execution and authenticated-role direct-data checks remain outstanding. |
| Public scheduling endpoints were exposed to excessive request rates | Added database-backed rate limits to public scheduling, recommendations, booking, and checkout routes. | Rate-limit integration cases passed in CI; production thresholds and operational monitoring require environment-level verification. |
| Public doctor responses exposed unnecessary email or license data; response policy needed stronger browser controls | Removed those fields from public doctor responses and added nonce-based Content Security Policy. | The PR reports implementation and CI checks; no independent penetration or browser-security audit is claimed. |

These are remediations described by the merged PR, not evidence that every historical or currently open issue has been resolved. Payment-provider behavior, payment/expiry races, production scheduler secrets, hosted RLS behavior, and production deployment still require environment-level verification, as noted in the PR.

## 6. Engineering assessment and next verification

The strongest evidence is the database-backed scheduling integration coverage: it checks that a race at the application boundary is also constrained by PostgreSQL and translated into a predictable conflict response. The combination of unit, integration, schema, and image-build checks is appropriate for regression control in a scheduling system.

The principal evidence gaps are end-to-end identity and payment behavior, complete API contract testing, browser accessibility and device coverage, manual workflow integration, representative-user acceptance, and measured performance. Before release claims are broadened, the team should run these checks in explicitly isolated staging environments; record scenario, commit, configuration, expected and actual outcomes; and test failure recovery as well as successful flows. UAT should use approved synthetic or consented data and documented acceptance criteria. Performance evaluation should report reproducible p50/p95/p99 latency, throughput, resource use, and integrity outcomes rather than infer capacity from test counts.

## References

1. [PR #2: Fix production appointment scheduling and access controls](https://github.com/sandipmainali/dynamic-healthcare-scheduling/pull/2), merged 15 December 2026.
2. [Test coverage and verification limits](TEST_COVERAGE.md).
3. [Test strategy](TEST_STRATEGY.md).
4. [Performance evaluation](../../research-evidence/final/09-performance-evaluation.md).
5. [Booking integration tests](../../tests/integration/booking-service.test.ts).
6. [Booking conflict tests](../../tests/unit/booking-conflicts.test.ts).
