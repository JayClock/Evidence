---
title: 'Module 2: Model Building, CEL Derivation & Static Gates'
description: 'Architecture of the layer:domain engines: DomainGraph, unified operators and ModelSession transactions, native CEL evaluation, and FmCheckReport gates.'
docType: architecture
nxProjects:
  - evidence-model-core
  - evidence-fulfillment
  - evidence-model-session
  - evidence-cel
  - evidence-canvas-interaction
nxTargets:
  - evidence-model-core:test
  - evidence-fulfillment:test
  - evidence-model-session:test
  - evidence-cel:test
  - cli:build
covers:
  - libs/evidence-model-core/src/index.ts
  - libs/evidence-fulfillment/src/index.ts
  - libs/evidence-model-session/src/index.ts
  - libs/evidence-cel/src/index.ts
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
| **Inputs**     | `DomainModelDocument`, typed operator commands or RFC 6902 patches, explicit business clock `asOf`, and `scopeRefs`.                                                          |
| **Outputs**    | Memoized `DomainGraph`, forward/reverse `ModelTransaction` patches, native CEL ASTs and `bigint`-preserving values, DOM-free swimlane geometry, and `FmCheckReport`.          |
| **Invariants** | All writes preserve a single undo/redo history across UI and MCP channels; evaluation is deterministic in memory with **zero HTTP calls and zero implicit wall-clock reads**. |

---

## 2. Shared Transactions for Desktop Edits and External Tools

<div class="ev-diagram-card">
  <img :src="withBase('/diagrams/c4/static/en/flow-desktop-mcp-write.png')" alt="Desktop & MCP Single-Transaction Write" loading="lazy" />
  <div class="ev-diagram-caption"><a :href="withBase('/diagrams/c4/en/index.html#/view/flow-desktop-mcp-write/')" target="_self">Explore the desktop MCP write sequence in LikeC4</a></div>
  <div class="ev-diagram-caption">The CLI workspace session applies desktop and MCP edits through guarded operators and keeps their shared undo history.</div>
</div>

1. **Source material and confirmation**
   - The modeling agent reads contracts or blueprints directly and drafts a domain story in conversation. Only confirmed facts reach the core, through guarded operators.
2. **Read-only graph and guarded mutators**
   - Core's `createDomainGraph` indexes entities, `FulfillmentPair`s, and relationships; private mutators in `evidence-model-session` run against Immer drafts with business guards (rejecting self-references, dangling derivation target removals, or invalid `plays_role` directions).
3. **Unified Operators & `ModelSession` (`evidence-model-session`)**
   - The renderer sends typed edit requests. Agent and MCP callers submit commands through the tool registry. The CLI runtime checks revisions and uses `createModelSession` to apply operators and maintain undo/redo history.
   - Each window selects objects locally and renders a read-only projection of the confirmed revision.

---

## 3. Native CEL & Transient Example Oracle (`evidence-cel`)

- **Scoped AST Analysis (`analyzeCelExpression`)**: Parses expressions with `@marcbachmann/cel-js`, excluding built-ins and macro loop locals for attribute lineage and Inspector diagnostics.
- Story `int` and `uint` values accept safe JSON integers or canonical decimal strings in the corresponding 64-bit range. CEL evaluates them as `bigint`. For example, `"9007199254740993"` works in local rehearsal. An HTTP integer request or response example containing that string produces a readiness gap. Even `"42"` must be a JSON number (`42`) for that wire contract.
- `duration` uses CEL duration text. `"0.000000001s"` represents one nanosecond. Rehearsal preserves nanosecond precision, and example validation flags invalid duration text.
- **Transient Oracle (`evaluateRuleOnExample`)**: Requires an explicit RFC 3339 `asOf` timestamp and cloned typed inputs—acting as a **compile-time expectation oracle, never a backend simulator**.

---

## 4. Static Gates (`FmCheckReport`) & Story Simulation

`buildFmCheckReport` explicitly separates static consistency from scoped delivery completeness:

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

pnpm nx build cli
pnpm evidence check --workspace ./my-workspace --json
pnpm evidence story --workspace ./my-workspace
```

> Related: [The Three Independent Gates](/en/concepts/three-gates) · [Server-Side CEL & Capabilities](/en/how-to/cel-derivation)
