---
type: guide
title: Evidence quickstart and task map
description: Install Evidence, verify a tutorial workspace, and find guides to modeling, story review, OpenAPI and HTTP acceptance.
tags: [quickstart, evidence, cli, desktop, acceptance]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-14T00:42:48.498Z
sources:
  - id: openwiki-source-5466111549d3bdae4dce66a7
    resource: repo://apps/cli/package.json
  - id: openwiki-source-fbc96cb4b0e8dd1af286891a
    resource: repo://apps/cli/src/commands/story.ts
  - id: openwiki-source-69d58f985d20203ea0c2f899
    resource: repo://apps/cli/src/router.ts
  - id: openwiki-source-bb96f2b9f3f707720d566e02
    resource: repo://apps/desktop/src/main/headless.ts
  - id: openwiki-source-5d33672c45ec58cd29dce507
    resource: repo://apps/desktop/src/main/main.ts
  - id: openwiki-source-0b7892a5f0d44bbaaa6bd71c
    resource: repo://apps/desktop/src/renderer/screens/EditorModeling.integration.spec.tsx
  - id: openwiki-source-9459ee1a8fc917f2d94619ce
    resource: repo://apps/desktop/src/renderer/screens/EditorScreen.tsx
  - id: openwiki-source-87e5669496e1e215691f3e0c
    resource: repo://apps/desktop/src/renderer/state/useLiveModelBridge.ts
  - id: openwiki-source-88c2cf158d909847e6c52c0d
    resource: repo://apps/docs/en/reference/desktop-shortcuts.md
  - id: openwiki-source-a965c9157c2ae7565de28ee8
    resource: repo://docs/api-projection.md
  - id: openwiki-source-0c1cc5dc86ad401eb9678504
    resource: repo://ENVIRONMENT.md
  - id: openwiki-source-b3d72f991963ce59e3fd552c
    resource: repo://examples/commodity-rfp/README.md
  - id: openwiki-source-c8b39dcd2a245cd9301a976a
    resource: repo://examples/README.md
  - id: openwiki-source-328c614bffde722fa42535e8
    resource: repo://libs/desktop/services/src/artifactPipelineService.ts
  - id: openwiki-source-b204e8e3f9acde657a4f110f
    resource: repo://libs/desktop/services/src/desktopMcpSession.ts
  - id: openwiki-source-77a8089435db7392f02644cd
    resource: repo://libs/desktop/services/src/livePersistence.ts
  - id: openwiki-source-1d03de27b22f1e35cff14582
    resource: repo://libs/evidence-acceptance/src/runner/index.ts
  - id: openwiki-source-62d475441d0f1428f3726f5b
    resource: repo://libs/evidence-acceptance/src/runner/playwright/runSuite.ts
  - id: openwiki-source-3bf2637afb6a612cd6f62ce5
    resource: repo://libs/evidence-acceptance/src/suite/schema.ts
  - id: openwiki-source-be4ecf29feda5ec973d60afb
    resource: repo://libs/evidence-agent/src/prompts/index.ts
  - id: openwiki-source-f99a8ad205e191b6e17d7c5b
    resource: repo://libs/evidence-api/src/projection/topology.ts
  - id: openwiki-source-38e18c58a2be3089edddbc1a
    resource: repo://libs/evidence-model-core/src/adapters/modelSourceFiles.ts
  - id: openwiki-source-6ae112c0484c9c5489334ff5
    resource: repo://libs/evidence-model-core/src/story/flowStoryProjector.ts
  - id: openwiki-source-9008514a60858ff717f539ab
    resource: repo://libs/evidence-model-core/src/validation/fmCheck.ts
  - id: openwiki-source-dd948eb74e58734da3b37ea9
    resource: repo://libs/evidence-schema/package.json
  - id: openwiki-source-ebae7169c4c86b4368b9d4c7
    resource: repo://libs/evidence-schema/src/model/document.ts
  - id: openwiki-source-8b53e11e448e84683dfc92bb
    resource: repo://libs/evidence-schema/src/model/entity.ts
  - id: openwiki-source-c9abc882639915c77dd64531
    resource: repo://libs/evidence-schema/src/model/rule.ts
  - id: openwiki-source-5b54a58d1b51cd490b0e7162
    resource: repo://package.json
generated: { by: "pi", at: "2026-12-14T00:42:48.498Z" }
---

# Evidence quickstart and task map

Evidence starts with a business model, not an ORM or HTTP framework. FM describes parties, responsibilities, evidence, fulfillment, capabilities, rules stories and journeys. Desktop, CLI and sensors share the `.evidence/model` sources; OpenAPI 3.1 and HTTP acceptance suites are projections, not evidence that a backend is already correct.

## Set up and try a working example

Use Node 22 and the repository's pinned pnpm. Nx provisions `oasdiff` for dependent tests. Run `pnpm api:setup` before a direct compatibility check; browser binaries, Go and Docker are not needed for local HTTP acceptance.

```sh
pnpm install

pnpm exec nx build cli
pnpm evidence --help
pnpm desktop
```

Start with `examples/commodity-rfp`. Inspect the model, check a responsibility scope, render a story offline and verify that published artifacts match the current model. Then run the example's local HTTP acceptance:

```sh
pnpm evidence inspect --workspace examples/commodity-rfp --json
pnpm evidence check --workspace examples/commodity-rfp --scope c4ba2d7b-cf05-58b9-95e4-d24365c36c34
pnpm evidence story --workspace examples/commodity-rfp --flow order-from-quotation
pnpm evidence export --workspace examples/commodity-rfp --verify
pnpm example:commodity-rfp:accept
```

`pnpm examples:verify` checks all tutorial artifacts without rewriting them. For a new workspace, run `pnpm evidence init --workspace /path/to/existing-directory --name 'My model'` or create one in the desktop. The models are stored as a manifest and managed entity, relationship, rule, story, journey and review JSON files. Modeling prompts and schemas come from the packages, not instructions in the user workspace.

## Pick the right form of evidence

- `check` proves static consistency and optionally scope completeness; `testExampleCount` is a count of declared steps, not backend execution.
- Story review prioritizes authored narration, otherwise presenting deterministic model facts. What-If is a read-only rehearsal unless the user authorizes a separate write.
- `export --verify` compares bytes. `export` can publish one split OpenAPI graph and a native acceptance suite with smoke, happy, rule-counterexample and derived-negative tiers; HAL links and `Location` identify business resources, not deployment units. Offline outputs are not a runtime pass. `evidence test` sends HTTP requests, and generated CI can add oasdiff and Schemathesis.
- The desktop shares the model across canvas, ledger, diagnostics, flows and delivery. ACP and external MCP use the local authenticated bridge or stdio adapter; writes commit in main and are reviewed by turn. Streamed edits can persist before the turn ends and share an undo checkpoint. Use `Mod+2` for global model checks and `Mod+E` for delivery. Verified saved revisions drive artifact regeneration, while live previews do not write to disk.

## Find a topic

| Task | Pages |
| --- | --- |
| Understand boundaries or build the workspace | [Architecture](./architecture/overview.md) · [Build and package](./operations/build-and-package.md) |
| Model a business or inspect data provenance | [FM DSL](./language/fm-dsl.md) · [Key data and lineage](./language/key-data-and-provenance.md) · [Source files](./model/source-formats.md) |
| Edit, validate or rehearse | [Typed model sessions](./model/commands-and-session.md) · [Checks and simulation](./model/checks-and-simulation.md) · [Sensors and gates](./agents/sensor-orchestration.md) |
| Export APIs and exercise a deployment | [CLI governance](./workflows/cli-governance.md) · [API projection](./contracts/api-projection.md) · [Routes and diff](./contracts/delivery-routes-and-diff.md) |
| Work in the desktop | [Workspace surfaces](./desktop/workspace-surfaces.md) · [Canvas and inspector](./desktop/canvas-and-inspector.md) · [Import and review](./desktop/ingestion-and-patch-review.md) |
| Debug the desktop architecture | [App shell](./desktop/app-shell.md) · [Renderer state](./desktop/renderer-state.md) |
| Develop or evaluate agent behavior | [Pi harness](./agents/pi-harness.md) · [MCP transport](./agents/mcp-integration.md) · [Turn observability](./agents/turn-observability.md) · [Agent evaluations](./testing/agent-evaluations.md) |
| Choose a test | [Verification strategy](./testing/verification-strategy.md) |
