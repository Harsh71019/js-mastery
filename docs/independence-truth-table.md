# Honest Measure of Independent Coding — Truth Table (`v1`)

**Rule Version:** `v1` (`server/src/utils/independenceRule.ts`)  
**Ticket:** `[YC01]` (`cmifz9qvlng7`)

This document separates four previously conflated signals:
1. **Practice mode & problem type** (`mode`, `problemType`)
2. **Assistance before first pass** (explicit pre-pass flags, `declaredNoOutsideHelp`, `pasteCount` / `pasteCharsTotal`)
3. **Execution authority** (`server_verified` | `client_sandbox` | `mock_session` | `self_reported` | `unknown`)
4. **Outcome** (`solved` + qualifying verdict `Accepted`)

> **Core invariant:** *Unknowns stay unknown.* Missing outside-help declarations (`declaredNoOutsideHelp: null`) or missing execution authority (`executionAuthority: 'unknown'`) are never assumed to be independent. Legacy `solvedIndependently` booleans are preserved verbatim as **historical only** and are never promoted to `v1` `independent`.

---

## Qualification Rule (`status`)

Evaluated in order:

1. `!solved` or verdict is not `Accepted` → **`not_passed`**
2. Disallowed `mode` (`learn`, `drill`) or disallowed `problemType` (`flash_drill`, `mcq`, `trick`) → **`ineligible_mode`**
3. Any disallowed aid **before first pass** (`viewedSolutionBeforeSolve`, `openedSkeletonHintBeforeSolve`, `openedMentorBeforeSolve`, `viewedThinkingBeforeSolve`, `viewedSimulationBeforeSolve`, `openedNotesBeforeSolve`) OR `declaredNoOutsideHelp === false` → **`assisted`**
4. `executionAuthority === 'unknown'` → **`unknown`**
5. `executionAuthority === 'self_reported'` → **`unverified`**
6. `declaredNoOutsideHelp === null` (missing declaration) → **`unknown`**
7. Otherwise → **`independent`**

*(Post-pass aid viewing is ignored when the corresponding `*BeforeSolve` flag is `false`, or when `aidAtMs > timeToFirstPassMs`. Paste events are recorded transparently via `pasteObserved: true` and reason `paste_observed` without claiming automatic AI detection.)*

---

## Session-Type Truth Table

| Session Type | `mode` | `problemType` | Default `executionAuthority` | Pre-Pass Aid | `declaredNoOutsideHelp` | Outcome | `v1` Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Coding / Debug** | `practice`, `recall`, `independent`, `real_world` | `coding`, `debug` | `client_sandbox` or `server_verified` | None before pass (solution viewed *after* pass OK) | `true` | `Accepted` | `independent` |
| **Coding / Debug** | `practice` | `coding` | `client_sandbox` | Hint / skeleton / mentor / thinking / simulation / notes / solution *before* pass | `true` or `null` | `Accepted` | `assisted` |
| **Coding / Debug** | `practice` | `coding` | `client_sandbox` | None | `false` (used outside help) | `Accepted` | `assisted` |
| **Coding / Debug** | `practice` | `coding` | `client_sandbox` | None | `null` (not declared) | `Accepted` | `unknown` |
| **Coding / Debug** | `learn` | `coding` | `client_sandbox` | Any | Any | `Accepted` | `ineligible_mode` |
| **Coding / Debug** | Any | `coding` | Any | Any | Any | Failed / abandoned | `not_passed` |
| **Mock Interview** | `mock` | `coding` | `server_verified` (or `client_sandbox` if fallback enabled) | Locked / none | `true` | `Accepted` | `independent` |
| **Mock Interview** | `mock` | `coding` | `server_verified` | None | `null` (missing declaration) | `Accepted` | `unknown` |
| **OA Mode** | `oa` | `coding` | `server_verified` (or `client_sandbox` if fallback enabled) | Locked / none | `true` | `Accepted` | `independent` |
| **OA Mode** | `oa` | `coding` | `server_verified` | None | `null` (missing declaration) | `Accepted` | `unknown` |
| **UI Sandbox** | `practice` / `recall` | `ui` | `client_sandbox` | None before pass | `true` | `Accepted` | `independent` |
| **UI Sandbox** | `practice` | `ui` | `client_sandbox` | Solution peek before pass | `true` or `null` | `Accepted` | `assisted` |
| **UI Sandbox** | `practice` | `ui` | `client_sandbox` | None | `null` | `Accepted` | `unknown` |
| **Pattern Flash Drill** | `drill` | `flash_drill` | `self_reported` | Any | Any | `Accepted` | `ineligible_mode` |
| **MCQ / Trick Question** | `practice` / `recall` | `mcq` / `trick` | `self_reported` | Any | Any | `Accepted` | `ineligible_mode` |
| **Legacy Session** | Any (no `independenceAssessment`) | Any | *(missing)* | Legacy booleans only | *(missing)* | Historical | Kept as **`legacyHistorical`** (original `solvedIndependently` preserved as historical only) |

---

## Edge Cases Covered

- **Solution / hint opened after pass:** `*BeforeSolve` stays `false`; `reasons` includes `post_pass_aid_ignored`; status stays `independent`.
- **Pastes (`delta >= 20 chars`):** Counted in `pasteCount` & `pasteCharsTotal` across coding, lightweight, and mock sessions; surfaced via `pasteObserved: true` and reason `paste_observed` with no false claim of automatic AI detection.
- **Missing declaration:** `declaredNoOutsideHelp` defaults to `null`, never `true`. Results stay `unknown` until explicitly declared.
- **Offline retry & late flush:** Client hooks enqueue failed session PUTs in `localStorage` (`yeetcode:telemetry-retry-queue:v1`) with a monotonic `clientRevision`. The server ignores stale revisions (`incoming.clientRevision < existing.clientRevision`) so delayed retries never overwrite newer outcomes or earlier pre-pass aid flags.
- **Legacy compatibility:** Pre-`v1` `CodingSession` documents, `UserProblemProgress` entries, review schedules (`nextReviewDue`), and existing dashboard fields (`overview.independentSolveRate`, `independence.independent`) remain intact and readable. New honest metrics live under `independence.ruleVersion` and `independence.honest`.

---

## Migration & Rollback Notes

- **Migration:** Additive schema fields only (`executionAuthority`, `declaredNoOutsideHelp`, `qualifyingVerdict`, `*BeforeSolve`, `clientRevision`, `independenceRuleVersion`, `independenceAssessment`). No backfill script is required; existing documents are automatically treated as historical legacy rows.
- **Rollback:** Revert the commit/PR. Existing MongoDB documents remain readable by older code because `solvedIndependently` and all legacy fields are preserved untouched.
