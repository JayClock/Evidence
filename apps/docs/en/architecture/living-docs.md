---
title: 'Living C4 & Anti-Drift Governance'
description: 'How LikeC4 single-source modeling, deterministic bilingual SVG rendering (pnpm exec nx sync), and offline Nx graph parity checks (pnpm c4:check) prevent drift.'
docType: architecture
nxProjects:
  - docs
nxTargets:
  - docs:build
covers:
  - docs/architecture/*.c4
  - tools/architecture/check-c4-drift.mjs
  - tools/architecture/sync-architecture.mjs
---

# Living C4 & Anti-Drift Governance

Hand-drawn architecture diagrams and prose specs silently rot during large refactors. Evidence treats architecture as code and enforces a **four-layer anti-drift system**, assigning each level of detail to the mechanism best suited to keep it honest:

| Layer                         | Source of Truth                                                                             | Sync Trigger                                    | Automated Gate                                                                                                                       |
| :---------------------------- | :------------------------------------------------------------------------------------------ | :---------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------- |
| **L1–L3 C4 Model & Diagrams** | `docs/architecture/*.c4` + `i18n.zh-CN.json` + `apps/docs/public/diagrams/c4/*-{zh,en}.svg` | Run `pnpm exec nx sync` on package/edge changes | `likec4 validate` checks DSL; **`pnpm c4:check` blocks CI on missing projects, tag drift, edge mismatches, or missing translations** |
| **Examples & CLI Contracts**  | `examples/*` + `apps/docs/`                                                                 | Model, projection, or CLI edits                 | `docs.yml` verifies examples, runs reference-server acceptance, and builds the site; `ci.yml` does not repeat the example matrix     |
| **4D Package Boundaries**     | `eslint.config.mjs` + `nx.tags`                                                             | Every PR                                        | `ci.yml` executes `pnpm boundaries:drill` and `nx lint`                                                                              |
| **L4 Code Index**             | `openwiki/` (+ `.claims/` provenance)                                                       | After major refactors via `openwiki-update.yml` | `openwiki code --update` diffs commit history incrementally rather than duplicating file internals in user docs                      |

---

## 1. Single-Source LikeC4 Model (`docs/architecture/`)

All architectural diagrams derive from one validated LikeC4 project:

- [`likec4.config.json`](https://github.com/JayClock/Evidence/blob/main/docs/architecture/likec4.config.json): LikeC4 project manifest.
- [`specification.c4`](https://github.com/JayClock/Evidence/blob/main/docs/architecture/specification.c4): Declares element kinds (`person`, `system`, `externalSystem`, `container`, `storage`, `subsystem`, `component`), relationship types (`inproc`, `ipc`, `mcp`, `http`, `fs`, `llm`, `otlp`, `subprocess`, `testdep`), and semantic color tokens.
- `model-context.c4` / `model-core-libs.c4` / `model-desktop-libs.c4`: Models runtime containers alongside all product Nx projects and their exact workspace dependencies, tagged with `metadata` (`nxProject`, `layer`, `platform`, `scope`, `surface`).
- [`views.c4`](https://github.com/JayClock/Evidence/blob/main/docs/architecture/views.c4): Projects L1 (`index`), L2 (`containers`), three L3 component views (`core-pipeline`, `agent-mcp`, `desktop-workbench`), and two dynamic sequence views (`flow-schema-to-acceptance`, `flow-desktop-mcp-write`).

Preview and edit interactively locally:

```sh
npx likec4 start docs/architecture
```

---

## 2. Deterministic Validation & SVG Generation (`pnpm exec nx sync`)

Nx invokes [the C4 sync generator](https://github.com/JayClock/Evidence/blob/main/tools/nx-plugin/sync-c4.mjs) alongside the TypeScript reference and JSON Schema generators. If the C4 artifacts are stale, it uses the pinned LikeC4 CLI to regenerate them without Playwright or a native `dot` binary:

1. Runs `likec4 validate --no-layout --max-warnings 0 --json` to enforce syntax, FQN resolution, and zero warnings;
2. Runs `likec4 export json` using LikeC4's built-in Graphviz WASM layout engine;
3. Renders deterministic bilingual dark-theme SVGs (`*-zh.svg` and `*-en.svg`) via [`render-c4-svg.mjs`](https://github.com/JayClock/Evidence/blob/main/tools/architecture/render-c4-svg.mjs) and [`i18n.zh-CN.json`](https://github.com/JayClock/Evidence/blob/main/docs/architecture/i18n.zh-CN.json) into `apps/docs/public/diagrams/c4/`;
4. Checks the snapshot and SVGs against the merged Nx graph and stages the changes in the Nx tree. `pnpm exec nx sync:check` reports pending changes without writing them.

---

## 3. Offline Nx Drift Gate in CI (`pnpm c4:check`)

[`tools/architecture/check-c4-drift.mjs`](https://github.com/JayClock/Evidence/blob/main/tools/architecture/check-c4-drift.mjs) runs offline inside both `ci.yml` and `docs.yml`, failing if any of five invariants break:

1. **Source-to-Snapshot Parity**: `.c4`, `likec4.config.json`, or `i18n.zh-CN.json` files edited without running `pnpm exec nx sync`.
2. **Bilingual SVG & Translation Parity**: Every view has matching `*-zh.svg` and `*-en.svg` files synced with `c4-snapshot.json`, and every view/element/edge label has a `zh-CN` entry.
3. **Nx Project Coverage**: Any new `apps/*` or `libs/*` package missing from C4, or any removed package still referenced by `metadata.nxProject`.
4. **4D Tag Parity**: Any `layer:*`, `platform:*`, `scope:*`, or `surface:*` tag mismatch between the merged Nx graph and LikeC4 `metadata`.
5. **Bidirectional Edge Parity**: Any new or deleted dependency edge in `nx graph` not reflected in the LikeC4 model (aggregating `desktop-host` and `desktop-renderer` under `nxProject: "desktop"`).

---

## 4. Recommended Workflow During Large Refactors

1. **Mid-refactor**: Change code, schemas, and tests first; avoid rewriting long prose guides while interfaces are still shifting.
2. **Pre-merge stabilization**:
   - Run `pnpm exec nx sync` to update the LikeC4 model and inspect which module boundaries or flows changed;
   - Run `pnpm c4:check`, `pnpm boundaries:drill`, and `pnpm examples:verify`;
   - Update only the affected module docs under `apps/docs/architecture/` and `apps/docs/en/architecture/`, then verify `pnpm docs:build`;
   - After merging, optionally trigger `OpenWiki Update` (`.github/workflows/openwiki-update.yml`) to refresh L4 source summaries.
