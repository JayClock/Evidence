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

## 3. Suite Compilation & Derived Negative Flows (`compiler/`)

`projectAcceptanceTests` ([`projectSuite.ts`](https://github.com/JayClock/Evidence/blob/main/libs/evidence-acceptance/src/compiler/projectSuite.ts)) compiles two kinds of flows:

1. **Authored Flows (`origin: "authored"`)**: `storyCompiler.ts` resolves `primary`, `breach_branch`, and `negative` stories from `stories/`, resolving `fixtures` seeds and `stepRef`/JSONPath parameters across steps.
2. **Derived Negative Flows (`origin: "derived"`)**: `deriveNegativeFlows.ts` inspects every write endpoint and fills uncovered rejection cases across five deterministic rules (plus `expect.capabilityError` scenarios):
   - `auth.forbidden_role` → `403` (`role.forbidden`)
   - `input.missing_required` → `422` (`input.invalid`)
   - `input.forbidden_field` → `422` (`input.forbiddenField`, proving derived/stamped fields cannot be forged by callers)
   - `state.duplicate_singleton` → `409` (`state.conflict`)
   - `state.breach_not_open` → `409` (`state.conflict`)

---

## 4. Runtime HTTP Runner, Dual Gates & Compatibility Tools

1. **Black-Box HTTP Runner (`httpRunner.ts` & `flowExecutor.ts`)**
   - Sends live HTTP requests, follows `Location` headers and HAL/HAL-FORMS links dynamically, polls `ev:result` on `asyncAcceptance` requests, and runs `driftInspector.ts` against every response schema.
   - Supports `--scope` + `--stub-map` for testing a single Context or deployment unit with stubbed upstream services.
2. **Regression & DoD Gates (`suiteSelection.ts`)**
   - **`regression`**: executes baseline-present flows against `--baseline-workspace`.
   - **`dod`**: executes newly added flows, flows whose `computeStepHash` changed, or `dod`-tagged flows.
3. **Contract Diff & Fuzzing (`oasdiffRunner.ts` & `schemathesisRunner.ts`)**
   - `compareContracts` runs pinned native **`oasdiff 1.38.0`** (installed via `pnpm api:setup`; `level >= 2` is breaking) without falling back to ad-hoc JSON comparisons.
   - `runFuzz` drives **Schemathesis** (provisioned via `pnpm fuzz:setup`) against released OpenAPI 3.1 contracts.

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
