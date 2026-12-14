---
type: architecture
title: Native sensors and delivery gates
description: How the Node sensor engine checks a shared model snapshot and how Evidence distinguishes authoring diagnostics from API hand-off readiness.
tags: [sensors, diagnostics, stage-gate, api, desktop]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-14T00:42:48.498Z
sources:
  - id: openwiki-source-6a569b2430203dde1ec18e6b
    resource: repo://apps/desktop/src/renderer/screens/editor/useEditorDiagnostics.ts
  - id: openwiki-source-694f14a9d64dcf9f23bb8a3b
    resource: repo://apps/desktop/src/renderer/state/useSensorsState.ts
  - id: openwiki-source-a27fc3a5c37a02b5a2e16bcd
    resource: repo://libs/desktop/feature-diagnostics/src/ProblemsPanel.tsx
  - id: openwiki-source-9562cc245051b15bca4909e4
    resource: repo://libs/evidence-mcp/src/runtime/inProcessMcpSession.ts
  - id: openwiki-source-af9657a39da75b817ec14cba
    resource: repo://libs/evidence-model-core/src/diagnostics/diagnosticIndex.spec.ts
  - id: openwiki-source-05bd80aa003f94bffd3e3ef4
    resource: repo://libs/evidence-model-core/src/diagnostics/diagnosticIndex.ts
  - id: openwiki-source-3b53c93e2fa3d239eca4ea8a
    resource: repo://libs/evidence-model-core/src/diagnostics/sensorReport.spec.ts
  - id: openwiki-source-b0e375f7daff08ad608bc15f
    resource: repo://libs/evidence-model-core/src/diagnostics/sensorReport.ts
  - id: openwiki-source-9008514a60858ff717f539ab
    resource: repo://libs/evidence-model-core/src/validation/fmCheck.ts
  - id: openwiki-source-4fa503355d9f3a8084bea718
    resource: repo://libs/evidence-model-io/src/adapters/modelRoot.ts
  - id: openwiki-source-316f432e1cc20f642ce23ca6
    resource: repo://libs/evidence-sensors/package.json
  - id: openwiki-source-e12423d7a58654d9825f39d4
    resource: repo://libs/evidence-sensors/src/native/modelSources.ts
  - id: openwiki-source-92171a4c3c39a01ff84ed700
    resource: repo://libs/evidence-sensors/src/native/nativeApiSensor.ts
  - id: openwiki-source-07556c0e011c467fe7093818
    resource: repo://libs/evidence-sensors/src/native/nativeNegativeCoverage.ts
  - id: openwiki-source-01e23b0c2f65d4945b9896ab
    resource: repo://libs/evidence-sensors/src/native/nativeSensors.spec.ts
  - id: openwiki-source-6158767bcaa9474b5a41084f
    resource: repo://libs/evidence-sensors/src/native/nativeSensors.ts
  - id: openwiki-source-8d446b81de4d3bc0c7a2533a
    resource: repo://libs/evidence-sensors/src/native/nativeStageGate.ts
  - id: openwiki-source-fd9aa9cab2d96467e6b67d40
    resource: repo://libs/evidence-sensors/src/sensorsEngine.spec.ts
  - id: openwiki-source-3acd4a9207221c1e731f00a5
    resource: repo://libs/evidence-sensors/src/sensorsEngine.ts
generated: { by: "pi", at: "2026-12-14T00:42:48.498Z" }
---

# Native sensors and delivery gates

`@evidence/sensors` runs Node checks independently of the agent. `@evidence/model-core` owns the shared findings, report aggregation and diagnostic indexes. These checks never write the model and do not replace HTTP acceptance or a business decision.

## Snapshot and findings

All sensors use one source read, including stories. A disk read reflects the managed source bytes in its digest; the FM check can reread the digest to detect concurrent edits. An in-memory document has a stable digest for the run. The FM result and key-data audit use the same lineage. FM errors block; gaps, input changes and advisories are warnings, with advisory codes and targets preserved. An unresolved key-data provider yields a warning at `entity#attribute`; the report emits at most 40 such findings but counts every unresolved item. With none owed it emits `KEY_DATA_RESOLVED`.

Findings carry stable source/code identities, severity and optional explicit model, context or API operation references. Aggregation deduplicates by `issueId` (later value wins) and recounts severity. Ordinary runs have no stage-gate verdict; having no blocking findings is not itself delivery readiness. The readiness flag requires an explicit passing gate, no blocking findings or outstanding key-data decisions, and no uncovered entities or breaking changes when an API summary is present.

The coverage sensor emits informational `audit_negative_coverage` findings for rule- and capability-operation gaps. The full run also checks story complexity and assumptions. For stories it projects readiness with isolated prefixes before supplying compiled examples to API analysis. A non-template story reports `STORY_ACCEPTANCE_FRONTIER` at the first uncompiled step with its own gaps: modeling or example gaps block, other gaps warn. The API sensor counts evidence entities for coverage and checks a supplied baseline with oasdiff: breaking changes are warnings in draft mode and blockers in release mode. With no issues it emits `API_ALIGNED`. If API analysis fails, prior FM, key-data and coverage results survive with a blocking API `SENSOR_UNAVAILABLE` finding instead.

## API stage gate

The engine re-runs release sensors for each API gate. The FM contract requires a valid, validated and unchanged model, consistent and complete scope, no errors or gaps, and coverage of every requested scope. Empty scope fails; a supplied FM report with a different digest also fails. The engine collects blockers and non-network warnings from the API audit and from `STORY_ACCEPTANCE_FRONTIER`, `ASSUMPTION_UNRESOLVED` and `STORY_HARDENING_REQUIRED` and combines their reasons with the FM reasons; routing-network warnings alone do not block hand-off. The desktop MCP adapter projects a failed gate as `passed: false` with a nonzero exit code.

## Desktop and tests

The main-process session tags reports with the captured revision and publishes results only when the snapshot and run are still current. The renderer reads a cached report and subscribes by project; refresh explicitly checks the canvas. For the diagnostic overlay it prefers a manual report matching the live revision, otherwise uses the current persisted artifact result. Loading or failure suppresses node markers. The shared index uses explicit targets or a valid context fallback, deduplicates per target and keeps the highest severity; text mentioning an ID alone does not attach it. The Problems panel supports severity filters and can route coverage suggestions into clarification.

Sensor and core tests cover result severity and deduplication, unavailable API checks, negative coverage, and the fresh release-mode gate with scope and digest checks. Diagnostic index and panel tests cover explicit attachment and navigation. See [FM checks and simulation](../model/checks-and-simulation.md), [key-data lineage](../language/key-data-and-provenance.md) and [CLI governance](../workflows/cli-governance.md).
