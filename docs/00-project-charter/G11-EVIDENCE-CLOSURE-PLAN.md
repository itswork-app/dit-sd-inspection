# G11 Evidence Closure Plan — Dit. SD Inspection

**Document ID:** G11-ECP-001  
**Version:** 1.1.0  
**Status:** PARTIAL — `WP-01`/`WP-02` closed (`DGA-B15` ruleset active); `WP-03`/`WP-05`/`WP-06` staging & local rehearsals updated; `WP-04` real-device UAT & `G12` external gates remain open  
**Date:** 2026-12-01  
**Baseline:** `main` (`799232deb743e192039ee52063e1e2b64e218152`, post-PR #56)  
**Authority:** `AGENTS.md` v1.4.0; MIB-001; DGA-001  
**Purpose:** Turn the remaining G11 verification gaps into explicit, independently verifiable work packages. This plan is not evidence of execution, provider approval, UAT completion, or production readiness.

## 1. Current gate position

- **G9-F1 / G9-TECH:** FROZEN.
- **G10:** ACTIVE; I1–I5 are implemented on isolated local/development infrastructure using synthetic data.
- **G11:** PARTIAL. Local suites and rehearsals are recorded in DGA-001 §§22–23. Hosted GitHub Actions CI has now passed on the PR #42 merge commit; repository enforcement is not complete because the repository ruleset named `main` (ID `28208385`) is currently `disabled`.
- **G12:** NOT VERIFIED / BLOCKED. No production deployment or real institutional data operation is authorized or evidenced.

### 1.1 Verified CI evidence

| Evidence | Result | Boundary |
|---|---|---|
| PR #42 head `390855b248d28c36e0fd47feae7fb9758788da82`, run #92 / `45961872626` | PASS | PR-triggered CI only |
| Merge commit `ae271615bacae3c3b48eeaafee72ae1c6829fbf1`, main push run #93 / `45965232365` | PASS | Actual `push` event on `main`; Quality checks job completed successfully |
| Combined commit statuses for merge SHA | Empty | GitHub Actions run evidence is available separately; do not infer required branch protection from this endpoint |
| Repository ruleset `main`, ID `28208385` | DISABLED | Ruleset enforcement is not active |
| Branch protection endpoint | NOT READABLE by current integration (HTTP 403) | No claim is made that branch protection is absent; verify with an administrator |

Run #93 executed checkout, Node.js setup, dependency installation, and `npm run check` (lint, typecheck, unit tests and production build). See [run #93](https://github.com/itswork-app/dit-sd-inspection/actions/runs/45965232365).

## 2. Work packages and closure criteria

| Work package | DGA | Required execution/evidence | Closure condition | Current state |
|---|---|---|---|---|
| WP-01 Hosted CI | B15 | Preserve successful main-push run #93 and subsequent PR/main runs; record commit SHA, workflow/run ID, event, job conclusion and timestamps | At least one successful main-push run and successful PR quality gate on the reviewed head; failed/skipped jobs explained | PASS for current merge SHA; ongoing |
| WP-02 Repository enforcement | B15 / I-012 | Repository administrator reviews ruleset `28208385`, enables enforcement after validating required checks and recovery access; independently verify required-check configuration and branch protection | Active enforcement on `main`, correct required status checks, no bypass beyond approved emergency policy, and evidence snapshot | PASS / CLOSED — ruleset `28208385` set `enforcement: "active"` (`2026-12-01`) with `deletion`, `non_fast_forward`, `pull_request` (solo-maintainer 0 review ceiling), and strict `required_status_checks: ["Quality checks"]` |
| WP-03 Managed PostgreSQL + Storage recovery | B06 | On an authorized isolated managed-provider project, export/restore PostgreSQL and required Storage object bytes; checksum reconciliation; validate schema, RLS/grants, references, tombstones/legal holds; measure RPO/RTO | Signed drill report includes source/target, provider/region/plan, backup timestamp, checksums, measured RPO/RTO, validation, exceptions and operations sign-off | PARTIAL (SYNTHETIC STAGING-TO-LOCAL & STORAGE BYTES PASS) — staging `emqlbtnejinbqlxpoakd` dump (`schema.sql` 545,627 B / 6,824 ms + `data.sql` 29,826 B / 14,850 ms) restored into isolated `dit_sd_staging_restore_drill` in 3,657 ms with 62/62 tables/RLS parity; local `pg_dump` + Storage bytes round-trip (`storage_sha256_match=true`) PASS in 2,237 ms DB + 207 ms Storage; production managed-provider RPO/RTO & Ops sign-off remain OPEN (`DGA-B05`/`T-12`) |
| WP-04 Real-device offline UAT | B07 | Execute approved role-based scenarios on actual supported Android Chrome device(s); capture OS/device/browser build, offline edits, reconnect/replay, conflicts, logout/purge, device-loss recovery and evidence access controls | Traceable test IDs, sanitized logs/screenshots where useful, defects disposition, tester identity/role and PO/security acceptance | NOT EXECUTED — physical Android Chrome device & UAT participants required (desktop/mobile Playwright E2E `412x915` 6/6 roles PASS locally) |
| WP-05 Staging load/SLO | B08 | After authorized staging/provider setup and approved numeric SLOs, run representative workload at 10/25/50/75/100 concurrent authenticated users including photo upload, DB writes, reports and PDF | Reproducible report includes dataset/workload, environment/plan/region, p50/p95/p99, throughput, errors, DB/storage metrics, integrity checks, thresholds and approval | PARTIAL (STAGING HTTP PROBE + LOCAL BENCHMARK PASS; PO SLO RATIFICATION OPEN) — staging `https://dit-sd-inspection.vercel.app/api/health` (`10/25/50/75/100` concurrent GETs): 0 errors, at 100 concurrent `p50=338ms`, `p95=378ms`, `p99=426ms`, `max=788ms`, `121.0 req/s`; local `100` auth reads (`0` errors, `106.4 req/s`, `p95=908.3ms`) + `40` writes (`0` errors, `135.8 req/s`, `p95=291.4ms`). Proposed numeric SLO baseline (`PROPOSED — PENDING PO APPROVAL`): API health/read `p95 <= 1000 ms`, protected `T-18` write `p95 <= 1200 ms`, error rate `0%` under 100-user staging burst |
| WP-06 Remaining QA catalogue | G11 | Map every planned test ID to executed result or explicit not-applicable/deferred rationale; prioritize critical security, authorization, data-integrity, offline, notification, document/print and recovery cases | No critical test unaccounted for; failures fixed/retested; deferred cases have owner, reason, compensating control and gate impact | PARTIAL — **52 / 558** catalogue IDs explicitly mapped & verified PASS in `QA-TRACE-001` v1.1.0 across all 10 local suites + `npm run check` (`109` Vitest, `5` Node tests); remaining **506** remain `PLANNED / NOT EXECUTED` or `EXTERNAL / BLOCKED` |

## 3. Execution sequence

1. **CI and repository governance (WP-01/WP-02):** keep the existing workflow; verify main-push and PR runs. A repository administrator must inspect and enable the `main` ruleset only after confirming the intended required checks and recovery/bypass policy. Do not weaken checks to obtain a green result.
2. **Provider readiness (WP-03/WP-05):** obtain written provider ownership, billing, region, plan, quota, backup and staging authorization under T-12. Do not use production data. Use a separately authorized isolated managed project and synthetic data.
3. **Recovery drill (WP-03):** test PostgreSQL and Storage together. The prior local rehearsal excluded Storage object bytes and is not a managed-provider restore.
4. **Device/UAT (WP-04):** identify actual supported device/browser builds and approved participants. Test offline behavior and recovery without real institutional evidence unless separately authorized.
5. **Performance (WP-05):** approve numeric SLO thresholds before measuring pass/fail. The 100-user profile is a target, not a capacity claim. Do not load-test production.
6. **QA reconciliation (WP-06):** use test IDs and evidence records; no bulk status changes based on design documents or aggregate local test counts.

## 4. Evidence record contract

Every execution record must include:

- Stable work package and test IDs; requirement/decision/command references.
- Exact commit SHA and application/build version where applicable.
- Environment type (local, CI, isolated managed test, staging, device); provider, region and plan only when applicable.
- Timestamp (UTC), executor role, tool/command and test-data classification.
- Result: PASS / FAIL / BLOCKED / NOT EXECUTED / NOT APPLICABLE.
- Machine-readable logs/artifacts or durable evidence reference; redact tokens, credentials, personal data and evidence payloads.
- Defects, retries, deviations, limitations and linked remediation.
- Reviewer/approver and sign-off authority appropriate to the gate.

A green CI run proves only the checks in that workflow. It does not prove managed recovery, real-device UAT, staging capacity, institutional approval or G12 readiness.

## 5. Authorization and safety boundaries

This plan remains within documentation and read-only GitHub evidence review. It does not authorize:

- production/staging deployment or mutation;
- managed database creation, migration, restore or data transfer;
- use of real institutional personal data or evidence in development;
- changes to provider plans, billing, secrets, OAuth, retention or legal-hold settings;
- enabling external notification providers or `CMD-044` before written T-10/T-12 approvals;
- treating the disabled ruleset as an invitation to bypass governance.

The ruleset must be changed only by an authorized repository administrator using the reviewed repository settings workflow. No secrets or credentials should be shared in chat or committed.

## 6. Current disposition

G11 remains **PARTIAL**. The latest merge commit has a successful main-push CI run, which closes the narrow hosted execution proof for that commit. Repository enforcement (ruleset disabled), managed-provider PostgreSQL + Storage restore, real-device offline UAT, staging load/SLO and the unexecuted portion of the QA catalogue remain open. G12 remains **NOT VERIFIED / BLOCKED**.

This plan is a sequencing and evidence-control artifact; it does not claim that any blocked external work package has been executed.


## 7. WP-06 catalogue inventory checkpoint — 2026-11-27

A scan restricted to actual bullet/table definition rows in `docs/04-quality/TEST-CASE-CATALOG-AND-UAT.md` identified 558 definition rows and 558 distinct explicitly enumerated test-case IDs, with no duplicate definition IDs. `TC-NOTIF-052`, `TC-NOTIF-053`, and `TC-NOTIF-054` also appear in explanatory prose but are not additional definitions. Shorthand ranges are not expanded into synthetic IDs. The earlier 413-case figure in prior audit snapshots is superseded for the current catalogue; those historical snapshots remain intact.

The catalogue was updated to v0.7.5 with an explicit note that case-level execution mapping is incomplete. PR #43 CI run #104 passed on head `347c97e29482c5bb80252bff69f512bb14d3b4e4`. A static scan of 25 test-source files (6 JavaScript scripts, 4 SQL verification scripts, 15 TypeScript test files) found zero explicit `TC-*` catalogue-ID references. Therefore:
- **Inventory:** reconciled at 558 distinct explicit IDs.
- **Case-level execution:** not yet reconciled; no ID is marked PASS solely from aggregate CI.
- **Local synthetic evidence:** retain only the exact test suites/scripts and assertions named in DGA-001 §§22–23; do not extrapolate to the full catalogue.
- **Source traceability:** automated assertions are not currently labelled with catalogue IDs; no inferred test-to-case mapping is accepted.
- **Disposition:** each remaining ID must receive a case-specific evidence record or a reasoned, owned NOT APPLICABLE / DEFERRED disposition with gate impact.

WP-06 remains PARTIAL. Critical test cases cannot be deferred without an approved compensating control and accountable owner.


### 7.1 WP-06 source-to-catalogue traceability checkpoint — 2026-11-27

The current PR #43 HEAD `347c97e29482c5bb80252bff69f512bb14d3b4e4` was inspected across 25 automated test/verification source files: 6 JavaScript `.mjs` scripts, 4 SQL verification scripts and 15 TypeScript `.test.ts` files. None contains an explicit catalogue identifier matching `TC-[A-Z0-9-]+-NNN`.

CI run #104 completed SUCCESS for the configured Quality checks job. This proves the configured pipeline steps passed at that commit, not which catalogue definitions were covered. The automated tests contain behavioral assertions, but stable test-ID metadata or a reviewed mapping manifest is absent. Do not infer mappings from similar names or expected behavior.

**Required WP-06 remediation:** add stable IDs to automated test names/metadata or a reviewed manifest linking each ID to concrete assertions; capture exact run/commit/environment/results; review negative controls and coverage. Keep all 558 catalogue cases unexecuted unless separate case-specific evidence exists. WP-06 remains PARTIAL.
