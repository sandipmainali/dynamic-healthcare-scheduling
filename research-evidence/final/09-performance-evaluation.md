# Performance evaluation

## Actual measurements

**No performance measurements are available or were collected.** Latency, throughput, concurrency capacity, availability, query timing, memory, prediction accuracy and scheduling benefit are UNKNOWN. Do not turn a test-case count, fixed confidence literal, polling interval, Git subject or framework cache default into a measurement.

A source-backed observation is that recommendations loop doctors and query slots, calendar summaries query several days, and waitlist promotion may recompute availability per candidate ([src/server/services/recommendation-service.ts:8–37](../../src/server/services/recommendation-service.ts#L8-L37), [src/server/services/availability-service.ts:129–140](../../src/server/services/availability-service.ts#L129-L140), [src/server/services/waitlist-service.ts:195–252](../../src/server/services/waitlist-service.ts#L195-L252)). These suggest workload dimensions, not measured bottlenecks or asymptotic results from a controlled experiment.

## Proposed reproducible benchmark setup — NOT EXECUTED

1. Complete safe destination/fixture harness first. The current integration gate is unsafe for an arbitrary configured DB. Use dedicated disposable DB/Auth/Storage and sandbox provider targets, synthetic data and no production credentials.
2. Record source commit/diff and lockfile hash, Node/DB/SDK versions, OS, CPU/RAM/container limits, connection pool/settings, schema/index/constraint hashes, server/clinic zones, dataset generator seed, warm/cold conditions and exact script/config.
3. Approve SLO/error/integrity targets and workload before measuring. There is no supplied production workload or accepted numeric capacity target.
4. Build a synthetic dataset with specified doctor/department/session count, appointment history size, active/held/cancelled/payment mix and note/file metadata size. Do not seed real patients or run the current destructive seed against existing data.
5. Workloads: public catalogue/availability; authenticated own appointment list; contested same-doctor booking; distributed-doctor booking; cancel/expiry/waitlist; cash/provider-sandbox initiation/reconciliation; job processing. Separate external provider latency from DB/application time.
6. Use independent clients, a recorded arrival model and bounded concurrency; warm-up separate from timed phase; repeat identical trials. Include both uncontested success and conflict/error distributions. Keep timeouts/retries in the result, not silently discarded.
7. Record p50/p95/p99/maximum, throughput, status/error/conflict rates, CPU/RAM, query count, pool/lock waits, DB CPU/I/O and relevant EXPLAIN on synthetic data. Specify client/server timing definitions and sample size.
8. Assert invariants during load: no protected overlap, no cross-patient response, correct net payment/refund facts and bounded work. A fast corrupt run is a failed evaluation.
9. Compare an intervention only against a recorded comparable baseline with same dataset/hardware/workload; include repetitions and uncertainty. No speedup claim without those inputs.

Benchmark scripts/harness, fixed workloads, monitoring and database EXPLAIN evidence are **PLANNED**. RM04/05/09/11/13 and [AT14/15/24/31/35](../04-test-acceptance-criteria.md) specify prerequisites. No load generator/library needs to be selected solely for the paper; use an approved existing tool and preserve its configuration.

## Empty run manifest

Blank cells intentionally mean unexecuted/missing evidence, not zero.

| Field | Value |
|---|---|
| Run ID / date / operator | |
| Commit / diff / lockfile digest | |
| Node / PostgreSQL / OS / image | |
| Hardware / container limits / DB pool | |
| Dataset seed / counts / state mix | |
| Auth/Storage/provider sandbox identifiers (redacted) | |
| Schema / indexes / constraints / grants version | |
| Workload / arrival model / concurrency | |
| Warm-up / timed duration / repetitions | |
| Timing definitions / timeout / retry policy | |
| SLO and correctness criteria approved before run | |
| Script/config and raw evidence paths | |

## Empty measurement table

| Run / scenario | Requests / observations | p50 ms | p95 ms | p99 ms | Throughput req/s | Error/conflict % | Integrity/privacy failures | Evidence |
|---|---|---|---|---|---|---|---|---|
| | | | | | | | | |

## Empty resource/query table

| Run / query or workload | CPU | Peak RAM | Pool/lock wait | Query count | Plan/index evidence | Notes / repetitions |
|---|---|---|---|---|---|---|
| | | | | | | |

## Empty comparison and conclusion

| Baseline / intervention commits | Controlled differences | Matched workload/hardware | Repetitions / uncertainty | Observed change | Limitations |
|---|---|---|---|---|---|
| | | | | | |

Conclusion template: “Under [recorded setup], [measured observations] were obtained for [workload], with [failures/uncertainty]. This supports [limited claim] and does not establish [unmeasured production/clinical outcome].”

No user-study or clinical outcome is derivable from a benchmark. Consultation time, fairness and patient satisfaction need distinct definitions, approved protocols/consent where applicable and real collected evidence. Prediction's literal confidence value is not accuracy ([src/server/services/booking-service.ts:209–217](../../src/server/services/booking-service.ts#L209-L217)).

