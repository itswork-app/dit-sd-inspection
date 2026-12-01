# QA Automated Traceability Manifest

**Document ID:** QA-TRACE-001  
**Version:** 1.2.0  
**Date:** 2026-12-01  
**Baseline:** `main` (`e8ddec4` + Migration #17 `PO-2026-12-01-SES-REOPEN-001`)  
**Authority:** [G11-ECP-001](../00-project-charter/G11-EVIDENCE-CLOSURE-PLAN.md) (`WP-06` §7.1); [DGA-001](../00-project-charter/DOCUMENTATION-GAP-AUDIT-GATE-READINESS.md); [TEST-CASE-CATALOG-AND-UAT.md](TEST-CASE-CATALOG-AND-UAT.md); [DECISION-REGISTER.md](../00-project-charter/DECISION-REGISTER.md) (`PO-2026-12-01-QA-RISK-001`)  
**Status:** PARTIAL (RISK-BASED PHASE-1 DISPOSITION APPROVED) — maps **53** explicitly verified catalogue IDs (**43** directly source-tagged `[TC-*]` assertions plus **10** explicit PostgreSQL/schema/E2E assertions) while separating the remaining **505** IDs into active Phase-1 backlog (`PLANNED / NOT EXECUTED`) vs PO-approved `DEFERRED / NOT APPLICABLE` Phase-2/external items (`PO-2026-12-01-QA-RISK-001`).

## 1. Security & Integrity Static Scans (2026-12-01)

Executed on workspace branch `feat/po-decisions-ses001-and-g12-packet` (base `e8ddec4`):

| Check | Scope | Command / Method | Observed Result |
|---|---|---|---|
| Dependency vulnerability audit | Locked `package-lock.json` tree (`cross-spawn` `7.0.6 -> 7.1.2` patched via `npm audit fix`) | `npm audit --json` | `0` vulnerabilities (`info:0, low:0, moderate:0, high:0, critical:0, total:0`) |
| Tracked secrets / credentials scan | `git ls-files` | Pattern check `.env`, `.pem`, `.key`, `credentials`, `secret` | `0` secret files (`.env.example` template only) |
| Server runtime `service_role` exclusion | `src/` application runtime | `grep -rnE "service_role\|SERVICE_ROLE_KEY\|sb_secret_" src/` | `ZERO_SERVICE_ROLE_IN_SRC` (`0` matches) |

## 2. Mapped Automated Assertions → Catalogue IDs (`WP-06` Subset — 53/558)

Every mapping below links a catalogue ID in `TEST-CASE-CATALOG-AND-UAT.md` to concrete executable assertions in repository test/verification files. Only cases actually verified by those assertions are listed; no bulk status promotion is claimed.

| Catalogue ID | Test / Script Source | Assertion & Observed Behavior | Environment Class | Status |
|---|---|---|---|---|
| `TC-AUTH-001` | `scripts/verify-i1-i2-db.sql`; staging `emqlbtnejinbqlxpoakd` | Google sign-in maps via `CMD-001` to single `app_users` + `account_requests` row | Local SQL + Staging OAuth | PASS (synthetic) |
| `TC-AUTH-002` | `scripts/verify-g11-http-e2e.mjs` (`[TC-AUTH-002]`) | `PENDING` applicant denied `403` on `/api/v1/admin/accounts`; unauthenticated routes `307 /login` / `401` | Local HTTP/JWT E2E | PASS (synthetic) |
| `TC-AUTH-003` | `scripts/verify-g11-http-e2e.mjs` (`[TC-AUTH-003]`); `scripts/verify-i1-i2-db.sql` | `CMD-002` Super Admin approval + explicit `CMD-004`/`CMD-006` role/scope grant enables access | Local HTTP/JWT + SQL | PASS (synthetic) |
| `TC-AUTH-005` | `scripts/verify-i1-i2-db.sql` (`[TC-AUTH-005]`) | Self-approve denied; `CMD-004` self-grant returns `SOD_VIOLATION`; non-`super_admin` escalation & delegation ceiling return `PERMISSION_DENIED` | Local PostgreSQL | PASS (synthetic) |
| `TC-AUTH-006` | `scripts/verify-ui-playwright.mjs` (`[TC-AUTH-006]`) | Multi-role user (`reviewer + print_officer`) sees only explicitly assigned tabs and scopes | Local Chromium UI E2E | PASS (synthetic) |
| `TC-AUTH-008` | `scripts/verify-i3-i4-inspection-sync-db.sql` (`[TC-AUTH-008]`) | Inspector also holding Reviewer role denied `SOD_VIOLATION` on `CMD-031` self-approve | Local PostgreSQL | PASS (synthetic) |
| `TC-AUTH-009` | `scripts/verify-g11-http-e2e.mjs` (`[TC-AUTH-009]`); staging `supabase db query --linked --read-only` | Direct PostgREST anon table access denied `401`; `62/62` `ENABLE + FORCE RLS` | Local + Staging RLS audit | PASS (synthetic) |
| `TC-CAP-002` | `scripts/verify-i2-i3-core-domain-db.sql`; `scripts/verify-g11-concurrency.mjs` | `CMD-016` updates `inspector_cap` below 50 (`1`, `2`, `4`) | Local PostgreSQL | PASS (synthetic) |
| `TC-CAP-004` | `scripts/verify-i2-i3-core-domain-db.sql` | `CMD-016` reduction below qualifying Inspector count rejected (`BELOW_COUNT`) | Local PostgreSQL | PASS (synthetic) |
| `TC-CAP-005` | `scripts/verify-g11-concurrency.mjs` (`[TC-CAP-005]`) | 4 parallel Inspector additions against `cap=2` yield `2 UPDATED`, `2 CAPACITY_EXCEEDED`, count=`2`, 0 deadlocks | Local parallel PostgreSQL | PASS (synthetic) |
| `TC-CFG-001-002` | `scripts/verify-i2-i3-core-domain-db.sql` (`[TC-CFG-001-002]`) | `CMD-019` persists validated declarative checklist, specs, and evidence slots | Local PostgreSQL | PASS (synthetic) |
| `TC-CFG-001-003` | `scripts/verify-i2-i3-core-domain-db.sql` (`[TC-CFG-001-003]`) | `CMD-020` publishes valid draft directly with `instrument.publish` and server actor derivation | Local PostgreSQL | PASS (synthetic) |
| `TC-CFG-001-006` | `scripts/verify-i2-i3-core-domain-db.sql` (`[TC-CFG-001-006]`) | Editing published version denied `PUBLISHED_IMMUTABLE` | Local PostgreSQL | PASS (synthetic) |
| `TC-CFG-001-007` | `scripts/verify-i2-i3-core-domain-db.sql` (`[TC-CFG-001-007]`) | `CMD-021` deactivation blocks new assignments while pinned active session retains version | Local PostgreSQL | PASS (synthetic) |
| `TC-INSP-002` | `scripts/verify-i3-i4-inspection-sync-db.sql` (`[TC-INSP-002]`) | `CMD-026` claiming unit creates active claim + inspection draft | Local PostgreSQL | PASS (synthetic) |
| `TC-INSP-003` | `scripts/verify-i3-i4-inspection-sync-db.sql` (`[TC-INSP-003]`); `scripts/verify-g11-concurrency.mjs` | Simultaneous/4-way unit claim produces 1 `CLAIMED` and `ACTIVE_CLAIM_EXISTS` for others | Local parallel PostgreSQL | PASS (synthetic) |
| `TC-INSP-006` | `scripts/verify-i3-i4-inspection-sync-db.sql` (`[TC-INSP-006]`) | `CMD-029` blocks incomplete inspection (`INCOMPLETE` / `EVIDENCE_NOT_READY`) | Local PostgreSQL | PASS (synthetic) |
| `TC-INSP-008` | `scripts/verify-i3-i4-inspection-sync-db.sql` (`[TC-INSP-008]`) | `CMD-029` valid submit creates immutable `SUBMITTED` revision `rev 1` | Local PostgreSQL | PASS (synthetic) |
| `TC-INSP-010` | `scripts/verify-i3-i4-inspection-sync-db.sql` (`[TC-INSP-010]`) | `CMD-035` stale draft `expected_row_version` returns `CONFLICTED` without overwriting newer data | Local PostgreSQL | PASS (synthetic) |
| `TC-INSP-011` | `scripts/verify-i3-i4-inspection-sync-db.sql` (`[TC-INSP-011]`) | `CMD-030` Reviewer return transitions to `RETURNED` and preserves prior revision | Local PostgreSQL | PASS (synthetic) |
| `TC-INSP-012` | `scripts/verify-i3-i4-inspection-sync-db.sql` (`[TC-INSP-012]`) | `CMD-029` Inspector correction creates immutable `revision_no = 2` | Local PostgreSQL | PASS (synthetic) |
| `TC-INSP-013` | `scripts/verify-i3-i4-inspection-sync-db.sql` (`[TC-INSP-013]`) | `CMD-032` reopens `APPROVED` inspection with explicit permission, reason, and re-claim requirement | Local PostgreSQL | PASS (synthetic) |
| `TC-IFP-SP-001` | `src/lib/inspections/instrument-presets.test.ts` (`[TC-IFP-SP-001]`) | Official IFP preset structure matches 14 `IFP-SP-*` specification fields (`DGA-B01` external source authority remains open) | Vitest (CI + Local) | PASS (synthetic preset) |
| `TC-IFP-PH-001` | `src/lib/inspections/instrument-presets.test.ts` (`[TC-IFP-PH-001]`) | Official IFP preset structure matches 10 required `IFP-PH-001..010` slots + `EVD_DEFECT` (`DGA-B01` external source authority remains open) | Vitest (CI + Local) | PASS (synthetic preset) |
| `TC-BRK-PH-001` | `src/lib/inspections/instrument-presets.test.ts` (`[TC-BRK-PH-001]`) | Official Standing Bracket preset structure matches 5 `BRK-PH-001..005` slots (`DGA-B02` annex authority remains open) | Vitest (CI + Local) | PASS (synthetic preset) |
| `TC-EVD-002` | `src/lib/storage/verify-binary.test.ts` (`[TC-EVD-002]`); `scripts/verify-g11-storage-pdf-e2e.mjs` | Magic-byte verifier accepts valid JPEG/PNG/WebP/MP4/WebM/PDF; forged HTML rejected `400 EVIDENCE_INVALID` | Vitest + Storage E2E | PASS (synthetic) |
| `TC-EVD-004` | `scripts/verify-g11-storage-pdf-e2e.mjs` (`[TC-EVD-004]`) | Valid PNG confirmed only after server SHA-256 + magic-byte check (`FINALIZED`); outsider denied `403`; 60s signed download audited | Local Storage E2E | PASS (synthetic) |
| `TC-EVD-005` | `supabase/migrations/20261127090000_i4_private_storage_bucket_and_rls.sql` | Zero `UPDATE`/`DELETE` policies on `storage.objects` in `inspection-private` for client roles | Local + Staging catalog | PASS (schema/RLS) |
| `TC-OFF-002` | `scripts/verify-i3-i4-inspection-sync-db.sql`; `src/lib/offline/sync-queue.ts` | Reconnect `CMD-035` batch submission (`operation_id` + `batch_key` idempotency) | Local PostgreSQL | PASS (synthetic) |
| `TC-OFF-003` | `src/lib/offline/sync-queue.test.ts` (`[TC-OFF-003]`) | Conflicting edits preserve `CONFLICT` status and local notes without silent overwrite; explicit rebase required | Vitest (CI + Local) | PASS (unit) |
| `TC-OFF-008` | `src/lib/offline/sync-queue.test.ts` (`[TC-OFF-008]`); `scripts/verify-i3-i4-inspection-sync-db.sql` | Server `VERSION_CONFLICT`/`CONFLICTED` surfaces conflict & blocks submit until explicit rebase | Vitest + Local PostgreSQL | PASS (synthetic) |
| `TC-OFF-010` | `scripts/verify-g11-concurrency.mjs` (`LG-41`); `scripts/verify-i3-i4-inspection-sync-db.sql` | Duplicate operation / idempotency replay returns original result; tampered payload rejected `IDEMPOTENCY_KEY_REUSED` | Local PostgreSQL | PASS (synthetic) |
| `TC-UNIT-016-001` | `scripts/verify-i2-i3-core-domain-db.sql` | Duplicate normalized serial in same `instrument_type` across project routes to `CONFLICT_REVIEW_REQUIRED` with zero `unit_id` leak | Local PostgreSQL | PASS (synthetic) |
| `TC-UNIT-016-002` | `scripts/verify-i2-i3-core-domain-db.sql` | Same normalized serial succeeds for a different `instrument_type` | Local PostgreSQL | PASS (synthetic) |
| `TC-UNIT-016-003` | `scripts/verify-g11-concurrency.mjs` (`[TC-UNIT-016-003]`) | 4-project concurrent registration of same serial produces `1 REGISTERED`, `3 CONFLICT_REVIEW_REQUIRED`, `1` canonical row | Local parallel PostgreSQL | PASS (synthetic) |
| `TC-UNIT-016-004` | `scripts/verify-i2-i3-core-domain-db.sql` | `CMD-025` controlled conflict resolution & `CMD-024` association end with audit | Local PostgreSQL | PASS (synthetic) |
| `TC-CMD-018-001` | `scripts/verify-i1-i2-db.sql` (`[TC-CMD-018-001]`) | Direct `INSERT`/`DELETE` by `authenticated` denied (`insufficient_privilege`) | Local PostgreSQL | PASS (synthetic) |
| `TC-CMD-018-005` | `scripts/verify-i1-i2-db.sql` (`[TC-CMD-018-005]`) | Missing permission / delegation ceiling returns `PERMISSION_DENIED` | Local PostgreSQL | PASS (synthetic) |
| `TC-CMD-018-006` | `scripts/verify-i1-i2-db.sql`; `scripts/verify-i3-i4-inspection-sync-db.sql` (`[TC-CMD-018-006]`) | Self-role-grant and reviewer self-approval rejected `SOD_VIOLATION` | Local PostgreSQL | PASS (synthetic) |
| `TC-CMD-018-007` | `scripts/verify-g11-concurrency.mjs` (`[TC-CMD-018-007]`) | Concurrent capacity, serial, claim, review, and print races serialize with zero deadlocks | Local parallel PostgreSQL | PASS (synthetic) |
| `TC-CMD-018-008` | `scripts/verify-i1-i2-db.sql`; `scripts/verify-g11-concurrency.mjs` (`[TC-CMD-018-008]`) | Concurrent same-key idempotency replays return identical prior outcome with one mutation | Local parallel PostgreSQL | PASS (synthetic) |
| `TC-CMD-018-009` | `scripts/verify-i1-i2-db.sql`; `scripts/verify-g11-concurrency.mjs` (`[TC-CMD-018-009]`) | Same idempotency key with different payload hash rejected `IDEMPOTENCY_KEY_REUSED` | Local PostgreSQL | PASS (synthetic) |
| `TC-CMD-018-011` | `scripts/verify-i1-i2-db.sql`; `scripts/verify-i4-i5-docs-print-notif-db.sql` (`[TC-CMD-018-011]`) | Every `cmd_*_v1` function is `SECURITY DEFINER`, `search_path=""`, owned by `app_cmd_definer`, zero `PUBLIC`/`anon` execute | Local + Staging catalog | PASS (synthetic) |
| `TC-CMD-018-013` | `scripts/verify-i2-i3-core-domain-db.sql` (`[TC-CMD-018-013]`) | Out-of-project authenticated actor sees zero projects, units, and conflicts via RLS | Local PostgreSQL | PASS (synthetic) |
| `TC-DOC-001` | `scripts/verify-g11-storage-pdf-e2e.mjs` (`[TC-DOC-001]`); `src/lib/storage/verify-binary.test.ts` | Approved revision generates deterministic `%PDF-1.4..%%EOF` in private Storage; SHA-256 matches 60s audited download; outsider `403` | Vitest + Local Storage E2E | PASS (synthetic) |
| `TC-DOC-004` | `scripts/verify-i4-i5-docs-print-notif-db.sql`; `scripts/verify-g11-concurrency.mjs` (`LG-21`) | Reprint ordinal increments atomically while retaining prior `print_events` | Local PostgreSQL | PASS (synthetic) |
| `TC-PRINT-001` | `scripts/verify-i4-i5-docs-print-notif-db.sql` (`[TC-PRINT-001]`) | `CMD-037` permits Print Officer to print `is_current` finalized document and denies superseded versions (`DOC-003`) | Local PostgreSQL | PASS (synthetic) |
| `TC-PRINT-005` | `scripts/verify-g11-concurrency.mjs` (`[TC-PRINT-005]`) | 6 parallel `CMD-037` requests allocate contiguous atomic ordinals `[1, 2, 3, 4, 5, 6]` | Local parallel PostgreSQL | PASS (synthetic) |
| `TC-PRINT-BATCH-004` | `scripts/verify-i4-i5-docs-print-notif-db.sql` (`[TC-PRINT-BATCH-004]`) | `CMD-038` batch containing valid + superseded document returns `PARTIAL` with per-item outcomes | Local PostgreSQL | PASS (synthetic) |
| `TC-SESSION-001` | `scripts/verify-i2-i3-core-domain-db.sql` (`[TC-SESSION-001]`) | Project/session close blocked while open sessions/work exist and succeeds after closure gates pass | Local PostgreSQL | PASS (synthetic) |
| `TC-SESSION-002` | `scripts/verify-i2-i3-core-domain-db.sql` (`[TC-SESSION-002]`) | Project/session close returns `CLOSURE_BLOCKED` without partial state mutation while active children remain | Local PostgreSQL | PASS (synthetic) |
| `TC-SESSION-003` | `scripts/verify-i3-i4-inspection-sync-db.sql` (`[TC-SESSION-003]`) | `CMD-055`/`056` packed-unit abort yields terminal `ABORTED`, retains history, and allows fresh unit attempt if authorized | Local PostgreSQL | PASS (synthetic) |
| `TC-SESSION-008` | `scripts/verify-i3-i4-inspection-sync-db.sql` (`[TC-SESSION-008]`); `src/lib/api/command.test.ts`; Migration #17 (`cmd_claim_unit_v1`) | Privilegedly reopened `CLOSED` session (`PO-2026-12-01-SES-REOPEN-001`) rejects new unit attempts (`SESSION_REOPEN_NEW_ATTEMPT_BLOCKED`, HTTP `409`) while allowing claim on existing non-terminal `REOPENED` inspection | Vitest + Local PostgreSQL | PASS (synthetic) |

## 3. PO Risk-Based QA Disposition & Remaining Backlog (`505 / 558` Under `PO-2026-12-01-QA-RISK-001`)

- **Out-of-Phase-1 `DEFERRED / NOT APPLICABLE` (PO Approved `PO-2026-12-01-QA-RISK-001` & `PO-2026-12-01-NOTIF-PHASE1-001`):**
  - `TC-AUDIT-EXPORT-001..007` (`CMD-044` audit export gated OFF until written `T-10` institutional policy; compensating control: append-only `audit_events` + `CMD-043` scoped UI/API read).
  - External `TC-NOTIF-*` email/Web Push dispatch & `INT-NOTIF-001` webhook callbacks (in-app notifications only in Phase 1; external adapters gated OFF).
  - `TC-CMD-045-048-*` external institutional/provider control planes (excluded from application scope per `CMD-045–048` Control-Plane Resolution).
  - Unsupported device/browser scenarios (`iOS` mobile Safari, unvalidated tablets; excluded under `T-11` / `PO-2026-12-01-UAT-MATRIX-001`).
- **Required Phase-1 `PLANNED / NOT EXECUTED` Backlog (Still Mandatory Before `G12`):**
  - `WP-04` Physical Android Chrome UAT (`G12-PKT-001` Bagian 1, covering `TC-OFF-001/005/006`, real camera QR/OCR, 10-photo + 3-point SN sync, offline/conflict recovery).
  - `WP-05` Authenticated 100-user mixed/upload staging load test against `PO-2026-12-01-SLO-001` (`TC-LOAD-001..003`).
  - Remaining Phase-1 security, RLS, permission-matrix, notification-policy, and institutional acceptance cases (`DGA-B01..B06`, `T-10`, `T-12` in [G12-PKT-001](../00-project-charter/G12-PO-INSTITUTIONAL-SIGNOFF-AND-UAT-PACKET.md)).
- **`WP-06` gate status:** Remains **PARTIAL** until mandatory Phase-1 UAT (`WP-04`), staging load (`WP-05`), and remaining Phase-1 critical traceability rows are completed.
