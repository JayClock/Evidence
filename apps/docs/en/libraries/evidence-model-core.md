---
title: evidence-model-core Library
description: Read-only domain graph, FM check v6, key-data lineage, diagnostics, static story projection, and in-memory model files.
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

`@evidence-poc/evidence-model-core` is the read-only domain kernel. It reads a model snapshot in memory, with no Node built-ins or DOM dependencies. Browsers, Electron renderers, and Node tools all use the same API. Its runtime dependencies are `evidence-schema`, `evidence-cel`, and `tslib`.

| Responsibility           | Entry points                                                                                                                                                    |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Graph and structure      | `createDomainGraph`, `relationshipCapabilities`, `responsibleRoleOptions`, `capabilityBindingsOf`, `compiledDocument`, `diffDomainModels`                       |
| Static gates and lineage | `buildFmCheckReport`, `completenessFindings`, `analyzeTraceability`, `buildKeyDataLedger`, `inspectModelHealth`                                                 |
| Diagnostics              | `SensorReport`, `SensorIssue`, `DiagnosticIndex`, `buildSensorReport`, `createDiagnosticIndex`, `indexSensorIssues`                                             |
| Static story projection  | `resolveStoryTraces`, `resolveStorySteps`, `resolveStoryFixtures`, `projectModelStories`, `projectStoryFacts`, `whatIfRulesForStep`, `collectBlockedStorySteps` |
| Rule and step primitives | `executeRule`, `matchesRuleBinding`, `resolveRuleBindings`, `deriveValues`, `storyStepInstanceId`                                                               |
| In-memory file codec     | `parseModelSourceFiles`, `serializeDomainModel`, `modelSourcePaths`                                                                                             |

`createDiagnosticIndex` groups and ranks findings by explicit model references. `indexSensorIssues` also supports lookup by API operation. Running native sensors is a separate Node responsibility (`evidence-sensors`), as is reading or writing workspace files (`evidence-model-io`). Neither is needed to inspect an in-memory snapshot.

## Run a static check and project a story

```ts
import { buildFmCheckReport, projectStoryFacts, resolveStoryTraces } from '@evidence-poc/evidence-model-core';
import { createPaymentStory, createProcurementModel } from '@evidence-poc/evidence-model-core/testing';

const model = createProcurementModel();
model.stories.push(createPaymentStory()); // Set up a test fixture, not an editor write.
const { report } = buildFmCheckReport({ model });
const stories = resolveStoryTraces(model, report).map((trace) => projectStoryFacts(trace, model));
console.log(report.consistent, report.complete, stories.length);
```

Without a scope, `complete` is `null`. `testExampleCount` counts declared story steps, not executed tests, and `humanConfirmation` is always `not-asserted-by-machine`. Neither static checks nor story projection replace HTTP acceptance against a real service.

## Where to import moved APIs

- Edit state, typed operations, transactions, and selection from [`evidence-model-session`](/en/libraries/evidence-model-session).
- Canonical route addresses, scenario replay, dynamic What-If, and story drift from [`evidence-fulfillment`](/en/libraries/evidence-fulfillment).
- CEL analysis, compilation, and example evaluation from [`evidence-cel`](/en/libraries/evidence-cel).

There are no compatibility re-exports for these APIs. The `/testing` subpath still exposes `createProcurementModel`, `createPaymentStory`, and `createCapabilityModel`.

```sh
pnpm nx run-many -t build,typecheck,lint,test -p evidence-model-core
```

See [Model Building, CEL & Static Gates](/en/architecture/model-and-derivation) and [Validation Codes & Stage Gates](/en/reference/diagnostics).
