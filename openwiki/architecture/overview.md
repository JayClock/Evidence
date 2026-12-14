---
type: architecture
title: System architecture and dependency boundaries
description: How one Evidence model flows through editing, diagnostics, API projection, acceptance compilation and workspace publishing, and how the boundaries are enforced.
tags: [architecture, workspace, model, desktop, cli, delivery, nx]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-14T00:57:49.838Z
sources:
  - id: openwiki-source-fbc96cb4b0e8dd1af286891a
    resource: repo://apps/cli/src/commands/story.ts
  - id: openwiki-source-e294dea08271a01c5abf94b7
    resource: repo://apps/cli/src/model.ts
  - id: openwiki-source-69d58f985d20203ea0c2f899
    resource: repo://apps/cli/src/router.ts
  - id: openwiki-source-de5c5760d707be19e09eb7e3
    resource: repo://apps/desktop/project.json
  - id: openwiki-source-f85ce0e3a462797434d822a8
    resource: repo://apps/desktop/src/main/agentIpcHandlers.ts
  - id: openwiki-source-bb96f2b9f3f707720d566e02
    resource: repo://apps/desktop/src/main/headless.ts
  - id: openwiki-source-5d33672c45ec58cd29dce507
    resource: repo://apps/desktop/src/main/main.ts
  - id: openwiki-source-119225238141237a7ade4a1f
    resource: repo://apps/desktop/src/renderer/screens/editor/useEditorModeling.ts
  - id: openwiki-source-f0f06a0981a7ca97c510b44d
    resource: repo://apps/desktop/src/renderer/state/useEditorSession.ts
  - id: openwiki-source-b5ea8c8713a5b04ee1c21d2d
    resource: repo://apps/desktop/vite.main.config.mjs
  - id: openwiki-source-15aba07b973e26bd886a7db3
    resource: repo://apps/desktop/vitest.config.mts
  - id: openwiki-source-7fa745b10019186c10e57d04
    resource: repo://apps/docs/package.json
  - id: openwiki-source-a965c9157c2ae7565de28ee8
    resource: repo://docs/api-projection.md
  - id: openwiki-source-4c31fda47d32f9d781dfb650
    resource: repo://docs/architecture/views.c4
  - id: openwiki-source-18fab4844d8695b257bd644b
    resource: repo://docs/workspace-layout.md
  - id: openwiki-source-0c1cc5dc86ad401eb9678504
    resource: repo://ENVIRONMENT.md
  - id: openwiki-source-2fda883e9b76745f69f487f7
    resource: repo://eslint.config.mjs
  - id: openwiki-source-328c614bffde722fa42535e8
    resource: repo://libs/desktop/services/src/artifactPipelineService.ts
  - id: openwiki-source-b204e8e3f9acde657a4f110f
    resource: repo://libs/desktop/services/src/desktopMcpSession.ts
  - id: openwiki-source-5c0b91be08c1cd34f15838eb
    resource: repo://libs/desktop/services/src/liveDeliveryPreview.ts
  - id: openwiki-source-52f5f270ea69cd6183c25a73
    resource: repo://libs/desktop/services/src/storyService.ts
  - id: openwiki-source-2c295cb65922b04e8da72fd7
    resource: repo://libs/evidence-acceptance-compiler/package.json
  - id: openwiki-source-3487fdf20c88f517d0a744eb
    resource: repo://libs/evidence-acceptance/package.json
  - id: openwiki-source-2676f3406a1dbecfad9d3f33
    resource: repo://libs/evidence-acceptance/src/diff/diffCommand.ts
  - id: openwiki-source-9d54a30ae7fe8603951dd3dd
    resource: repo://libs/evidence-agent/src/browser.ts
  - id: openwiki-source-1c67fed1db077d0e39bb80ad
    resource: repo://libs/evidence-agent/src/index.ts
  - id: openwiki-source-6aa1e4535d59378eac1400e6
    resource: repo://libs/evidence-api/src/model/modelIndex.ts
  - id: openwiki-source-c5b5eb647891c695a7ba9bed
    resource: repo://libs/evidence-api/src/projection/projector.ts
  - id: openwiki-source-66c9e1fc070aed34ca49ed14
    resource: repo://libs/evidence-canvas-interaction/src/engine/fulfillmentLayout.ts
  - id: openwiki-source-065718490e2f843a8295e5de
    resource: repo://libs/evidence-canvas-interaction/src/engine/libavoidRouter.ts
  - id: openwiki-source-7b7f1a3de551bc6d11d284fe
    resource: repo://libs/evidence-delivery-pipeline/package.json
  - id: openwiki-source-6972dec65b1da05da7edd643
    resource: repo://libs/evidence-delivery-pipeline/src/index.ts
  - id: openwiki-source-5b2bd698106e21a48d1a046f
    resource: repo://libs/evidence-fulfillment/package.json
  - id: openwiki-source-12999466d4ea8621a94e0796
    resource: repo://libs/evidence-mcp/src/server/loopbackHttp.ts
  - id: openwiki-source-7c4f607b2d42287b8ffedc0c
    resource: repo://libs/evidence-model-core/package.json
  - id: openwiki-source-6ae112c0484c9c5489334ff5
    resource: repo://libs/evidence-model-core/src/story/flowStoryProjector.ts
  - id: openwiki-source-bcadd1e63a7d140ce717e9ea
    resource: repo://libs/evidence-model-io/package.json
  - id: openwiki-source-2c4cbeffd18cdc1b75d15ef4
    resource: repo://libs/evidence-model-io/src/adapters/diskAdapter.ts
  - id: openwiki-source-4fa503355d9f3a8084bea718
    resource: repo://libs/evidence-model-io/src/adapters/modelRoot.ts
  - id: openwiki-source-e399a918ad3d695b7f506627
    resource: repo://libs/evidence-model-io/src/workspace.ts
  - id: openwiki-source-b947730ba445bbd6a403464a
    resource: repo://libs/evidence-model-session/package.json
  - id: openwiki-source-dd948eb74e58734da3b37ea9
    resource: repo://libs/evidence-schema/package.json
  - id: openwiki-source-ebae7169c4c86b4368b9d4c7
    resource: repo://libs/evidence-schema/src/model/document.ts
  - id: openwiki-source-3a801269d4e9a920c1e0021d
    resource: repo://libs/evidence-schema/src/validation/strictValidate.ts
  - id: openwiki-source-316f432e1cc20f642ce23ca6
    resource: repo://libs/evidence-sensors/package.json
  - id: openwiki-source-8d446b81de4d3bc0c7a2533a
    resource: repo://libs/evidence-sensors/src/native/nativeStageGate.ts
  - id: openwiki-source-3acd4a9207221c1e731f00a5
    resource: repo://libs/evidence-sensors/src/sensorsEngine.ts
  - id: openwiki-source-5b54a58d1b51cd490b0e7162
    resource: repo://package.json
  - id: openwiki-source-4f038bcb011ca31e113f59e3
    resource: repo://tools/architecture/check-c4-drift.mjs
  - id: openwiki-source-da160bc746274a42e9362b92
    resource: repo://tools/architecture/sync-architecture.mjs
  - id: openwiki-source-249b1489c1adc545cc02f5b6
    resource: repo://tools/nx-plugin/sync-c4.mjs
  - id: openwiki-source-d8dbf281c85f8a886745ac24
    resource: repo://tools/workspace-rules/boundary-drill.mjs
  - id: openwiki-source-df1e4d0dc0a35c64fd0e652b
    resource: repo://tsconfig.base.json
  - id: openwiki-source-98d5ddb014a0fd4d678f6f2a
    resource: repo://tsconfig.json
generated: { by: "pi", at: "2026-12-14T00:57:49.838Z" }
---

# System architecture and dependency boundaries

`DomainModelDocument` is the shared model. Its strict manifest identifies an `fm_model` using CEL, without an internal version field. Entities, relationships, rules and stories sit alongside journeys and optional aggregate stories, assumptions and disputes. Desktop and CLI compose the shared libraries independently; the third app publishes documentation.

| Owner | Boundary |
| --- | --- |
| `@evidence/schema`, `@evidence/cel` | Zod syntax and semantic validation, canonical data, and the CEL adapter. |
| `@evidence/model-core` | Read-only graph queries, static checks, provenance, report DTOs and deterministic story presentation. |
| `@evidence/fulfillment` | Browser-safe delivery model semantics, dynamic What-If and in-memory story rehearsal. |
| `@evidence/model-session` | Typed guarded operators, selection and undoable editor transactions. Depends on fulfillment for canonical route addressing; both depend on core, not the other way around. |
| `@evidence/model-io` | Node workspace discovery and source-file reads, writes and digests. |
| `@evidence/api` | Draft route and OpenAPI 3.1 projection, HAL action and navigation links, examples and delivery selection. Saved FM evidence is checked against the current digest, not assumed valid. |
| `@evidence/acceptance-compiler` | Browser-safe at its root despite its `platform:node` dependency tag; handles story-to-HTTP compilation and derived negative coverage over projected routes. |
| `@evidence/acceptance` | Node suite formats and Playwright API execution plus native oasdiff integration. Bruno is useful for debugging; a preview isn't a backend test. |
| `@evidence/delivery-pipeline` | Refreshes and publishes workspace-owned API and acceptance artifacts, combining model I/O, compiler and rendering without reversing dependencies. |
| `@evidence/sensors`, `@evidence/agent`, `@evidence/mcp` | Independent Node diagnostics and scope gates; ACP/Pi prompts and runtime; MCP tool facade and authenticated loopback transport. The desktop joins these services. |

Canvas interaction computes lane geometry independently of React Flow and routes edges through libavoid. Desktop feature packages consume typed contracts, model/session surfaces and UI libraries. The editor uses `ModelSession`; Electron main wires project, AI, settings, story, delivery and agent IPC. Its mirror commits MCP transactions for renderer replay and review, and the headless entry supports `--mcp-stdio` and `--acp-builtin`. Story presentation is shared with the CLI: authored `narration` takes priority over generated text.

Validated saved revisions drive the desktop disk pipeline; the live preview uses the current editor snapshot. The CLI reads the workspace with `--workspace` or discovery (`diff` takes two model inputs or two OpenAPI JSON inputs; it rejects mixed kinds). API stage gates require matching, complete FM check evidence and a fresh release-mode recheck. To exercise a downstream deployment, run the exported HTTP acceptance against that service. Local API compatibility checks use the pinned native oasdiff installed with `pnpm api:setup`; neither Go nor Docker is required.

## Build and verification boundaries

Declare runtime dependencies in the importing package, using `workspace:*` for workspace dependencies. The `@evidence/source` export condition selects TypeScript source; TypeScript `customConditions` and Vite/Vitest `resolve.conditions` must agree or resolution falls back to built `dist`. The root TypeScript build references shared libraries and CLI; desktop checks and packaging use separate targets, while the docs app builds with VitePress.

Nx/ESLint tags constrain application, layer, platform and scope dependencies. Libraries cannot import apps; browser features cannot import Node services directly; editor UI must dispatch registered operators rather than import private write primitives. The boundary drill tests invalid imports.

The [LikeC4 architecture source](../../docs/architecture/likec4.config.json) maps the projects to seven context, container, component and dynamic views. `pnpm exec nx sync` validates the model, refreshes its JSON snapshot and produces 14 bilingual SVG assets. `pnpm c4:check` checks digests and translation coverage and compares architecture project tags and dependency edges as well as the external dependency inventory to the Nx graph.

See [FM DSL](../language/fm-dsl.md), [model sessions](../model/commands-and-session.md), [CLI governance](../workflows/cli-governance.md) and [build and package](../operations/build-and-package.md).
