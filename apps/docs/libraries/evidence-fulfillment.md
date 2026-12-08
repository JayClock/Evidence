---
title: evidence-fulfillment 履约推演库
description: 规范交付寻址、内存履约与情景回放、What-If 假设及动态故事漂移。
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

# `evidence-fulfillment` 履约推演库

`@evidence-poc/evidence-fulfillment` 使用 [`evidence-model-core`](/libraries/evidence-model-core) 的模型快照与规则原语，不依赖编辑会话、文件系统或在线 HTTP 服务。

| 职责                           | 入口                                                                                                           |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| 规范寻址和字段归属             | `buildRouteAddresses`、`fieldFor`、`indexStoryRoutes`、`selectStepRoute`、`capabilityRequirements`             |
| 带显式时钟与能力端口的履约回放 | `createFulfillmentRuntime`、`createInteractiveScenarioSession`、`evaluateScenario`、`exampleInputs`            |
| 假设与因果回放                 | `buildDeterministicWhatIfTriggers`、`createWhatIfScenario`、`evaluateWhatIfTrigger`、`buildWhatIfFocusContext` |
| 动态漂移                       | `detectStoryDrift`、`derivationDiagnostics`                                                                    |

OpenAPI 与 HAL/HAL-FORMS 投影由 [`evidence-api`](/libraries/evidence-api) 负责，与情景回放和验收共用同一套路由和字段寻址。只比较模型结构时，使用内核的 `diffDomainModels`。推演成功或得出 What-If 结论都不能证明已部署的服务具有同样的行为。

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

另见 [故事与 What-If 推演](/how-to/story-and-whatif) 与 [API 投影](/architecture/api-projection)。
