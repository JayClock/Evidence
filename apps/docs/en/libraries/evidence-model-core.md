---
title: evidence-model-core Library
description: Domain model graph, unified operators and local/external transaction paths, FmCheckReport v6 static gates, universal diagnostic contracts and indices, story replay and projection, What-If simulation, and delivery route/field addressing.
docType: library
nxProjects:
  - evidence-model-core
nxTargets:
  - evidence-model-core:build
  - evidence-model-core:test
  - evidence-model-core:typecheck
  - evidence-model-core:lint
covers:
  - libs/evidence-model-core/src/index.ts
  - libs/evidence-model-core/src/diagnostics/*.ts
  - libs/evidence-model-core/src/testing/modelFixture.ts
---

# `evidence-model-core` Library

`@evidence-poc/evidence-model-core` is the universal in-memory domain engine of Evidence Framework (`layer:domain`, `platform:universal`, `scope:model`). It hosts **the `DomainGraph` index, immutable session & typed operator transactions, scope completeness & lineage gates (`FmCheckReport` v6), universal diagnostic reports and indices (`SensorReport`, `DiagnosticIndex`), story replay and projection, What-If sandboxes, and the canonical source of truth for delivery route and field addressing**.

- **Runtime Boundary**: Pure in-memory TypeScript with zero `node:*` or DOM dependencies (continuously guarded by `purity.spec.ts` via Vite bundling), usable across browsers, Electron renderers, and Node services. Ships verified test fixtures under `@evidence-poc/evidence-model-core/testing`.
- **Source**: [`libs/evidence-model-core`](https://github.com/JayClock/Evidence/tree/main/libs/evidence-model-core) · public exports live at `.` and `./testing`.

### Explicit Non-Goals

To preserve clean boundaries across pipeline layers, this package **deliberately excludes**:

- **Filesystem persistence and workspace discovery**: Never touches `node:fs`; disk I/O belongs to `evidence-model-io` (this package only parses and serializes in-memory `ModelSourceFile[]`).
- **OpenAPI 3.1 emission and hypermedia weaving**: Owned by `evidence-api` (this package supplies base `RouteAddress` and `fieldFor` semantics).
- **HTTP black-box execution and `oasdiff` comparisons**: Owned by `evidence-acceptance`; `evaluateScenario` and `buildFmCheckReport` are strictly offline checks and simulations.
- **Cross-stage native sensors and API stage gates**: Owned by the Node library `evidence-sensors`; this package only owns universal diagnostic contracts, summarization, and indexing, not workspace reads, API projection, or contract comparisons.

## 1. Minimal Runnable Loop

The self-contained example below loads a validated fixture from `@evidence-poc/evidence-model-core/testing`, commits an operator transaction via `createModelSession`, runs a scoped `buildFmCheckReport`, and evaluates the story offline:

```ts
import { buildFmCheckReport, buildRouteAddresses, createModelSession, evaluateScenario, resolveStoryTraces } from '@evidence-poc/evidence-model-core';
import { createPaymentStory, createProcurementModel } from '@evidence-poc/evidence-model-core/testing';

const procurement = createProcurementModel();
const paymentStory = createPaymentStory();
const session = createModelSession({ document: procurement });

// 1) Dispatch a typed operator (records forward/inverse JSON Patches and undo stack)
const { document, transaction } = session.dispatch({
  operator: 'create_story',
  input: { story: paymentStory },
});
console.log('Committed:', transaction?.operator, 'created:', transaction?.createdIds);

// 2) Run static consistency and scope completeness gate (checkVersion = 6)
const contractContextId = 'e0d0675e-06b3-5915-af89-0107287723fe';
const { report } = buildFmCheckReport({
  model: document,
  scopeRefs: [contractContextId],
});
console.log({
  valid: report.valid,
  consistent: report.consistent,
  complete: report.complete,
  humanConfirmation: report.humanConfirmation, // => 'not-asserted-by-machine'
});

// 3) Resolve story traces and replay scenarios offline (zero HTTP calls)
const traces = resolveStoryTraces(document, report);
const evaluation = evaluateScenario(document, traces[0]!.flowId);
console.log(
  'Steps evaluated:',
  evaluation.map((step) => `${step.ref}:${step.status}`),
);

// 4) Derive canonical, deployment-independent delivery routes
const routes = buildRouteAddresses(document);
console.log('Route count:', routes.length);
```

> **Static Gate Boundary**: `buildFmCheckReport` always sets `humanConfirmation: 'not-asserted-by-machine'`. Receiving `valid: true` proves static model consistency and responsibility completeness within the selected scope—it never substitutes for running `evidence test` against a live backend.

## 2. Common Pitfalls (Do / Don't)

| Topic                               | Do                                                                                                                                  | Don't                                                                               | Enforced By / Risk                                    |
| :---------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------- | :---------------------------------------------------- |
| **Mutate via operators**            | Apply changes via `session.dispatch`, `executeOperator`, or `prepareCommittedTransaction` to validate & track undo                  | Mutate `DomainModelDocument` arrays in place or bypass `MODEL_OPERATORS`            | `ModelMutationError`, broken undo history             |
| **Static check vs. runtime**        | Use `buildFmCheckReport` for consistency/scope completeness and `evaluateScenario` for offline story simulation                     | Treat `report.valid === true` or `testExampleCount` as runtime backend acceptance   | `humanConfirmation: 'not-asserted-by-machine'`        |
| **Reuse delivery addressing**       | Derive route paths, field ownership, and step routes via `buildRouteAddresses`, `fieldFor`, and `selectStepRoute`                   | Re-implement URI construction or `derivedByRuleRef`/`timeRole` filtering downstream | Address/field drift between projection and acceptance |
| **Distinguish transaction origins** | Execute UI commands via `session.dispatch`; commit external writes via `prepareCommittedTransaction` and replay them                | Pass a local UI transaction to `applyCommittedTransaction`                          | `transaction.invalidSource`                           |
| **Use testing fixtures**            | Import `createProcurementModel`, `createPaymentStory`, and `createCapabilityModel` from `@evidence-poc/evidence-model-core/testing` | Hand-maintain large raw JSON model fixtures in unit tests                           | Fragile fixtures drifting from schema checks          |

## 3. Core API Quick Reference

All symbols below except the testing fixture subpath are exported from `@evidence-poc/evidence-model-core`:

### 3.1 Graph, Health & Diffs

- **Graph & Topology**: `createDomainGraph` (builds entity/relationship/fulfillment-pair indexes on `DomainGraph`), `deriveContextMapGraph`, `orderContractContexts`, `stableTopologicalOrder`, `compiledDocument` (canonical id-sorted `CompiledModelDocument`).
- **Health & Diffs**: `inspectModelHealth`, `HEALTH_DIMENSIONS` (advisory checks across `fulfillment`, `boundary`, `variation`, `responsibility`), `negativeCoverageGaps`, `diffDomainModels`, `detectStoryDrift`.

### 3.2 Sessions, Transactions & Operators

- **Session State**: `createModelSession` (immutable document, lazy `DomainGraph`, selection, 100-entry undo/redo history, document lock, and `PendingModelReview` staging).
- **Operators & Transactions**: `MODEL_OPERATORS`, `MODEL_OPERATOR_NAMES`, `executeOperator(doc, command)`, `prepareCommittedTransaction(doc, request, source)`, and `ModelMutationError`. A `ModelPatchRequest` carries `operator`, `command`, `rationale`, and `baseline`. The host executes the command on its current document and generates the patches. Use `applyModelPatches` only for previews and replay.
- **Editing**: Use `update_entity` for local entity fields, `create_relationship` and `set_relationship_flow` for relationships, `set_context_roots` and `create_contract_context` for contexts, and `update_model_manifest` for model metadata. `promote_evidence_to_confirmation` retypes a fact in place and migrates its timestamp and references without creating a request.

### 3.3 Static Gates, Lineage & In-Memory Source Files

- **Gates & Traceability**: `buildFmCheckReport` (`FM_CHECK_VERSION = 6`), `completenessFindings`, `analyzeTraceability`, `extractRuleAttributeAccesses`, `derivedTraceability`, `buildKeyDataLedger`, `keyDataEntryOf`.
- **Universal diagnostics (`src/diagnostics/`)**: `SensorReport`, `SensorIssue`, `KeyDataAuditReport`, `StageGateReport`, and `ApiCoverageSummary` are shared report contracts for Node sensors and the renderer. `fmCheckIssues` / `buildSensorReport` consume `FmCheckIssuesInput`, an optional subset of the authoritative v6 `FmCheckReport`; `keyDataSummaryOf`, `stageGateSummaryOf`, and `finalizeSensorReport` summarize findings and gate status. `createDiagnosticIndex` groups diagnostics by explicit entity, relationship, or context references, deduplicating and ranking severities. `indexSensorIssues` groups findings by operation or model target using `sensorOperationKey` and `splitSensorIssueTarget`. All are root exports and do not run disk-backed checks.
- **In-Memory Model Files**: `parseModelSourceFiles`, `serializeDomainModel`, `modelSourcePaths`, `stringifyModelJson`, `MODEL_MANIFEST_PATH`, `MODEL_SOURCE_TREES` (`entities`, `relationships`, `rules`, `stories`).

### 3.4 Story Replay, What-If & Delivery Addressing

- **Stories & What-If**: `resolveStoryTraces`, `resolveStorySteps`, `resolveStoryFixtures`, `resolveStory`, `buildStoryFlowGroups`, `evaluateScenario`, `createFulfillmentRuntime`, `buildDeterministicWhatIfTriggers`, `evaluateWhatIfTrigger`, `createWhatIfScenario`, `whatIfRulesForStep`.
- **Deterministic Story Projection**: `projectModelStories` projects a selected flow or all flows from a model, with strict validation for the CLI and draft mode for the editor. `projectStoryFacts` turns a resolved trace into a `BusinessStoryProjection` with scenes, document cards, and recorded narration. `storyRoleLabel` and `describeStoryExpectation` provide consistent wording for roles and expectations.
- **What-If Context**: `buildWhatIfFocusContext` rebuilds the selected fulfillment request's context from the current model, including rules, contract facts, and the hypothesis and verdict when a trigger is selected. Import the projection and context APIs from this package's root; `evidence-agent` no longer exports them.
- **Delivery Addressing**: `buildRouteAddresses` (canonical deployment-independent `RouteAddress[]`), `indexStoryRoutes`, `selectStepRoute`, `fieldFor` (`caller`, `derived`, `service-time`, `service-id`, `service-value`), `createSegmentAllocator`, `createEntitySegmentAllocator`, `pluralSegmentOf`, `rawSegmentOf`.

### 3.5 Test Fixtures (`@evidence-poc/evidence-model-core/testing`)

- **`createProcurementModel()`**: Complete contract context fixture verified by `strictValidateDomainModel`.
- **`createPaymentStory()`**: Standard three-step fulfillment story paired with the procurement fixture.
- **`createCapabilityModel()`**: Extended procurement model adding `role.pricing` capabilities and `capability-output` attribute provenance.

## 4. Common Errors & Troubleshooting

| Error / Code                                                     | Typical Cause                                                                                              | How to Fix                                                                                         |
| :--------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------- |
| `ModelMutationError` (`transaction.invalidSource`)               | Passing a non-external transaction into `applyCommittedTransaction`                                        | Use `session.dispatch` for local commands and replay only `'agent'`/`'mcp'` transactions           |
| `ModelMutationError` (`operator.rejected` / `entity.referenced`) | Deleting an entity still referenced by stories/rules/edges, or violating an operator guard                 | Pass `cascade: true` when supported, or unlink dependent stories/edges first                       |
| Stale baseline in `prepareCommittedTransaction`                  | The model changed between reading it and submitting the command                                            | Read the current document, review the intended change, then resubmit with its baseline             |
| `ScopeSelectionError` / `completenessGaps`                       | Selected `scopeRefs` context missing, or missing `rootRefs`, distinct party roles, or field sources        | Add contract `rootRefs`, two distinct `role.party` owners, `responsibleRoleRef`, and field sources |
| `analyzeTraceability` errors                                     | Direct dot access on a `many` binding, unmodeled attribute read, or cyclic derivation rules                | Iterate lists with CEL macros, break rule cycles, and check attribute names                        |
| `detectStoryDrift` reports `missing_anchor_parameter` etc.       | Model `anchorRef`, required inputs, or references changed without updating story `values`/`pathParameters` | Rename via `rename_entity` and update story step values/seed bindings                              |

## 5. Development & Verification Commands

```sh
pnpm nx build evidence-model-core
pnpm nx test evidence-model-core
pnpm nx typecheck evidence-model-core
pnpm nx lint evidence-model-core
```

## Related Reading

- [Module 2: Model Building, CEL & Static Gates](/en/architecture/model-and-derivation) — how `DomainGraph`, unified operator transactions, and `FmCheckReport` fit together.
- [Stories & What-If Simulation](/en/how-to/story-and-whatif) — step-by-step story playback and breach simulation workflows.
- [Validation Codes & Stage Gates](/en/reference/diagnostics) — full reference for traceability, scope completeness, and advisory codes.
