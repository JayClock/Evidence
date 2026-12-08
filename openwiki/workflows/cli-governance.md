---
type: workflow
title: Evidence CLI and layered HTTP acceptance
description: From scoped FM checks and story projection to workspace export, compatibility, Playwright API suites, and generated CI gates.
tags: [cli, delivery, openapi, acceptance, bruno, ci]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-08T11:13:44.479Z
sources:
  - id: openwiki-source-fd189a15e19db91275487e84
    resource: repo://apps/cli/src/commands/export.spec.ts
  - id: openwiki-source-0665c978968bd863d445c79a
    resource: repo://apps/cli/src/commands/export.ts
  - id: openwiki-source-fbc96cb4b0e8dd1af286891a
    resource: repo://apps/cli/src/commands/story.ts
  - id: openwiki-source-97029bfc63aaa8f0d97e713c
    resource: repo://apps/cli/src/commands/test.ts
  - id: openwiki-source-69d58f985d20203ea0c2f899
    resource: repo://apps/cli/src/router.ts
  - id: openwiki-source-02a26c76270021edd7d42c0b
    resource: repo://apps/cli/tests/governance.e2e.spec.ts
  - id: openwiki-source-e9f3db93565f2ef43eb5bb8c
    resource: repo://apps/desktop/src/main/storyIpc.ts
  - id: openwiki-source-52f5f270ea69cd6183c25a73
    resource: repo://libs/desktop/services/src/storyService.ts
  - id: openwiki-source-2149c487f4c1d99f96c6406f
    resource: repo://libs/evidence-acceptance-compiler/src/projectSuite.ts
  - id: openwiki-source-ac3751105dbbd11429d0d43d
    resource: repo://libs/evidence-acceptance-compiler/src/types.ts
  - id: openwiki-source-49c62f3ade6c768711f1ac2a
    resource: repo://libs/evidence-acceptance/src/renderers/bruno/brunoRenderer.ts
  - id: openwiki-source-663655f3d75bd883bbbd918e
    resource: repo://libs/evidence-acceptance/src/renderers/bruno/contractIndexProtocol.ts
  - id: openwiki-source-6ba5f007a712040f96721d99
    resource: repo://libs/evidence-acceptance/src/renderers/bruno/contractIndexRenderer.spec.ts
  - id: openwiki-source-36b47eb991c779decb9faa02
    resource: repo://libs/evidence-acceptance/src/renderers/bruno/contractIndexRenderer.ts
  - id: openwiki-source-13c229acad31975e3c8c7715
    resource: repo://libs/evidence-acceptance/src/renderers/suiteRenderer.ts
  - id: openwiki-source-1d03de27b22f1e35cff14582
    resource: repo://libs/evidence-acceptance/src/runner/index.ts
  - id: openwiki-source-2cd6d1a43cf314f889be3189
    resource: repo://libs/evidence-acceptance/src/runner/playwright/configBuilder.ts
  - id: openwiki-source-cec6296407a616e6b1ccf9b9
    resource: repo://libs/evidence-acceptance/src/runner/playwright/flowSteps.ts
  - id: openwiki-source-ba971ada435b384a1d23d2ee
    resource: repo://libs/evidence-acceptance/src/runner/playwright/reportMapper.ts
  - id: openwiki-source-a83268a09f8a2db8e23b1e95
    resource: repo://libs/evidence-acceptance/src/runner/suiteDrift.ts
  - id: openwiki-source-3bf2637afb6a612cd6f62ce5
    resource: repo://libs/evidence-acceptance/src/suite/schema.ts
  - id: openwiki-source-bdcee22ff83fec4b08c699a4
    resource: repo://libs/evidence-acceptance/src/suite/selection.ts
  - id: openwiki-source-0fed0c6d3790dbbccdddb73a
    resource: repo://libs/evidence-delivery-pipeline/src/githubWorkflows.ts
  - id: openwiki-source-94fb0a3c89625e1f241305e8
    resource: repo://libs/evidence-delivery-pipeline/src/renderDeliverables.ts
  - id: openwiki-source-75d0b1c703a6293d8fb6411a
    resource: repo://libs/evidence-delivery-pipeline/src/syncDeliverables.ts
  - id: openwiki-source-6ae112c0484c9c5489334ff5
    resource: repo://libs/evidence-model-core/src/story/flowStoryProjector.ts
  - id: openwiki-source-73daac08e5271319ebdccd2d
    resource: repo://libs/evidence-model-io/src/managedSections.ts
  - id: openwiki-source-7c69eb298e88106dc73939dd
    resource: repo://tools/verify-fulfillment-examples.mjs
generated: { by: "pi", at: "2026-12-08T11:13:44.479Z" }
---

# Evidence CLI and layered HTTP acceptance

Use the `evidence` CLI for workspace initialization, static checks, model inspection and derivation, story projection, delivery export, HTTP testing and contract comparison. Build it with `pnpm exec nx build cli`; install native oasdiff separately for `diff`.

```sh
pnpm evidence check --workspace examples/commodity-rfp --json
pnpm evidence export --workspace examples/commodity-rfp --verify
pnpm evidence test --workspace examples/commodity-rfp --target "$TEST_URL" --json
```

## Export and contract review

The delivery pipeline loads saved workspace config and route selection, compiles acceptance from projected routes, validates OpenAPI and renders managed artifacts before changing disk. Release output uses one split OpenAPI graph plus logical topology. Acceptance v16 is recorded in `evidence-acceptance.json`; Bruno is optional debugging output. `--verify` compares expected bytes without writing or following symlinks. It reports missing, changed and extra files, checks only the managed Evidence block in root agent documents and leaves surrounding text alone. Skipping agent blocks does not skip `.evidence/INDEX.md`. `--watch` syncs a draft, not a release approval.

With Bruno enabled, the workspace index points to the acceptance index manifest and then one endpoint slice. Slice keys and digests locate changes. Each card points to the write and canonical read, causal dependencies, rules and Bruno commands without prescribing an implementation sequence. Reset or isolate the ledger between independent flows. If a prefix does not exercise the canonical read, test it separately. Re-export replaces managed stale collections, while `--no-bruno` preserves and skips them. Folders include `00-smoke`, `10-happy-path`, `20-rule-counterexamples` and `30-derived-neg`.

`evidence story` renders declared stories offline using the same deterministic model projection as desktop playback; explicit narration takes precedence. Offline model facts are not backend results.

## HTTP execution and gates

The compiler separates `smoke`, `happy`, `rule_counterexample`, and `derived_negative`, tracks authored transition and breach coverage, and respects dependency order. The runner reads the exported suite and uses Playwright API projects for the tier barriers (no browser download); smoke failure can bail, and failed ancestors suppress affected descendants. Global CLI runs can preflight with HEAD. `--scope` selects a business context, not a deployment unit. External dependencies can use explicit stub URLs via `--stub-map` or contract stubs from saved output.

With a baseline, regression exercises the selected baseline flows; DoD checks added or semantically changed flows and can be empty when there is no relevant change. Scope, tier, rule and other filters preserve dependency information. `--allow-drift` can lower a contract validation finding but cannot waive business assertions; `--allow-pending` applies only to DoD and does not allow execution errors or unwaived drift. `--write-reports` writes JSON, Markdown and JUnit. An `--as-of` override changes outbound business time rather than recompiling expected assertions.

Generated workspaces can run three managed GitHub workflows: the contract gate (`evidence check`, exact export verification and oasdiff), staged HTTP acceptance, and Schemathesis against published OpenAPI with report artifacts. Repository tutorial verification separately checks read-only artifact currency. See [API projection](../contracts/api-projection.md), [contract diff](../contracts/delivery-routes-and-diff.md), [build](../operations/build-and-package.md) and [testing](../testing/verification-strategy.md).
