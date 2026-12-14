---
type: architecture
title: Static checks, CEL and model rehearsal
description: How the FM check, scope completeness, deterministic CEL evaluation, story replay and What-If differ from HTTP acceptance.
tags: [model, fm-check, cel, simulation, what-if, acceptance]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-14T00:57:49.838Z
sources:
  - id: openwiki-source-52a825b501b0001cef1b2ecc
    resource: repo://apps/cli/src/commands/check.ts
  - id: openwiki-source-64a2b18876b184e07c424672
    resource: repo://apps/cli/src/commands/model.ts
  - id: openwiki-source-69d58f985d20203ea0c2f899
    resource: repo://apps/cli/src/router.ts
  - id: openwiki-source-694f14a9d64dcf9f23bb8a3b
    resource: repo://apps/desktop/src/renderer/state/useSensorsState.ts
  - id: openwiki-source-245f4a200cbde2a0d89ec4b6
    resource: repo://libs/desktop/feature-story/src/state/useStoryPlayback.ts
  - id: openwiki-source-328c614bffde722fa42535e8
    resource: repo://libs/desktop/services/src/artifactPipelineService.ts
  - id: openwiki-source-b204e8e3f9acde657a4f110f
    resource: repo://libs/desktop/services/src/desktopMcpSession.ts
  - id: openwiki-source-e3dc1e37e05da126ce2513f8
    resource: repo://libs/evidence-cel/src/engine/exampleEvaluator.ts
  - id: openwiki-source-72fcf3ae8a9f74ca441bbc13
    resource: repo://libs/evidence-cel/src/values/codec.ts
  - id: openwiki-source-59ccb45c10b28a0260d835c3
    resource: repo://libs/evidence-cel/src/values/validate.ts
  - id: openwiki-source-94fb0a3c89625e1f241305e8
    resource: repo://libs/evidence-delivery-pipeline/src/renderDeliverables.ts
  - id: openwiki-source-ef9eb8614b11eeb6bf6b614c
    resource: repo://libs/evidence-fulfillment/src/diff/storyDrift.ts
  - id: openwiki-source-17153f1ea11396e17b8f5f3b
    resource: repo://libs/evidence-fulfillment/src/whatIf/whatIfScenario.ts
  - id: openwiki-source-b0e375f7daff08ad608bc15f
    resource: repo://libs/evidence-model-core/src/diagnostics/sensorReport.ts
  - id: openwiki-source-19b3de0775a5ae935ea75256
    resource: repo://libs/evidence-model-core/src/trace/journeyPreview.ts
  - id: openwiki-source-f201ffc0ff01adb8f2133181
    resource: repo://libs/evidence-model-core/src/trace/storyResolver.ts
  - id: openwiki-source-9008514a60858ff717f539ab
    resource: repo://libs/evidence-model-core/src/validation/fmCheck.ts
  - id: openwiki-source-f1f4a36fd7c708ebe345d142
    resource: repo://libs/evidence-model-core/src/validation/lintRules.ts
  - id: openwiki-source-9d87ff3d6529a4d3a8c0cb5c
    resource: repo://libs/evidence-model-core/src/validation/scope/completeness.ts
  - id: openwiki-source-6cb2575ba15d61a5ab346399
    resource: repo://libs/evidence-model-core/src/validation/scope/scopeSelection.ts
  - id: openwiki-source-8b53e11e448e84683dfc92bb
    resource: repo://libs/evidence-schema/src/model/entity.ts
  - id: openwiki-source-b109ceafd293e4c90505ff09
    resource: repo://libs/evidence-schema/src/validation/validateEvidenceGraph.ts
  - id: openwiki-source-3acd4a9207221c1e731f00a5
    resource: repo://libs/evidence-sensors/src/sensorsEngine.ts
generated: { by: "pi", at: "2026-12-14T00:57:49.838Z" }
---

# Static checks, CEL and model rehearsal

The FM report is static evidence, not a signature or an HTTP result. `buildFmCheckReport` gathers source errors, strict model issues, story business-evidence errors, traceability and scope findings. A different ending digest sets `inputChanged` and makes the run inconsistent. Without a scope, `complete` is null even when whole-model gaps are listed; with one it requires consistency and no gaps. `valid` requires no errors and `complete !== false`. Advisories are separate, and `testExampleCount` counts declared story steps rather than executed examples.

## Scope and downstream evidence

Scope selection uses distinct independent Context IDs, not partial slices. It follows structural and rule dependencies without pulling in unrelated contracts just because they share a party. `completenessGaps` asks a narrow question: does each contract context contain a fulfillment request? A structurally sound draft can still owe that obligation. Mandatory evidence times, responsibility roles and confirmation chains are [schema constraints](../language/fm-dsl.md), not deferred scope gaps. Downstream gates check report consistency, coverage and the current digest.

Run `evidence check --scope <id> --json` for the shared report; repeat the scope option as needed. `evidence compile` and `evidence lineage` write derived artifacts only when the model is valid. Desktop disk artifacts run checks on saved revisions; manual refresh can inspect the current canvas. FM errors become blockers and scope gaps, input drift and advisories become warnings in the aggregated sensor report.

## Deterministic CEL and story inputs

The CEL adapter compiles native ASTs and respects lexical macro scope; no string search is used for identifier discovery. int64 and uint64 values use exact representations: safe values can round-trip as JSON numbers, larger valid values as decimal strings. `evaluateRuleOnExample` runs typed bindings at an explicit RFC 3339 `asOf`, validates the result and uses neither a wall clock nor filesystem I/O. It is an oracle for expectations, not an HTTP server simulator.

The story resolver brings together the explicit fork prefix, prerequisites and Domain fixtures and assigns stable identities to resolved steps. Journey preview checks the current step and available prefix facts in memory; unknown bindings are not a passing result. The acceptance compiler separately binds story facts and rule counterexamples to real HTTP steps and adds derived defenses. The Node runner then tests the backend.

## What-If and drift

`@evidence/fulfillment` evaluates What-If without writing. Hypotheses can override inputs or downstream evidence, omit proofs and set business times; the result describes request state and completion gaps. The desktop selects a trigger based on the current story and only authorizes a branch write after an explicit modeling turn, validating the fork anchor and time in the main-process session. `detectStoryDrift` separately reports static errors, derivation changes, newly missing inputs, path changes and deleted dependencies against authored steps.

See [FM schema](../language/fm-dsl.md), [native sensors](../agents/sensor-orchestration.md) and [CLI governance](../workflows/cli-governance.md).
