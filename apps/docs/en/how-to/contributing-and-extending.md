---
title: Contributing & Extending Evidence
description: Standard workflow for adding Nx libraries with four-dimensional boundary tags, passing architecture and docs anti-drift gates, extending MCP tools, and adding Promptfoo eval cases.
docType: how-to
nxProjects:
  - evidence-schema
  - evidence-mcp
  - evidence-evals
nxTargets:
  - evidence-schema:lint
  - evidence-mcp:test
  - evidence-evals:test
covers:
  - libs/evidence-mcp/src/server/toolset.ts
  - libs/evidence-evals/promptfoo/regression.yaml
  - tools/workspace-rules/boundary-drill.mjs
---

# Contributing & Extending Evidence

This guide walks through adding new Nx packages, extending the MCP tool surface, and adding Promptfoo evaluation cases to Evidence. For local setup and commit conventions, pair this with [`CONTRIBUTING.en.md`](https://github.com/evidence-modeling/Evidence/blob/main/CONTRIBUTING.en.md) and [`docs/workspace-layout.md`](https://github.com/evidence-modeling/Evidence/blob/main/docs/workspace-layout.md).

## 1. Adding a New Nx Library

All shared libraries live under `libs/` (or `libs/desktop/` for desktop-specific modules); `apps/` only holds runnable entry points (`cli`, `desktop`, `docs`).

### 1.1 Scaffolding and `package.json` Contracts

After generating a TypeScript or React library with Nx, verify all four workspace invariants:

1. **Four-Dimensional Boundary Tags (`nx.tags`)**: [`eslint.config.mjs`](https://github.com/evidence-modeling/Evidence/blob/main/eslint.config.mjs) enforces one-way dependencies across four tag axes:
   - `type:*`: `type:lib` (libraries cannot import `type:app`).
   - `layer:*`: inward-to-outward rings `schema` → `domain` → `io` → `projection` → `orchestration` (or desktop `contract` / `service` / `ui` / `feature`).
   - `platform:*`: `universal` (zero `node:*` or DOM imports) | `node` | `browser` (cannot import `electron`, `@modelcontextprotocol/sdk`, or Pi SDK).
   - `scope:*`: `shared` / `model` / `api` / `acceptance` / `agent` / `mcp` / `desktop` / `evals` (production code cannot depend on `scope:evals`).
   - Add `surface:browser-safe` if a Node library exposes pure, browser-safe sub-entrypoints (such as `/delivery` or `/projection`).
2. **`@evidence/source` Export Condition**: keep `"@evidence/source": "./src/index.ts"` in `package.json` `exports["."]` so Vitest, Vite, and local tooling resolve TypeScript sources directly instead of stale `dist/` builds.
3. **Dependency Declarations (`workspace:*`)**: declare every runtime dependency in the `package.json` of the package that imports it (root `package.json` holds dev tooling only), and reference sibling packages via `"workspace:*"` (`@nx/dependency-checks` checks both missing and unused declarations).
4. **Sync TypeScript Project References and C4 Architecture**:

```sh
pnpm install
pnpm exec nx sync:check
pnpm exec nx sync
```

> Whenever you add or remove an Nx package or change cross-package dependencies, update `docs/architecture/*.c4` and `i18n.zh-CN.json`, then run `pnpm exec nx sync` to regenerate `c4-snapshot.json`; `pnpm docs:build` generates the official bilingual LikeC4 sites and PNGs.

## 2. Extending MCP Tools

Model write operators and read-only inspection tools share one registry so the desktop UI, built-in Pi, and external ACP clients stay consistent:

1. **Define a Shared Input Contract**: place reusable Zod input schemas in `libs/evidence-schema/src/contracts/` and export them from the package root with `.strict()` validation.
2. **Register the Tool Implementation**:
   - Define domain writes in [`operators/registry.ts`](https://github.com/evidence-modeling/Evidence/blob/main/libs/evidence-model-session/src/operators/registry.ts). The MCP tool registry exposes them automatically with write annotations and submits them via `commitOperator`. Define framework-independent read tools in [`server/modelTools.ts`](https://github.com/evidence-modeling/Evidence/blob/main/libs/evidence-mcp/src/server/modelTools.ts).
   - For desktop host queries or projection previews, add the tool to `TOOL_NAMES` and `createEvidenceTools` in [`libs/evidence-mcp/src/server/toolset.ts`](https://github.com/evidence-modeling/Evidence/blob/main/libs/evidence-mcp/src/server/toolset.ts) with `READ_ONLY` annotations.
3. **Add Tests and Update Reference Docs**: add input-rejection and transaction tests in `libs/evidence-mcp/src/server/toolset.spec.ts` and `libs/evidence-mcp/src/server/operatorParity.spec.ts`, and document the new tool in `apps/docs/en/reference/mcp-tools.md` (and its Chinese mirror).

```sh
pnpm nx lint evidence-schema
pnpm nx test evidence-mcp
```

## 3. Adding Promptfoo Eval Cases in `evidence-evals`

When changing agent prompts, tool descriptions, or model presets, capture key scenarios as deterministic eval cases:

1. **Author the Case**: add a case entry under `libs/evidence-evals/promptfoo/cases/` (referenced by `regression.yaml`, `capability.yaml`, or domain-specific suites):
   - `vars.example`: target example workspace (such as `commodity-rfp`, `freight-dispatch`, or `video-vip-membership`).
   - `vars.selection` & `vars.request`: canvas selection context and user prompt.
   - `vars.criterion`: business correctness expectation graded by the rubric.
   - `vars.checks`: deterministic sensor assertions (e.g., `readBeforeWrite`, `requiredTools`, `noWriteToolsCalled`).
2. **Run Offline Tests First, Then Promptfoo Suites**:

```sh
# Offline loopback unit tests (no API key required)
pnpm nx test evidence-evals

# Full model capability / regression evals (requires OPENAI_API_KEY or a local endpoint)
pnpm evals:capability
pnpm evals:regression
```

> To turn desktop traces into eval cases, collect candidates with **Add to Dataset** in Langfuse, sanitize inputs, and author explicit `vars.criterion` and `vars.checks` before running them in `capability`. Promote stable cases to `regression`.

## 4. Mandatory Pre-PR Verification Gates

Before opening a pull request, run the offline verification and anti-drift gates:

```sh
# 1. Lint, typecheck, and negative module-boundary verification
pnpm check
pnpm boundaries:drill

# 2. LikeC4 model, official bilingual interactive sites, and static PNGs
pnpm c4:check && pnpm c4:test

# 3. Documentation frontmatter, Nx targets, bilingual mirrors, and VitePress build
pnpm docs:check && pnpm docs:test
pnpm docs:build
```

When a change affects a public example, regenerate and verify it in the example repository. Check the pinned snapshot and its own application CI separately. [Independent example workflow](https://github.com/evidence-modeling/Evidence/actions/workflows/examples.yml)

## Related Reading

- [Living C4 & Anti-Drift Governance](/en/architecture/living-docs) — how `nx sync`, `c4:check`, and the four-layer anti-drift system work.
- [Agent Harness & Self-Evolution Loop](/en/architecture/agent-harness) — runtime agent isolation, Promptfoo regression/ablation gates, and repository-wide `boundary-drill` governance.
- [MCP Tools & Write Boundaries](/en/reference/mcp-tools) — complete inventory of read-only and write MCP tools.
- [Trace Modeling Turns with OTLP & Langfuse](/en/how-to/observability) — enable tracing and import candidate traces for evals.
