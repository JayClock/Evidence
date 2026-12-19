---
title: 'System Architecture Overview (C4 Model)'
description: 'LikeC4 Architecture-as-Code overview of Evidence: L1 context, L2 containers, four-dimensional Nx boundaries, and L3 component pipelines.'
docType: architecture
nxProjects:
  - evidence-schema
  - evidence-model-core
  - evidence-api
  - evidence-acceptance-compiler
  - evidence-acceptance
  - evidence-delivery-pipeline
  - docs
nxTargets:
  - evidence-schema:test
  - evidence-model-core:test
  - evidence-api:test
  - evidence-acceptance-compiler:test
  - evidence-acceptance:test
  - evidence-delivery-pipeline:test
  - docs:build
covers:
  - docs/architecture/*.c4
  - docs/architecture/c4-snapshot.json
---

# System Architecture Overview (C4 Model)

<script setup>
import { withBase } from 'vitepress'
</script>

Evidence maintains its system architecture using **LikeC4 (Architecture as Code)**, verified continuously against the live Nx dependency graph and four-dimensional ESLint module boundaries. The pipeline from **Schema → Model Building → OpenAPI Projection → Acceptance Generation** is documented in four focused module guides, followed by our Living C4 anti-drift workflow.

---

## 1. Level 1 · System Context

<div class="ev-diagram-card">
  <img :src="withBase('/diagrams/c4/index-en.svg')" alt="Evidence L1 System Context" />
  <div class="ev-diagram-caption">L1 · External actors (modelers, backend/QA engineers, CI maintainers) and external systems (.evidence/ workspace, LLM/ACP runtimes, target HTTP services, OTLP/Langfuse, oasdiff/Schemathesis)</div>
</div>

---

## 2. Level 2 · Containers (Runtime & Storage)

Only **6 C4 containers** run as independent processes or storage units. Shared TypeScript libraries and the standalone `evidence-evals` harness are expanded at Level 3 rather than modeled as containers.

<div class="ev-diagram-card">
  <img :src="withBase('/diagrams/c4/containers-en.svg')" alt="Evidence L2 Containers" />
  <div class="ev-diagram-caption">L2 · Desktop Renderer UI, Desktop Main Host, Evidence CLI, Bilingual Docs Site, Agent Evaluation Harness, and local storage</div>
</div>

---

## 3. Four-Dimensional Architectural Rings

`eslint.config.mjs` enforces unidirectional dependencies across four `nx.tags` dimensions, backed by negative regression checks in `pnpm boundaries:drill`:

| Dimension                  | Values & Boundary Rule                                                                                        | Representative Packages                                                                                                      |
| :------------------------- | :------------------------------------------------------------------------------------------------------------ | :--------------------------------------------------------------------------------------------------------------------------- |
| **`layer:*`**              | `schema` → `domain` → `io` → `projection` → `orchestration` → `contract`/`service`/`ui`/`feature` → `app`     | `evidence-schema`, `evidence-model-core`, `evidence-api`, `evidence-acceptance`                                              |
| **`platform:*`**           | `universal` (zero `node:*` or DOM imports) \| `node` \| `browser` (never imports Electron / MCP SDK / Pi SDK) | `evidence-cel`, `evidence-model-io`, `desktop-feature-*`                                                                     |
| **`surface:browser-safe`** | Permits browser bundles to consume a pure package or a safe sub-entry (such as `/browser` or `/delivery`)     | `evidence-agent`, `evidence-api`, `evidence-acceptance-compiler`                                                             |
| **`scope:*`**              | Isolates business domains; production code may never depend on `scope:evals`                                  | `scope:shared`, `scope:model`, `scope:api`, `scope:acceptance`, `scope:sensors`, `scope:agent`, `scope:mcp`, `scope:desktop` |

`evidence-sensors` is an independent Node cross-stage sensor and gate engine (`scope:sensors`). It does not depend on Agent, MCP, or desktop libraries and has no browser entry. `evidence-model-core` owns the universal `SensorReport` contract and `DiagnosticIndex`; the renderer receives reports over IPC.

---

## 4. Level 3 · Component Views

### 4.1 Modeling, Projection & Acceptance Pipeline

<div class="ev-diagram-card">
  <img :src="withBase('/diagrams/c4/core-pipeline-en.svg')" alt="L3 Core Pipeline Components" />
  <div class="ev-diagram-caption">L3A · From schema and modeling through OpenAPI projection, acceptance compilation, and workspace delivery</div>
</div>

The CLI calls Runtime for exports and continuous delivery. Runtime holds the workspace lease until pending publication finishes. For a read-only diff, the CLI calls Acceptance directly and chooses the output format and exit code. The model core supplies focus facts, and MCP decides which question to ask next.

### 4.2 Agent, MCP Bridge, Native Sensors & Offline Evals

<div class="ev-diagram-card">
  <img :src="withBase('/diagrams/c4/agent-mcp-en.svg')" alt="L3 Agent, MCP, Sensors and Evals" />
  <div class="ev-diagram-caption">L3B · desktop-native routes MCP calls to the owning CLI session. evidence-runtime writes the model, runs sensors and publishes artifacts.</div>
</div>

### 4.3 Desktop Workbench & Typed IPC Boundary

<div class="ev-diagram-card">
  <img :src="withBase('/diagrams/c4/desktop-workbench-en.svg')" alt="L3 Desktop Workbench and IPC Boundary" />
  <div class="ev-diagram-caption">L3C · Electron host/renderer separation across desktop-contracts, UI primitives, and five browser feature modules</div>
</div>

The editor connects the five features through callbacks and slots. Story owns navigation and comparison. Delivery manages the chain session and indexes diagnostics. Canvas projects the session snapshot onto nodes and edges. Agent adapts the chat thread. Ledger builds entity rows and exports CSV.

---

## 5. Modular Pipeline Guides

| Stage             | Guide                                                                             | Core Packages                                                                                                          | Input → Output                                                                                       |
| :---------------- | :-------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------- |
| **Module 1**      | [Schema Contracts & Workspace IO](/en/architecture/schema-and-io)                 | `evidence-schema`, `evidence-model-io`                                                                                 | `.evidence/model/*.json` → `DomainModelDocument` + `modelDigest`                                     |
| **Module 2**      | [Model Building, CEL & Static Gates](/en/architecture/model-and-derivation)       | `evidence-model-core`, `evidence-fulfillment`, `evidence-model-session`, `evidence-cel`, `evidence-canvas-interaction` | Operators / CEL → `DomainGraph`, `ModelSession`, `FmCheckReport`, `SensorReport` / `DiagnosticIndex` |
| **Module 3**      | [OpenAPI 3.1 & Hypermedia Projection](/en/architecture/api-projection)            | `evidence-api`                                                                                                         | Validated model and stories → `EvidenceApiSnapshot`, OpenAPI 3.1, `topology.json`                    |
| **Module 4**      | [Acceptance Compilation & Black-Box Gates](/en/architecture/acceptance-and-gates) | `evidence-acceptance-compiler`, `evidence-acceptance`, `evidence-delivery-pipeline`                                    | Stories + routes → acceptance suite, negative derived flows, `oasdiff` & HTTP/Fuzz reports           |
| **Governance**    | [Living C4 & Anti-Drift Governance](/en/architecture/living-docs)                 | `docs/architecture/*.c4`, `tools/architecture/`                                                                        | Single LikeC4 source + automated Nx drift gate (`pnpm c4:check`)                                     |
| **Agent Harness** | [Agent Harness & Self-Evolution Loop](/en/architecture/agent-harness)             | `evidence-agent`, `evidence-sensors`, `evidence-mcp`, `evidence-evals`                                                 | Isolated prompts + disabled builtin tools + native sensors + Promptfoo repeat stability / ablation   |
