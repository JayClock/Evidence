---
title: evidence-model-core 只读领域内核
description: 只读领域图谱、FM 检查 v6、关键数据血缘、诊断、静态故事投影与模型文件内存编解码。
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

# `evidence-model-core` 只读领域内核

`@evidence-poc/evidence-model-core` 在内存中读取模型快照，不依赖 Node 内置模块或 DOM，可供浏览器、Electron 渲染进程和 Node 工具使用。运行时只依赖 `evidence-schema`、`evidence-cel` 和 `tslib`。

| 职责           | 入口                                                                                                                                                            |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 图谱与结构差异 | `createDomainGraph`、`relationshipCapabilities`、`responsibleRoleOptions`、`capabilityBindingsOf`、`compiledDocument`、`diffDomainModels`                       |
| 静态门禁与血缘 | `buildFmCheckReport`、`completenessFindings`、`analyzeTraceability`、`buildKeyDataLedger`、`inspectModelHealth`                                                 |
| 通用诊断       | `SensorReport`、`SensorIssue`、`DiagnosticIndex`、`buildSensorReport`、`createDiagnosticIndex`、`indexSensorIssues`                                             |
| 静态故事投影   | `resolveStoryTraces`、`resolveStorySteps`、`resolveStoryFixtures`、`projectModelStories`、`projectStoryFacts`、`whatIfRulesForStep`、`collectBlockedStorySteps` |
| 规则与步骤原语 | `executeRule`、`matchesRuleBinding`、`resolveRuleBindings`、`deriveValues`、`storyStepInstanceId`                                                               |
| 内存文件编解码 | `parseModelSourceFiles`、`serializeDomainModel`、`modelSourcePaths`                                                                                             |

`createDiagnosticIndex` 按显式模型引用分组并排序诊断，`indexSensorIssues` 也支持按 API 操作查找。运行原生传感器由 Node 库 `evidence-sensors` 负责，磁盘读写与工作区发现由 `evidence-model-io` 负责。检查内存快照不需要引入这两个包。

## 静态检查与故事投影

```ts
import { buildFmCheckReport, projectStoryFacts, resolveStoryTraces } from '@evidence-poc/evidence-model-core';
import { createPaymentStory, createProcurementModel } from '@evidence-poc/evidence-model-core/testing';

const model = createProcurementModel();
model.stories.push(createPaymentStory()); // 构造测试夹具，不是编辑器写入。
const { report } = buildFmCheckReport({ model });
const stories = resolveStoryTraces(model, report).map((trace) => projectStoryFacts(trace, model));
console.log(report.consistent, report.complete, stories.length);
```

未指定作用域时，`complete` 为 `null`；`testExampleCount` 统计声明的故事步骤而非执行次数，`humanConfirmation` 始终为 `not-asserted-by-machine`。静态检查和故事投影都不能代替对真实服务的 HTTP 验收。

## 已迁移 API 的导入位置

- 编辑状态、类型化算子、事务与选区从 [`evidence-model-session`](/libraries/evidence-model-session) 导入。
- 规范路由寻址、情景回放、动态 What-If 与故事漂移从 [`evidence-fulfillment`](/libraries/evidence-fulfillment) 导入。
- CEL 分析、编译与样例求值从 [`evidence-cel`](/libraries/evidence-cel) 导入。

上述 API 不保留旧入口重导出。`/testing` 子路径仍提供 `createProcurementModel`、`createPaymentStory` 和 `createCapabilityModel` 等夹具。

```sh
pnpm nx run-many -t build,typecheck,lint,test -p evidence-model-core
```

另见 [模型构建、CEL 与静态门禁](/architecture/model-and-derivation) 与 [诊断与阶段门禁](/reference/diagnostics)。
