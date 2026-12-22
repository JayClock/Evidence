---
title: 'Living C4 & Anti-Drift Governance'
description: 'How LikeC4 single-source modeling, official bilingual interactive sites and PNG exports (pnpm docs:build), and offline Nx graph parity checks (pnpm c4:check) prevent drift.'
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

| Layer                         | Source of Truth                                                | Sync Trigger                                                                 | Automated Gate                                                                                                                                                                                                                                     |
| ----------------------------- | -------------------------------------------------------------- | ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **L1–L3 C4 Model & Diagrams** | `docs/architecture/*.c4` + `docs/architecture/i18n.zh-CN.json` | Run `pnpm exec nx sync` when the architecture or package dependencies change | `pnpm c4:check` detects project, tag, dependency, and translation drift. `pnpm docs:build` generates and verifies the official bilingual sites and PNGs in the ignored `apps/docs/.vitepress/dist/diagrams/c4/` directory                          |
| **Model examples & CLI docs** | `examples.lock.json` and `apps/docs/`                          | Model, projection or CLI edits                                               | `docs.yml` checks and builds the bilingual site. The [independent example workflow](https://github.com/evidence-modeling/Evidence/actions/workflows/examples.yml) verifies pinned snapshots. Example repositories run their own application tests. |
| **4D Package Boundaries**     | `eslint.config.mjs` + `nx.tags`                                | Every PR                                                                     | `ci.yml` executes `pnpm boundaries:drill` and `nx lint`                                                                                                                                                                                            |
| **L4 Code Index**             | `openwiki/` (+ `.claims/` provenance)                          | After major refactors via `openwiki-update.yml`                              | `openwiki code --update` diffs commit history incrementally rather than duplicating file internals in user docs                                                                                                                                    |

---

## 1. Single-Source LikeC4 Model (`docs/architecture/`)

All architectural diagrams derive from one validated LikeC4 project:

- [`likec4.config.json`](https://github.com/evidence-modeling/Evidence/blob/main/docs/architecture/likec4.config.json): LikeC4 project manifest.
- [`specification.c4`](https://github.com/evidence-modeling/Evidence/blob/main/docs/architecture/specification.c4): Declares element kinds (`person`, `system`, `externalSystem`, `container`, `storage`, `subsystem`, `component`), relationship types (`inproc`, `ipc`, `mcp`, `http`, `fs`, `llm`, `otlp`, `subprocess`, `testdep`), and semantic color tokens.
- `model-context.c4` / `model-core-libs.c4` / `model-desktop-libs.c4`: Models runtime containers alongside all product Nx projects and their exact workspace dependencies, tagged with `metadata` (`nxProject`, `layer`, `platform`, `scope`, `surface`).
- [`views.c4`](https://github.com/evidence-modeling/Evidence/blob/main/docs/architecture/views.c4): Projects L1 (`index`), L2 (`containers`), three L3 component views (`core-pipeline`, `agent-mcp`, `desktop-workbench`), and two dynamic sequence views (`flow-schema-to-acceptance`, `flow-desktop-mcp-write`).

Preview and edit interactively locally:

```sh
npx likec4 start docs/architecture
```

---

## 2. Deterministic Validation, Official Interactive Sites & PNG Exports (`pnpm docs:build`)

Nx keeps the LikeC4 model snapshot synchronized. The documentation build invokes the pinned official LikeC4 CLI and stores its output only in the ignored documentation build directory:

1. Runs `likec4 validate --no-layout --max-warnings 0 --json` to enforce syntax, FQN resolution, and zero warnings;
2. Runs `likec4 export json` using LikeC4's built-in Graphviz WASM layout engine;
3. `pnpm docs:build` builds hash-history interactive sites for `en/` and `zh/` using the official LikeC4 CLI.
4. The same CLI exports every view to decodable dark-theme PNGs under `static/en/` and `static/zh/`. Playwright and CJK fonts are documentation-build tools only.

---

## 3. Offline Nx Drift Gate in CI (`pnpm c4:check`)

[`tools/architecture/check-c4-drift.mjs`](https://github.com/evidence-modeling/Evidence/blob/main/tools/architecture/check-c4-drift.mjs) runs offline inside both `ci.yml` and `docs.yml`, failing if any of five invariants break:

1. **Source-to-Snapshot Parity**: `.c4`, `likec4.config.json`, or `i18n.zh-CN.json` files edited without running `pnpm exec nx sync`.
2. **Bilingual Model & Reference Parity**: Every view, element, relation, technology, and document language entry has a `zh-CN` translation. The docs build generates and validates official interactive and PNG output for every view.
3. **Nx Project Coverage**: Any new `apps/*` or `libs/*` package missing from C4, or any removed package still referenced by `metadata.nxProject`.
4. **4D Tag Parity**: Any `layer:*`, `platform:*`, `scope:*`, or `surface:*` tag mismatch between the merged Nx graph and LikeC4 `metadata`.
5. **Bidirectional Edge Parity**: Any new or deleted dependency edge in `nx graph` not reflected in the LikeC4 model (aggregating `desktop-host` and `desktop-renderer` under `nxProject: "desktop"`).

---

## 4. Recommended Workflow During Large Refactors

1. **Mid-refactor**: Change code, schemas, and tests first; avoid rewriting long prose guides while interfaces are still shifting.
2. **Pre-merge stabilization**:
   - Run `pnpm exec nx sync` to update the LikeC4 model and inspect which module boundaries or flows changed;
   - Run `pnpm c4:check` and `pnpm boundaries:drill`;
   - Update only the affected module docs under `apps/docs/architecture/` and `apps/docs/en/architecture/`, then verify `pnpm docs:build`;
   - After merging, optionally trigger `OpenWiki Update` (`.github/workflows/openwiki-update.yml`) to refresh L4 source summaries.
