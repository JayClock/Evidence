---
title: evidence-model-core 领域引擎库
description: 履约模型图谱、统一算子与双写入路径事务同步、FmCheckReport v6 静态门禁、通用诊断报告与索引、故事回放与投影、What-If 推演，以及交付路由与字段归属寻址。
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

# `evidence-model-core` 领域引擎库

`@evidence-poc/evidence-model-core` 是 Evidence Framework 的纯内存领域引擎核心（`layer:domain`、`platform:universal`、`scope:model`），承载**领域图谱（`DomainGraph`）、不可变会话与原子算子事务、作用域完备性与血缘门禁（`FmCheckReport` v6）、通用诊断报告与索引（`SensorReport`、`DiagnosticIndex`）、故事回放与投影、What-If 沙箱，以及交付 URI / 字段归属的单一寻址真源**。

- **运行环境**：纯内存、零 `node:*` / DOM 依赖（由 `purity.spec.ts` 在 Vite 打包测试中持续守卫），浏览器、Electron 渲染进程与 Node 服务端通用；额外提供测试夹具子路径 `@evidence-poc/evidence-model-core/testing`。
- **源码位置**：[`libs/evidence-model-core`](https://github.com/JayClock/Evidence/tree/main/libs/evidence-model-core) · 公开入口为 `@evidence-poc/evidence-model-core` 与 `@evidence-poc/evidence-model-core/testing`。

### 明确非目标（Non-Goals）

为确保通用引擎与上下游职责清晰解耦，本包**刻意不包含**以下能力：

- **磁盘读写与工作区发现**：不接触 `node:fs`，`.evidence/` 磁盘持久化归属 `evidence-model-io`（本包仅处理内存 `ModelSourceFile[]` 编解码）。
- **OpenAPI 3.1 文档生成与超媒体格式编织**：归属 `evidence-api`（本包仅提供基础 `RouteAddress` 与 `fieldFor` 归属语义）。
- **HTTP 黑盒验收执行与原生 `oasdiff` 比对**：归属 `evidence-acceptance`；本包的 `evaluateScenario` 与 `buildFmCheckReport` 仅做离线推演与静态检查。
- **跨阶段原生传感器与 API 阶段门禁**：归属 Node 库 `evidence-sensors`；本包仅提供通用诊断报告、汇总与索引，不负责读取工作区、运行 API 投影或执行契约比对。

## 1. 最小可运行闭环

下面的自包含示例展示了如何用 `@evidence-poc/evidence-model-core/testing` 获取标准采购模型夹具，通过 `createModelSession` 提交算子事务，随后运行带作用域的 `buildFmCheckReport` 并离线回放业务故事：

```ts
import { buildFmCheckReport, buildRouteAddresses, createModelSession, evaluateScenario, resolveStoryTraces } from '@evidence-poc/evidence-model-core';
import { createPaymentStory, createProcurementModel } from '@evidence-poc/evidence-model-core/testing';

const procurement = createProcurementModel();
const paymentStory = createPaymentStory();
const session = createModelSession({ document: procurement });

// 1) 通过类型化算子原子提交变更（自动生成正/反 JSON Patch 与撤销历史）
const { document, transaction } = session.dispatch({
  operator: 'create_story',
  input: { story: paymentStory },
});
console.log('Committed:', transaction?.operator, 'created:', transaction?.createdIds);

// 2) 运行静态一致性与作用域完备性门禁（checkVersion = 6）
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

// 3) 离线解析故事轨迹并执行瞬态场景推演（不发起 HTTP 请求）
const traces = resolveStoryTraces(document, report);
const evaluation = evaluateScenario(document, traces[0]!.flowId);
console.log(
  'Steps evaluated:',
  evaluation.map((step) => `${step.ref}:${step.status}`),
);

// 4) 派生与部署位置无关的规范交付路由地址
const routes = buildRouteAddresses(document);
console.log('Route count:', routes.length);
```

> **静态门禁边界**：`buildFmCheckReport` 的 `humanConfirmation` 固定为 `'not-asserted-by-machine'`；`valid: true` 仅证明模型在静态约束与指定上下文责任范围上自洽，绝不能替代针对真实后端服务的 `evidence test` 黑盒验收。

## 2. 常见误用对比（Do / Don't）

领域引擎以事务不变量和单一寻址真源为核心设计原则。下面 5 组对比总结了最容易踩坑的使用边界：

| 主题                 | 推荐写法（Do）                                                                                     | 避免写法（Don't）                                                              | 对应约束 / 报错                                |
| :------------------- | :------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------- | :--------------------------------------------- |
| **通过算子修改模型** | 使用 `session.dispatch`、`executeOperator` 或 `prepareCommittedTransaction` 原子校验并生成逆向补丁 | 直接原地修改 `DomainModelDocument` 数组或绕过 `MODEL_OPERATORS` 强改规则/属性  | `ModelMutationError`                           |
| **区分静态与运行时** | 用 `buildFmCheckReport` 检查一致性与作用域完备性，用 `evaluateScenario` 离线验证故事步骤           | 把 `report.valid === true` 或 `testExampleCount` 当成后端已通过运行时验收      | `humanConfirmation: 'not-asserted-by-machine'` |
| **复用交付寻址真源** | 通过 `buildRouteAddresses`、`selectStepRoute` 与 `fieldFor` 计算接口路径、请求字段归属与分支路由   | 在下游自行拼接 URI 路径或重复手写 `derivedByRuleRef` / `timeRole` 字段过滤逻辑 | 下游契约与验收地址失配                         |
| **区分事务来源**     | UI 通过 `session.dispatch` 执行算子；外部写入通过 `prepareCommittedTransaction` 提交并回放         | 将本地 UI 事务传给 `applyCommittedTransaction`                                 | `transaction.invalidSource`                    |
| **夹具走测试子路径** | 在单测中从 `@evidence-poc/evidence-model-core/testing` 导入 `createProcurementModel` 等受检夹具    | 手写上百行大段裸 JSON 夹具，在 Schema 演进时大面积漂移失效                     | 夹具与静态校验脱节                             |

## 3. 核心 API 速查

以下入口除测试夹具子路径外，均从根入口 `@evidence-poc/evidence-model-core` 导出：

### 3.1 图谱、健康度与差异

- **图谱与拓扑**：`createDomainGraph`（构建实体/关系/履约对索引 `DomainGraph`）、`deriveContextMapGraph`、`orderContractContexts`、`stableTopologicalOrder`、`compiledDocument`（按 ID 稳定排序输出 `CompiledModelDocument`）。
- **体检与差异**：`inspectModelHealth`、`HEALTH_DIMENSIONS`（`fulfillment`、`boundary`、`variation`、`responsibility` 非阻断体检）、`negativeCoverageGaps`、`diffDomainModels`（对象、属性与关键数据台账结构化 diff）、`detectStoryDrift`（识别模型变更引发的故事步骤/参数漂移）。

### 3.2 会话、事务与算子

- **会话管理**：`createModelSession`（维护不可变文档、惰性 `DomainGraph`、选中态、100 步正/反补丁历史、写锁与待审阅暂存 `PendingModelReview`）。
- **算子执行与外部事务**：`MODEL_OPERATORS`、`MODEL_OPERATOR_NAMES`、`executeOperator(doc, command)`、`prepareCommittedTransaction(doc, request, source)`、`ModelMutationError`。`ModelPatchRequest` 包含 `operator`、`command`、`rationale`、`baseline`。宿主在当前文档上执行算子并生成补丁，`applyModelPatches` 仅用于试算和重放。
- **局部编辑**：用 `update_entity` 修改实体字段，`create_relationship`、`set_relationship_flow` 管理关系，`set_context_roots`、`create_contract_context` 管理上下文，`update_model_manifest` 更新模型资料。`promote_evidence_to_confirmation` 保留凭证 ID，迁移时标及其引用，不创建请求。

### 3.3 静态门禁、血缘与内存源文件

- **门禁与血缘**：`buildFmCheckReport`（`FM_CHECK_VERSION = 6`）、`completenessFindings`、`analyzeTraceability`、`extractRuleAttributeAccesses`、`derivedTraceability`、`buildKeyDataLedger`、`keyDataEntryOf`。
- **通用诊断（`src/diagnostics/`）**：`SensorReport`、`SensorIssue`、`KeyDataAuditReport`、`StageGateReport` 与 `ApiCoverageSummary` 是 Node 传感器和渲染器共用的报告契约。`fmCheckIssues` / `buildSensorReport` 消费权威 `FmCheckReport` v6 的可选字段子集 `FmCheckIssuesInput`，`keyDataSummaryOf`、`stageGateSummaryOf` 与 `finalizeSensorReport` 汇总诊断和门禁状态。`createDiagnosticIndex` 按显式实体、关系或上下文引用聚合诊断、去重并排列严重度；`indexSensorIssues` 通过 `sensorOperationKey` 和 `splitSensorIssueTarget` 按操作或模型对象索引。均从根入口导出，不执行磁盘检查。
- **内存源文件编解码**：`parseModelSourceFiles`、`serializeDomainModel`、`modelSourcePaths`、`stringifyModelJson`、`MODEL_MANIFEST_PATH`、`MODEL_SOURCE_TREES`（`entities` / `relationships` / `rules` / `stories`）。

### 3.4 故事回放、What-If 与交付寻址

- **故事与 What-If 推演**：`resolveStoryTraces`、`resolveStorySteps`、`resolveStoryFixtures`、`resolveStory`、`buildStoryFlowGroups`、`evaluateScenario`、`createFulfillmentRuntime`、`buildDeterministicWhatIfTriggers`、`evaluateWhatIfTrigger`、`createWhatIfScenario`、`whatIfRulesForStep`。
- **确定性故事投影**：`projectModelStories` 从模型选择或投影全部故事流，支持 CLI 的严格检查与编辑器的草稿模式；`projectStoryFacts` 将单条已解析轨迹转为 `BusinessStoryProjection`，包含场景、单据卡片及已记录的旁白。`storyRoleLabel` 与 `describeStoryExpectation` 为消费者提供统一的角色与预期文案。
- **What-If 上下文**：`buildWhatIfFocusContext` 从当前模型重建选定履约请求的推演上下文，包含规则、合同事实，以及选定触发器时的假设和判定。投影和上下文均从本包根入口导入，`evidence-agent` 不再导出这些 API。
- **交付寻址与字段归属**：`buildRouteAddresses`（生成与部署边界解耦的规范 `RouteAddress`）、`indexStoryRoutes`、`selectStepRoute`、`fieldFor`（判定 `caller` / `derived` / `service-time` / `service-id` / `service-value`）、`createSegmentAllocator`、`createEntitySegmentAllocator`、`pluralSegmentOf`、`rawSegmentOf`。

### 3.5 测试夹具（子路径 `@evidence-poc/evidence-model-core/testing`）

- **`createProcurementModel()`**：返回完整且通过 `strictValidateDomainModel` 校验的采购合同上下文模型。
- **`createPaymentStory()`**：返回与采购模型配套的标准三步履约故事。
- **`createCapabilityModel()`**：返回挂载了 `role.pricing` 边界能力与 `capability-output` 来源属性的扩展采购模型。

## 4. 常见错误与诊断排查表

| 错误类 / 错误码前缀                                               | 典型触发原因                                                                                  | 修复方向                                                                     |
| :---------------------------------------------------------------- | :-------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------- |
| `ModelMutationError`（`transaction.invalidSource`）               | 向 `applyCommittedTransaction` 传入非 `'agent'`/`'mcp'` 事务                                  | 本地操作使用 `session.dispatch`，仅通过外部事务入口回放外部写入              |
| `ModelMutationError`（`operator.rejected` / `entity.referenced`） | 试图删除仍被关系、规则或故事引用的对象，或算子前置守卫不满足                                  | 显式传 `cascade: true` 清理可级联依赖，或先解除故事与引用关系                |
| `prepareCommittedTransaction` 拒绝过期基线                        | 读取模型后、提交命令前文档已变化                                                              | 重新读取当前文档，核对要执行的变更，再携带新基线提交                         |
| `ScopeSelectionError` / `completenessGaps` 阻塞                   | `scopeRefs` 目标上下文不存在，或所选上下文缺失 `rootRefs`、双角色或关键数据来源               | 补齐合同 `rootRefs`、两个不同 `role.party`、凭证 `responsibleRoleRef` 与来源 |
| `analyzeTraceability` 报错                                        | CEL 集合绑定未使用宏遍历、读取了未建模属性，或派生规则构成循环依赖                            | 用 `all`/`exists` 遍历列表，消除循环派生并核对属性名                         |
| `detectStoryDrift` 报 `missing_anchor_parameter` 等               | 改了模型 `anchorRef` / 必填字段 / 引用关系后，故事步骤未同步更新 `values` 或 `pathParameters` | 优先用 `rename_entity` 改键，并按漂移报告补齐故事步骤字段或种子绑定          |

## 5. 开发与验证命令

```sh
pnpm nx build evidence-model-core
pnpm nx test evidence-model-core
pnpm nx typecheck evidence-model-core
pnpm nx lint evidence-model-core
```

## 延伸阅读

- [模块二：模型构建、CEL 派生与静态门禁](/architecture/model-and-derivation) — 了解 `DomainGraph`、统一算子事务与 `FmCheckReport` 的架构位置。
- [播放业务故事与推演 What-If 异常分支](/how-to/story-and-whatif) — 在工作台与 CLI 中实践故事回放与违约推演。
- [校验错误码与阶段门禁排查手册](/reference/diagnostics) — 检索完整的追溯、作用域完备性与体检建议代码。
