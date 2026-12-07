---
title: 'Module 4: Acceptance Compilation, Contract Diff & Black-Box Gates'
description: 'Architecture of layer:orchestration (evidence-acceptance & cli): story and negative-flow compilation, HTTP runner, Regression/DoD gates, and oasdiff/Schemathesis.'
docType: architecture
nxProjects:
  - evidence-acceptance
  - cli
nxTargets:
  - evidence-acceptance:test
  - cli:build
covers:
  - libs/evidence-acceptance/src/index.ts
  - apps/cli/src/router.ts
---

# Module 4: Acceptance Compilation, Contract Diff & Black-Box Gates

<script setup>
import { withBase } from 'vitepress'
</script>

This module occupies `layer:orchestration` (`scope:acceptance`), compiling models, projected routes, and domain stories into tamper-resistant HTTP black-box acceptance suites alongside `regression`/`dod` gate selection, native `oasdiff` diffing, and Schemathesis fuzzing.

- **Source Packages**: [`libs/evidence-acceptance`](https://github.com/JayClock/Evidence/tree/main/libs/evidence-acceptance), [`apps/cli`](https://github.com/JayClock/Evidence/tree/main/apps/cli)
- **Sub-Entry Split**: `evidence-acceptance/projection` exposes the browser-safe suite compiler (zero disk I/O or subprocesses); the Node root and `/runner`, `/commands` entries execute HTTP flows, contract diffs, and fuzzing.

---

## 1. End-to-End Flow (Schema → Model → API → Acceptance)

<div class="ev-diagram-card">
  <img :src="withBase('/diagrams/c4/flow-schema-to-acceptance-en.svg')" alt="Schema to Model to Acceptance Flow" />
  <div class="ev-diagram-caption">End-to-End Pipeline · From .evidence/model loading and validation, CEL oracle expectations, and OpenAPI 3.1 projection to black-box HTTP and contract checks</div>
</div>

---

## 2. Input & Output Contract

| Boundary       | Details                                                                                                                                                                                                                        |
| :------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Inputs**     | Validated `DomainModelDocument`, projected `DeliveryRoute[]` and OpenAPI 3.1 spec, `--target <url>` test service base URL (plus optional `--baseline-workspace` and `--stub-map`).                                             |
| **Outputs**    | `.evidence/acceptance/evidence-acceptance.json`, optional Bruno `.bru` debugging files, managed `.github/workflows/evidence-*.yml`, Regression/DoD reports (JSON/Markdown/JUnit), and `oasdiff` reports.                       |
| **Invariants** | `renderDeliverables` compiles and validates OpenAPI 3.1 before atomically replacing output folders; `evidence test` executes via Node native HTTP (never running Bruno scripts) and fails on response schema drift by default. |

---

## 3. Story Flows, Derived Checks, and Rule Counterexamples

`projectAcceptanceTests` expands prerequisite stories and breach prefixes in dependency order and binds IDs from the backend using independent captures.

1. **Story flows (`origin: "authored"`)** compile primary stories and breach branches.
2. **Derived checks (`origin: "derived"`)** verify protocol and state rejections from successful scenario prefixes:
   - `auth.forbidden_role` → `403` (`role.forbidden`)
   - `input.missing_required` → `422` (`input.invalid`)
   - `input.forbidden_field` → `422` (`input.forbiddenField`, proving derived/stamped fields cannot be forged by callers)
   - `state.duplicate_singleton` → `409` (`state.conflict`)
   - `state.breach_not_open` → `409` (`state.conflict`)
   - `state.deadline_expired` → `409` after moving the clock past the fulfillment deadline
   - `capability.error` → Verifies the HTTP status and error code for each declared capability error (for example `502`, `503`, `409`, or `422`)
3. **Rule counterexamples (`origin: "rule_counterexample"`)** change inputs or dependencies at the designated step and verify the rejection comes from the named rule.

---

## 4. Runtime HTTP Runner, Dual Gates & Compatibility Tools

1. **Black-box HTTP runner (`runner/playwright/`)**
   - Playwright API Testing runs isolated flows and tier dependencies without installing browsers. It follows `Location` and HAL/HAL-FORMS links and polls `ev:result` with `expect.poll`.
   - Prism validates status, media type, headers and body against the published OpenAPI document. Without it, v16 resolves the deduplicated `responseSchemas` table for payload checks.
   - Scoped dependencies use stateful OpenAPIBackend stubs unless addressed through `--stub-map`.
2. **Regression & DoD gates (`suite/selection.ts`)**
   - **`regression`** runs the baseline flows. **`dod`** runs new or changed flows and flows tagged `dod`, using wire fingerprints that include resolved response schemas.
3. **Contract compatibility and fuzzing**
   - Local CLI and desktop comparison use native `oasdiff 1.38.0` from `pnpm api:setup`. Generated CI uses the oasdiff breaking-change Action.
   - The managed fuzz workflow uses the official Schemathesis Action against a business project’s test deployment. The framework repository does not fuzz its examples.

---

## 5. Minimal Verification

```sh
# 1. Run acceptance and diff unit tests (requires pnpm api:setup for oasdiff tests)
pnpm nx test evidence-acceptance

# 2. Run end-to-end HTTP acceptance against the bundled reference server
pnpm nx build cli
pnpm example:commodity-rfp:accept

# 3. Verify all 7 graded examples (check, story parity, export --verify)
pnpm examples:verify
```

> Related: [7 Graded Examples](/en/guide/examples) · [CI Contract & Acceptance Gates](/en/how-to/ci-gates)
