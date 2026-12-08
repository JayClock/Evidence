---
title: 'Module 2: Model Building, CEL Derivation & Static Gates'
description: 'Architecture of the layer:domain engines: DomainGraph, unified operators and ModelSession transactions, native CEL evaluation, and FmCheckReport v6 gates.'
docType: architecture
nxProjects:
  - evidence-model-core
  - evidence-fulfillment
  - evidence-model-session
  - evidence-cel
  - evidence-ingestion
  - evidence-canvas-interaction
nxTargets:
  - evidence-model-core:test
  - evidence-fulfillment:test
  - evidence-model-session:test
  - evidence-cel:test
  - evidence-ingestion:test
  - cli:build
covers:
  - libs/evidence-model-core/src/index.ts
  - libs/evidence-fulfillment/src/index.ts
  - libs/evidence-model-session/src/index.ts
  - libs/evidence-cel/src/index.ts
  - libs/evidence-ingestion/src/index.ts
---

# Module 2: Model Building, CEL Derivation & Static Gates

<script setup>
import { withBase } from 'vitepress'
</script>

This module sits in `layer:domain` (`platform:universal`), implementing the in-memory graph, controlled mutations, native CEL parsing and evaluation, offline story replay and projection, and static consistency/scope gates.

The three model packages share `layer:domain` and `platform:universal`. Dependency direction is **session → fulfillment → core**; session also reads core directly. Each package has a Vite bundle test that rejects Node built-ins.

- [`evidence-model-core`](/en/libraries/evidence-model-core): Read-only graph, static gates, diagnostics, and story projection.
- [`evidence-fulfillment`](/en/libraries/evidence-fulfillment): Canonical route addressing, scenario replay, What-If evaluation, and dynamic story drift.
- [`evidence-model-session`](/en/libraries/evidence-model-session): Typed operators, patch transactions, selection, and undo/redo.

---

## 1. Input & Output Contract

| Boundary       | Details                                                                                                                                                                       |
| :------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Inputs**     | `DomainModelDocument`, raw text/blueprints/contracts (`evidence-ingestion`), typed operator commands or RFC 6902 patches, explicit business clock `asOf`, and `scopeRefs`.    |
| **Outputs**    | Memoized `DomainGraph`, forward/reverse `ModelTransaction` patches, native CEL ASTs and `bigint`-preserving values, DOM-free swimlane geometry, and `FmCheckReport` (v6).     |
| **Invariants** | All writes preserve a single undo/redo history across UI and MCP channels; evaluation is deterministic in memory with **zero HTTP calls and zero implicit wall-clock reads**. |

---

## 2. Controlled Mutations & Local/External Transaction Paths

<div class="ev-diagram-card">
  <img :src="withBase('/diagrams/c4/flow-desktop-mcp-write-en.svg')" alt="Desktop & MCP Single-Transaction Write" />
  <div class="ev-diagram-caption">Dynamic Flow · Whether triggered from the UI or Pi/external MCP clients, model edits pass through guarded operators and atomic host transactions before replaying into the renderer's undo stack</div>
</div>

1. **Modeling source parsing (`evidence-ingestion`)**
   - MCP uses `parse_service_blueprint` to parse service blueprints and `annotate_contract_clauses` to annotate contract clauses. The modeling agent uses the source material and confirmed facts to update the model through guarded operators.
2. **Read-only graph and guarded mutators**
   - Core's `createDomainGraph` indexes entities, `FulfillmentPair`s, and relationships; private mutators in `evidence-model-session` run against Immer drafts with business guards (rejecting self-references, dangling derivation target removals, or invalid `plays_role` directions).
3. **Unified Operators & `ModelSession` (`evidence-model-session`)**
   - The UI dispatches model commands via `session.dispatch`; Agent and MCP callers submit typed commands through the tool registry in `evidence-mcp`. Both use `MODEL_OPERATORS` and `executeOperator(document, command)`, without caller-specific restrictions in the operators. Transactions retain `source` for audit and review.
   - `createModelSession` manages the active document, lazy `DomainGraph`, and a 100-entry undo/redo stack. The Electron main process checks the submitted baseline and editor revision, executes the typed command, and generates a transaction for renderer replay via `applyCommittedTransaction`.

---

## 3. Native CEL & Transient Example Oracle (`evidence-cel`)

- **Scoped AST Analysis (`analyzeCelExpression`)**: Parses expressions with `@marcbachmann/cel-js`, excluding built-ins and macro loop locals for attribute lineage and Inspector diagnostics.
- **Exact Integers (`celValueToJson`)**: Evaluates `int` / `uint` as exact `bigint` values; values outside JS safe integer bounds serialize as exact decimal strings rather than rounding through IEEE-754 doubles.
- **Transient Oracle (`evaluateRuleOnExample`)**: Requires an explicit RFC 3339 `asOf` timestamp and cloned typed inputs—acting as a **compile-time expectation oracle, never a backend simulator**.

---

## 4. Static Gates (`FmCheckReport` v6) & Story Simulation

`buildFmCheckReport` (`FM_CHECK_VERSION = 6`) explicitly separates static consistency from scoped delivery completeness:

- `consistent`: `true` when zero static syntax, reference, or traceability errors exist and `currentDigest()` did not change mid-check.
- `complete`: `null` when no `--scope` is given (never claims completeness implicitly); `true` only when `selectScope` verifies every attribute source, `timeRole`, primary request, and confirmation pair within the selected context.
- `testExampleCount` & `humanConfirmation`: Explicitly counts declared story steps (not executed tests) and sets `"not-asserted-by-machine"`.
- **Stories & What-If**: Core resolves static timelines with `resolveStoryTraces` for `evidence-canvas-interaction` to lay out and highlight. `evidence-fulfillment` evaluates deterministic breach hypotheses with `evaluateWhatIfTrigger`, without network I/O.
- **Projection & Context**: `evidence-model-core` exports `projectModelStories` and `projectStoryFacts` to turn traces into scenes and document cards shared by the CLI and desktop. `evidence-fulfillment`'s `buildWhatIfFocusContext` assembles the context for the selected fulfillment request. These functions neither call the agent nor generate narration; `evidence-agent` retains the prompt guidance for writing narration.

---

## 5. Minimal Verification

```sh
pnpm nx run-many -t test -p evidence-model-core,evidence-fulfillment,evidence-model-session
pnpm nx test evidence-cel
pnpm nx test evidence-ingestion

pnpm nx build cli
pnpm evidence check --workspace examples/commodity-rfp --scope c4ba2d7b-cf05-58b9-95e4-d24365c36c34 --json
pnpm evidence story --workspace examples/commodity-rfp --flow order-from-quotation
```

> Related: [The Three Independent Gates](/en/concepts/three-gates) · [Server-Side CEL & Capabilities](/en/how-to/cel-derivation)
