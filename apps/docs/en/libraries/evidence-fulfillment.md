---
title: evidence-fulfillment Library
description: Canonical delivery addressing, in-memory fulfillment and scenario replay, What-If hypotheses, and dynamic story drift.
docType: library
nxProjects:
  - evidence-fulfillment
nxTargets:
  - evidence-fulfillment:build
  - evidence-fulfillment:test
  - evidence-fulfillment:typecheck
  - evidence-fulfillment:lint
covers:
  - libs/evidence-fulfillment/src/index.ts
  - libs/evidence-fulfillment/src/delivery/*.ts
  - libs/evidence-fulfillment/src/whatIf/*.ts
---

# `evidence-fulfillment` Library

`@evidence-poc/evidence-fulfillment` uses immutable snapshots and rule primitives from [`evidence-model-core`](/en/libraries/evidence-model-core). It does not depend on the editor session, the filesystem, or a live HTTP endpoint.

| Responsibility                                              | Entry points                                                                                                   |
| ----------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Canonical addressing and field ownership                    | `buildRouteAddresses`, `fieldFor`, `indexStoryRoutes`, `selectStepRoute`, `capabilityRequirements`             |
| Stateful rehearsal with explicit clock and capability ports | `createFulfillmentRuntime`, `createInteractiveScenarioSession`, `evaluateScenario`, `exampleInputs`            |
| Hypotheses and causal replay                                | `buildDeterministicWhatIfTriggers`, `createWhatIfScenario`, `evaluateWhatIfTrigger`, `buildWhatIfFocusContext` |
| Dynamic drift                                               | `detectStoryDrift`, `derivationDiagnostics`                                                                    |

OpenAPI and HAL/HAL-FORMS projection live in [`evidence-api`](/en/libraries/evidence-api); they consume the same route and field addressing as scenario replay and acceptance. Use core's `diffDomainModels` when only structural differences are needed. Neither a successful rehearsal nor a What-If verdict is evidence that a deployed service behaves the same way.

```ts
import { buildRouteAddresses, evaluateScenario } from '@evidence-poc/evidence-fulfillment';
import { createPaymentStory, createProcurementModel } from '@evidence-poc/evidence-model-core/testing';

const model = createProcurementModel();
const story = createPaymentStory();
model.stories.push(story);
const routes = buildRouteAddresses(model);
const steps = evaluateScenario(model, story.id);
```

```sh
pnpm nx run-many -t build,typecheck,lint,test -p evidence-fulfillment
```

See [Stories & What-If Simulation](/en/how-to/story-and-whatif) and [API Projection](/en/architecture/api-projection).
