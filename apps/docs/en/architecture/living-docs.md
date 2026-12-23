---
title: 'Living C4: Maintaining Architecture Diagrams'
description: 'How to maintain the LikeC4 model and Chinese translations, and build bilingual interactive diagrams and static PNGs.'
docType: architecture
nxProjects:
  - docs
nxTargets:
  - docs:build
covers:
  - docs/architecture/*.c4
  - docs/architecture/i18n.zh-CN.json
  - apps/docs/scripts/build-architecture.mjs
---

# Living C4: Maintaining Architecture Diagrams

Evidence keeps its LikeC4 model alongside the code. When the architecture or package dependencies change, use the Nx project graph to review the model, Chinese translations, and affected pages in both languages. Update the model rather than editing the generated diagrams.

---

## 1. Single-Source LikeC4 Model (`docs/architecture/`)

All architectural diagrams derive from one validated LikeC4 project:

- [`likec4.config.json`](https://github.com/evidence-modeling/Evidence/blob/main/docs/architecture/likec4.config.json): LikeC4 project manifest.
- [`specification.c4`](https://github.com/evidence-modeling/Evidence/blob/main/docs/architecture/specification.c4): Declares element kinds (`person`, `system`, `externalSystem`, `container`, `storage`, `subsystem`, `component`), relationship types (`inproc`, `ipc`, `mcp`, `http`, `fs`, `llm`, `otlp`, `subprocess`, `testdep`), and semantic color tokens.
- `model-context.c4` / `model-core-libs.c4` / `model-desktop-libs.c4`: Models runtime containers alongside all product Nx projects and their exact workspace dependencies, tagged with `metadata` (`nxProject`, `layer`, `platform`, `scope`, `surface`).
- [`views.c4`](https://github.com/evidence-modeling/Evidence/blob/main/docs/architecture/views.c4): Projects L1 (`index`), L2 (`containers`), three L3 component views (`core-pipeline`, `agent-mcp`, `desktop-workbench`), and two dynamic sequence views (`flow-schema-to-acceptance`, `flow-desktop-mcp-write`).

Preview and edit interactively locally:

```sh
pnpm exec likec4 start docs/architecture
```

---

## 2. Building Interactive Diagrams and PNGs (`pnpm docs:build`)

`pnpm docs:build` builds the VitePress site and runs [`apps/docs/scripts/build-architecture.mjs`](https://github.com/evidence-modeling/Evidence/blob/main/apps/docs/scripts/build-architecture.mjs) to generate the LikeC4 diagrams. The interactive sites go into `en/` and `zh/` under `apps/docs/.vitepress/dist/diagrams/c4/`, and the dark-theme PNGs into `static/en/` and `static/zh/` under the same directory. Playwright and CJK fonts are used for the docs build, not at product runtime.

---

## 3. Updating the Docs When the Architecture Changes

1. Run `pnpm exec nx graph` to review changed projects, dependencies, and package boundaries. Update the relevant model elements, views, and `i18n.zh-CN.json` in `docs/architecture/`. Use `pnpm exec nx sync` separately for TypeScript project references.
2. Update the affected pages in `apps/docs/architecture/` and `apps/docs/en/architecture/`. Run `pnpm docs:build` and review affected views and links in both languages.
3. After merging a large refactor, optionally trigger `OpenWiki Update` (`.github/workflows/openwiki-update.yml`) to refresh the L4 source index.
