---
title: 'Agent Harness & Self-Evolution Loop'
description: 'How Evidence Framework pairs a runtime modeling Agent Harness with an Agent-First workspace governance loop to deliver deterministic models and continuous regression safety.'
docType: architecture
nxProjects:
  - evidence-agent
  - evidence-sensors
  - evidence-mcp
  - evidence-evals
  - evidence-model-core
  - evidence-model-session
nxTargets:
  - evidence-agent:test
  - evidence-sensors:test
  - evidence-mcp:test
  - evidence-evals:test
  - evidence-model-core:test
covers:
  - libs/evidence-agent/src/harness/piAcpHarnessAgent.ts
  - libs/evidence-sensors/src/sensorsEngine.ts
  - libs/evidence-sensors/src/native/nativeSensors.ts
  - libs/evidence-model-core/src/diagnostics/*.ts
  - libs/evidence-evals/promptfoo/regression.yaml
  - tools/workspace-rules/boundary-drill.mjs
---

# Agent Harness & Self-Evolution Loop

<script setup>
import { withBase } from 'vitepress'
</script>

Large language models are probabilistic. Stacking more natural-language instructions alone cannot guarantee consistent domain models, stable API contracts, or clean module boundaries. Evidence Framework enforces a **two-layer Agent Harness** that wraps probabilistic inference inside deterministic engineering guardrails:

1. **In-Product Modeling Agent Harness (Runtime Inner Loop)**: Constrains how built-in Pi and external ACP/MCP assistants inspect and mutate `.evidence/model/`, ensuring every turn is typed, sensor-checked, and atomically reversible—while feeding real-world traces back into Promptfoo regression suites.
2. **Agent-First Workspace Governance (Development Outer Loop)**: Constrains how human contributors and coding agents evolve the Monorepo itself using strict module boundaries, negative lint drills, and living architecture/documentation checks.

| Dimension                | Runtime Inner Loop (Modeling Agent Harness)                                                         | Development Outer Loop (Agent-First Workspace)                                           |
| :----------------------- | :-------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------- |
| **Target**               | Built-in Pi, local ACP CLIs, and `--mcp-stdio` modeling clients                                     | Contributors and coding agents modifying source code, C4 models, and docs                |
| **Feedforward Controls** | Versioned prompts in code, disabled external skill/context discovery, `.strict()` MCP tool registry | Minimal `AGENTS.md`, on-demand `openwiki/`, 4D Nx tags, and restricted-import rules      |
| **Deterministic Checks** | In-process `createSensorsEngine`, `checkStageGate`, and three independent delivery gates            | `pnpm boundaries:drill` negative probes, `pnpm c4:check`, `pnpm docs:check`, `pnpm knip` |
| **State & Review**       | `SessionManager` transcript replay + main-process `PatchTransaction` Keep/Revert review             | Commit conventions, `.husky` hooks, and GitHub Actions CI pipelines                      |
| **Evolution Loop**       | OTLP / Langfuse implicit feedback → trace import → `regression` / `ablation` / `matrix`             | PR regression blocking + coordinated C4 and documentation sync before merge              |

The guiding rule is simple: **determinism belongs to code and sensors, semantic inference belongs to the model, and final judgment belongs to humans (Human-in-the-Loop).**

<div class="ev-diagram-card">
  <img :src="withBase('/diagrams/c4/agent-mcp-en.svg')" alt="L3 Agent, MCP, Sensors, and Offline Evals Architecture" />
  <div class="ev-diagram-caption">L3B · Built-in Pi and external ACP/MCP clients mutate models through the tool registry in evidence-mcp and host transactions guarded by native sensors and offline evals</div>
</div>

---

## 1. Runtime Inner Loop: Feedforward Controls, Guarded Operators & Native Sensors

### 1.1 Restrained Runtime Wrapping & Context Isolation

Rather than building a custom agent loop from scratch, [`createPiAcpHarnessAgent`](https://github.com/JayClock/Evidence/blob/main/libs/evidence-agent/src/harness/piAcpHarnessAgent.ts) wraps `@earendil-works/pi-coding-agent` and `@agentclientprotocol/sdk` (ACP v1) behind a narrow boundary covering four subsystems:

- **Instructions as Code**: System prompts live as versioned TypeScript modules under [`libs/evidence-agent/src/prompts/`](https://github.com/JayClock/Evidence/tree/main/libs/evidence-agent/src/prompts) (`role.ts`, `modeling.ts`, `workflow.ts`), assembled in deterministic order by `composeEvidenceSystemPrompt` (`EVIDENCE_SYSTEM_PROMPT`). Passing `{ omit }` supports instruction ablation directly against the production prompt assembly.
- **Disabled External Discovery**: Each Pi session initializes with `SettingsManager.inMemory()` and explicit `resourceLoaderOptions` (`noSkills: true`, `noExtensions: true`, `noPromptTemplates: true`, `noThemes: true`, `noContextFiles: true`), plus `expandPromptTemplates: false` on `session.prompt`. Business modeling workspaces only carry `.evidence/` sources, preventing stray project skills or context files from silently drifting prompt behavior.
- **State vs. Source of Truth Separation**: Conversation transcripts are persisted per `cwd` by Pi's `SessionManager` and replayed on `session/load` (`replay`), while `.evidence/model/` remains the sole authoritative model state.
- **Shared Contract for External Engines**: Local ACP CLIs (`claude-agent-acp`, `codex-acp`, `opencode acp`) and external `--mcp-stdio` clients pass through the same host validation and tool boundary (see [Configure AI & MCP](/en/how-to/ai-and-mcp)).

### 1.2 Separating Computation from Inference: Disabled Built-In Tools & Single Write Channel

Allowing a modeling assistant to edit `.evidence/model/*.json` with generic file tools risks broken UUID references, malformed JSON, and bypassed undo stacks. Evidence enforces two structural boundaries:

1. **Built-In Tools Disabled (`noTools: 'builtin'`)**: Pi receives only the ACP-connected `mcp.tools` list (`tools: mcp.tools.map(({ name }) => name)`), both on new sessions and on session resume. Built-in shell and filesystem tools are never exposed.
2. **Single Typed Tool Registry with `.strict()` Validation**: Domain operators and portable analysis tools live in [`libs/evidence-mcp/src/server/modelTools.ts`](https://github.com/JayClock/Evidence/blob/main/libs/evidence-mcp/src/server/modelTools.ts) (`MODEL_TOOL_NAMES`), while desktop host queries and projection previews live in [`libs/evidence-mcp/src/server/toolset.ts`](https://github.com/JayClock/Evidence/blob/main/libs/evidence-mcp/src/server/toolset.ts) (`createEvidenceTools`). Every input is validated by `.strict()` Zod schemas before reaching host ports; write tools carry `MODEL_WRITE_ANNOTATIONS` (`destructiveHint: true`, `idempotentHint: false`).
3. **Typed Writes & Atomic Turn Review**: External model changes use typed operators only. In the Electron main process, [`prepareCommittedTransaction`](https://github.com/JayClock/Evidence/blob/main/libs/evidence-model-session/src/session/transactions.ts) checks the submitted model baseline, runs the command, and generates forward and inverse patches. The renderer replays the revisioned `PatchTransaction` into `ModelSession`, where humans can **Keep (`Cmd/Ctrl+Enter`)** or **Revert (`Cmd/Ctrl+Backspace`)** the whole turn (see [MCP Tools & Boundaries](/en/reference/mcp-tools) and [Module 2: Model, CEL & Static Gates](/en/architecture/model-and-derivation)).

### 1.3 In-Process Deterministic Sensors & Three Independent Gates

Quality gates live in deterministic code rather than agent self-assessment:

- **Single-Read Native Sensors**: In the independent Node library `evidence-sensors`, [`createSensorsEngine`](https://github.com/JayClock/Evidence/blob/main/libs/evidence-sensors/src/sensorsEngine.ts) invokes [`runNativeSensors`](https://github.com/JayClock/Evidence/blob/main/libs/evidence-sensors/src/native/nativeSensors.ts) against one consistent snapshot of `.evidence/model`, folding `runNativeFmCheck` (FM consistency and scoped completeness), `runNativeKeyDataAudit` (unassigned field sources/derivations), `runNativeNegativeCoverage`, `runNativeStoryComplexity`, and `checkNativeApiSensor`. The universal reports and diagnostic indices live in `evidence-model-core`; the agent does not depend on the sensor engine.
- **Digest-Checked Stage Gate**: `checkStageGate` re-runs sensors in `release` mode and enforces `checkNativeStageGate`; if a caller's `fmCheck.modelDigest` differs from the freshly computed digest, hand-off is blocked so stale checks never pass the API gate.
- **Sensor Loop Detection**: When two consecutive `run_sensors` calls within the same turn report the same blocking error code, telemetry marks the root span with `evidence.sensor_loop=true` to surface stuck loops early.
- **Downstream Verification Against False Positives**: Saving a valid model never substitutes for downstream verification. Models still pass through `evidence check` → `evidence export` / `evidence diff` (OpenAPI 3.1 + pinned native `oasdiff`) → `evidence test` (Playwright black-box HTTP acceptance including `422`/`409` negative flows). See [The Three Independent Gates](/en/concepts/three-gates) and [Module 4: Acceptance & Black-Box Gates](/en/architecture/acceptance-and-gates).

---

## 2. Offline Evolution Loop: From Production Traces to Regression & Ablation Gates

### 2.1 OTLP / Langfuse Tracing & Implicit Negative Feedback

Desktop telemetry is disabled by default. When opted in via `EVIDENCE_OTEL_ENDPOINT` or Langfuse credentials, [`otlpTelemetry.ts`](https://github.com/JayClock/Evidence/blob/main/libs/evidence-agent/src/telemetry/otlpTelemetry.ts) records a root `invoke_agent evidence-pi` span per turn (carrying the system prompt SHA-256 digest, model ID, stop reason, and token counts including cache read/write) plus `execute_tool <name>` child spans—emitting metadata only unless `EVIDENCE_OTEL_CAPTURE_CONTENT=1` is explicitly enabled.

To capture real failure signals without prompting users for star ratings, the desktop main process caches the W3C Trace Context of the most recent **100 traced turns** per editor window and attaches zero-score `evidence.feedback` spans (tagged `eval-candidate`) back to the originating turn whenever any of four human corrections occur:

- `reject_patch`: reverting a pending review batch before keeping;
- `undo_ai_write`: pressing `Cmd/Ctrl+Z` within **60 seconds** of the turn's last disk write;
- `overwrite_ai_write`: manually overwriting the exact same field within **60 seconds** after keeping;
- `retry_turn`: re-submitting an earlier user turn.

See [Trace Modeling Turns with OTLP & Langfuse](/en/how-to/observability) for setup and redaction details.

### 2.2 Trace Import & Four Promptfoo Evaluation Suites

Maintainers export flagged traces with `pnpm evals:import-traces --tag eval-candidate` ([`importFromLangfuse.ts`](https://github.com/JayClock/Evidence/blob/main/libs/evidence-evals/src/sync/importFromLangfuse.ts)) into draft YAML files under `libs/evidence-evals/promptfoo/cases/imported/`. The observed tool trajectory stays under `metadata.observed` strictly as an investigation clue—never auto-promoted as ground truth.

[`libs/evidence-evals/`](https://github.com/JayClock/Evidence/tree/main/libs/evidence-evals) combines deterministic sensor/trajectory assertions (`sensorAssert.ts`) with binary `llm-rubric` business grading across four Promptfoo suites, backed by offline loopback unit tests (`pnpm nx test evidence-evals`; see also [Contributing & Extending](/en/how-to/contributing-and-extending)):

| Suite / Command               | Config File       | Purpose & Gate Behavior                                                                                                                                                                                                                                                                                                   |
| :---------------------------- | :---------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Regression (`regression`)** | `regression.yaml` | Covers `routing`, `storming`, and `clarification`. [`.github/workflows/agent-evals.yml`](https://github.com/JayClock/Evidence/blob/main/.github/workflows/agent-evals.yml) runs base and PR head with **`pass^3`** (`repeat: 3`, `repeat-min-pass: 3`, `fail-on-threshold: 100`) so flaky passes cannot hide regressions. |
| **Capability (`capability`)** | `capability.yaml` | Runs exploratory cases (`whatif` and reviewed imported drafts) locally or via manual dispatch before promoting stable cases into `regression`.                                                                                                                                                                            |
| **Ablation (`ablation`)**     | `ablation.yaml`   | Disables cache (`--no-cache`) and compares `baseline-full` against five single-section omissions (`omit-modeling`, `omit-storming`, `omit-clarification`, `omit-whatIf`, `omit-workflow`) via `composeEvidenceSystemPrompt({ omit })` to prune bloated or ineffective prompt sections.                                    |
| **Matrix (`matrix`)**         | `models.yaml`     | Runs all case families plus `cases/injection.yaml` (embedded write-instruction prompt injections where even a _rejected_ write attempt fails) for 3 trials per model before switching models or upgrading `@earendil-works/pi-coding-agent`.                                                                              |

---

## 3. Repository Outer Loop: Keeping the Codebase Agent-Friendly

The same discipline applies to the repository itself so contributors and coding agents do not erode architectural boundaries over time:

### 3.1 Progressive Disclosure Instead of Context Dumping

- **Compact Root Entry**: [`AGENTS.md`](https://github.com/JayClock/Evidence/blob/main/AGENTS.md) stays minimal, holding hard invariants and navigation links to [`ENVIRONMENT.md`](https://github.com/JayClock/Evidence/blob/main/ENVIRONMENT.md) and [`docs/workspace-layout.md`](https://github.com/JayClock/Evidence/blob/main/docs/workspace-layout.md) rather than duplicating code explanations. It explicitly notes that modeling runtime has no external skill tree—prompts and JSON Schemas ship inside the libraries that consume them.
- **On-Demand L4 Index**: [`openwiki/`](https://github.com/JayClock/Evidence/blob/main/openwiki/quickstart.md) serves as a generated source-level index retrieved only when architectural or dependency questions cannot be resolved directly from source, never preloaded at task start.
- **Encapsulated Contributor Skills**: Ten workflow skills under `.agents/skills/` (covering desktop releases, LikeC4 synchronization, Electron, Playwright, and frontend patterns) capture procedural details outside root instructions.

### 3.2 Four-Dimensional Boundaries & Negative Drills (`boundary-drill`)

Passing lint rules alone is weak evidence—if an Nx tag is renamed or a path glob drifts, ESLint silently passes violations. Evidence guards against silent rule rot in two steps:

1. **Four-Dimensional Nx Tags & Syntax Rules**: [`eslint.config.mjs`](https://github.com/JayClock/Evidence/blob/main/eslint.config.mjs) enforces unidirectional dependencies across `type:*`, `layer:*`, `platform:*` (including `surface:browser-safe` and banning `electron`, `@modelcontextprotocol/sdk`, and `@earendil-works/pi-coding-agent` in `platform:browser`), and `scope:*` (blocking `scope:evals` in production code). Additional `no-restricted-imports` and `no-restricted-syntax` rules block retired or bypass patterns (such as calling `executeOperator` from the renderer, `applyPatchBatch` / `mutate`, direct `reloadDocument`, native `<select>`, or hard-coded Tailwind hex colors).
2. **17 Negative Boundary Drills**: [`tools/workspace-rules/boundary-drill.mjs`](https://github.com/JayClock/Evidence/blob/main/tools/workspace-rules/boundary-drill.mjs) (`pnpm boundaries:drill`) writes 17 temporary violation probes into real packages and runs uncached `nx lint <project> --skip-nx-cache`, failing CI unless every probe is rejected with its expected diagnostic. [`knip.json`](https://github.com/JayClock/Evidence/blob/main/knip.json) (`pnpm knip`) complements this by catching dead files, exports, and unused dependencies.

### 3.3 Living Architecture, Docs Anti-Drift & Reproducibility

- **C4 & Documentation Parity**: `docs/architecture/*.c4` stays synchronized with the live `nx graph` (`pnpm c4:check`), while `tools/docs/check-docs-drift.mjs` (`pnpm docs:check`) verifies markdown allowlists, frontmatter contracts, Nx target liveness, `covers` file globs, and bilingual sidebar alignment (see [Living C4 & Anti-Drift Governance](/en/architecture/living-docs)).
- **Reproducible Toolchain & Layered Hooks**: Node 22, `pnpm@12.16.1`, `--frozen-lockfile`, and checksum-verified `oasdiff` (`pnpm api:setup`) keep environments consistent across local machines and CI, backed by `.husky/pre-commit`, `.husky/pre-push`, and [`.github/workflows/ci.yml`](https://github.com/JayClock/Evidence/blob/main/.github/workflows/ci.yml).

---

## 4. Design Boundaries & Explicit Non-Goals

1. **No Complex Multi-Agent Modeling Orchestration**: Modeling runs as a single conversational assistant (built-in Pi or external ACP CLI) constrained by typed MCP tools and deterministic in-process sensors rather than multi-agent role-play choreography. Keeping one linear session makes revision checks, undo stacks, and prompt debugging tractable.
2. **No Autonomous Unattended Self-Modification**: Neither live canvas edits nor offline prompt evolution mutate artifacts without human sign-off. Pending model turns require explicit `Keep`/`Revert`, imported Langfuse traces land as drafts requiring manual sanitization and assertions before promotion, and prompt pruning (`ablation`) or model/runtime upgrades (`matrix`) remain maintainer-reviewed changes.

---

## 5. Minimal Verification Commands

```sh
# 1. Run unit tests for the harness, native sensors, MCP toolset, and offline evals
pnpm nx test evidence-agent
pnpm nx test evidence-sensors
pnpm nx test evidence-mcp
pnpm nx test evidence-evals

# 2. Run the 17 negative boundary drills, C4 parity, and docs anti-drift checks
pnpm boundaries:drill
pnpm c4:check && pnpm c4:test
pnpm docs:check && pnpm docs:test
```

::: info Methodology Note
The feedforward constraints, deterministic sensors, and offline regression/ablation loop described here apply general **Harness Engineering** principles alongside Fulfillment Modeling and Monorepo boundary governance inside Evidence Framework. For operational setup, see [Contributing & Extending](/en/how-to/contributing-and-extending) and [Trace Modeling Turns with OTLP & Langfuse](/en/how-to/observability).
:::
