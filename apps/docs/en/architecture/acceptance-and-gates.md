---
title: 'Module 4: Acceptance Compilation, Contract Diff & Black-Box Gates'
description: Story and negative-flow compilation, workspace delivery, HTTP execution, Regression/DoD gates, and contract checks.
docType: architecture
nxProjects:
  - evidence-acceptance-compiler
  - evidence-acceptance
  - evidence-delivery-pipeline
  - cli
nxTargets:
  - evidence-acceptance-compiler:test
  - evidence-acceptance:test
  - evidence-delivery-pipeline:test
  - cli:build
covers:
  - libs/evidence-acceptance-compiler/src/index.ts
  - libs/evidence-acceptance/src/index.ts
  - libs/evidence-delivery-pipeline/src/index.ts
  - apps/cli/src/router.ts
---

# Module 4: Acceptance Compilation, Contract Diff & Black-Box Gates

<script setup>
import { withBase } from 'vitepress'
</script>

See [parallel development](../concepts/parallel-development#start) to trace an occurrence to downstream tasks and independent expectations. The [business acceptance example](../how-to/parallel-acceptance) distinguishes published obligations from observed results.

Three packages take a validated model and its projected contract from in-memory stories to published artifacts and executable HTTP gates:

- [`evidence-acceptance-compiler`](/en/libraries/evidence-acceptance-compiler) is a browser-safe projection. It compiles story flows, rule counterexamples, and technical rejection checks without I/O or subprocesses.
- [`evidence-acceptance`](/en/libraries/evidence-acceptance) is Node-only. It publishes plans and Bruno collections, runs HTTP gates, and compares contracts.
- [`evidence-delivery-pipeline`](/en/libraries/evidence-delivery-pipeline) is Node-only. It composes OpenAPI and acceptance exports, guards workspace revisions, and manages CI and navigation files for the CLI and desktop services.

---

## 1. End-to-End Flow (Schema → Model → API → Acceptance)

<div class="ev-diagram-card">
  <img :src="withBase('/diagrams/c4/static/en/flow-schema-to-acceptance.png')" alt="Schema to Model to Acceptance Flow" loading="lazy" />
  <div class="ev-diagram-caption"><a :href="withBase('/diagrams/c4/en/index.html#/view/flow-schema-to-acceptance/')" target="_self">Explore the schema-to-acceptance sequence in LikeC4</a></div>
  <div class="ev-diagram-caption">End-to-End Pipeline · From .evidence/model loading and validation, CEL oracle expectations, and OpenAPI 3.1 projection to black-box HTTP and contract checks</div>
</div>

---

## 2. Input & Output Contract

| Boundary       | Details                                                                                                                                                                                                             |
| :------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Inputs**     | Validated `DomainModelDocument`, projected `DeliveryRoute[]` and OpenAPI 3.1 spec, `--target <url>` test service base URL (plus optional `--baseline-workspace` and `--stub-map`).                                  |
| **Outputs**    | HTTP acceptance plan, capability cards and task plan, offline handoff guides, Bruno collection, three managed workflows, verification reports and `oasdiff` output.                                                 |
| **Invariants** | The delivery pipeline validates OpenAPI 3.1 and renders all output before atomically replacing output directories. The Playwright API runner does not execute Bruno scripts and fails on response drift by default. |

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
   - The acceptance runner schedules flows by tier and gives each flow its own Playwright HTTP request context. It follows `Location` and HAL links and polls `ev:result` at the configured interval.
   - Prism validates status, media type, headers and body against the published OpenAPI document. Without it, the acceptance runner reads the deduplicated `data.responseSchemas` table for payload checks.
   - Scoped dependencies use stateful OpenAPIBackend stubs unless addressed through `--stub-map`.
2. **Regression & DoD gates**
   - **`regression`** runs the baseline flows. **`dod`** runs new or changed flows and flows tagged `dod`, using wire fingerprints that include resolved response schemas.
3. **Verification plans, compatibility, and fuzzing**
   - `VerificationPlan` records applicable tasks, inputs, and prerequisites. `evidence verify contract` checks the model and managed artifacts and compares a valid published baseline with native `oasdiff`. `evidence verify acceptance --target <url>` executes the HTTP plan.
   - `evidence verify contract-fuzz` invokes pinned Schemathesis against the business project's test deployment. Generated GitHub Actions YAML handles triggers, checkout, and report uploads. The CLI evaluates the gates.

---

## 5. Minimal Verification

```sh
# Run acceptance and diff unit tests
pnpm nx run-many -t test -p evidence-acceptance-compiler,evidence-acceptance,evidence-delivery-pipeline
```

The core tests run against repository fixtures. Verify each example in its own repository. For example, run service acceptance in the [procurement application repository](https://github.com/evidence-modeling/example-commodity-rfp/tree/48bd63d77ef59af2b37171bc6e261b297c7f0557#readme).

> Related: [Examples and Workflows](/en/guide/examples) · [CI Contract & Acceptance Gates](/en/how-to/ci-gates)
