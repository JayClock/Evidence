---
title: evidence-api 交付与 OpenAPI 投影库
description: 领域模型向交付路由、逻辑上下文拓扑、HAL 超媒体网络与零私有扩展 OpenAPI 3.1 的确定性投影与发布同步。
docType: library
nxProjects:
  - evidence-api
nxTargets:
  - evidence-api:build
  - evidence-api:test
  - evidence-api:typecheck
  - evidence-api:lint
  - evidence-api:export-openapi
covers:
  - libs/evidence-api/src/index.ts
  - libs/evidence-api/src/delivery.ts
  - libs/evidence-api/src/testing/index.ts
---

# `evidence-api` 交付与 OpenAPI 投影库

`@evidence/api` 是 Evidence 的 API 投影与交付契约库（`layer:projection`、`platform:node`、`surface:browser-safe`、`scope:api`），负责将 `DomainModelDocument` 确定性投影为**去上下文化前缀的业务路由、逻辑上下文拓扑、`HAL` 超媒体迁移网、零私有扩展 OpenAPI 3.1 文档，以及单点契约文件树**。

- **运行环境与子路径**：根入口 `@evidence/api` 包含 Node 文件加载、交付同步与已发布契约读取；浏览器和 Electron 渲染进程必须导入标记为 `surface:browser-safe` 的纯内存子入口 `@evidence/api/delivery`；跨库测试夹具由 `@evidence/api/testing` 提供。
- **源码位置**：[`libs/evidence-api`](https://github.com/JayClock/Evidence/tree/main/libs/evidence-api) · 公开导出路径为 `.`、`./delivery` 与 `./testing`。

### 明确非目标（Non-Goals）

为保证投影层单向依赖模型层而不掺入运行时执行细节，本包**刻意不包含**以下能力：

- **HTTP 黑盒验收、Bruno 渲染与原生 `oasdiff`**：归属 `evidence-acceptance`，`evidence-api` 禁止依赖验收运行时或 `@usebruno/lang`。
- **业务服务实现代码生成**：本包发布 OpenAPI 3.1 与逻辑拓扑，不生成服务实现。
- **浏览器端磁盘读写**：`loadModel`、`writeDelivery` 与 `readPublishedContract` 仅限 Node 宿主/CLI 使用；渲染端只允许导入 `./delivery`。

## 1. 构建与同步契约

独立消费者可将一套契约写入专用目录；出现阻断时只更新状态并保留上次有效契约。生成工作区的 OpenAPI 与验收产物请使用 `evidence export`。

```ts
import { assertOpenApiContract, buildDelivery, planDelivery, splitOpenApiContract, writeDelivery } from '@evidence/api';
import { openWorkspace, readModelRoot } from '@evidence/model-io';
import { resolve } from 'node:path';

const workspace = openWorkspace(process.cwd());
const { document, issues } = await readModelRoot(workspace.model);
if (issues.length) throw new Error(JSON.stringify(issues));
const snapshot = buildDelivery(document);
await assertOpenApiContract(splitOpenApiContract(snapshot.openapi).files);
const plan = await planDelivery(document);
await writeDelivery(resolve('contract-output'), plan, workspace.model);
```

> **请求体不可篡改契约**：`buildDelivery` / `buildProjection` 会依据 `fieldFor` 自动从 `POST` 请求体剥离所有 `derived`（CEL 派生）、`service-time`（业务时标）与 `service-id`/`service-value` 字段，并在请求 Schema 设置 `additionalProperties: false`；响应体中对应字段标记为 `readOnly: true`。

## 2. 常见误用对比（Do / Don't）

| 主题                        | 推荐写法（Do）                                                                                    | 避免写法（Don't）                                                                 | 对应守卫 / 报错                                     |
| :-------------------------- | :------------------------------------------------------------------------------------------------ | :-------------------------------------------------------------------------------- | :-------------------------------------------------- |
| **零扩展 OpenAPI 单一来源** | 通过 `buildProjection` / `releaseFilesOf` 生成标准 OpenAPI 3.1 并经 `assertOpenApiContract` 校验  | 手工编辑 `.evidence/delivery/release/openapi.json` 或注入 `x-evidence-*` 私有扩展 | `evidence export --verify` 失败                     |
| **浏览器安全子路径隔离**    | 在桌面渲染进程或前端组件中导入 `@evidence/api/delivery`                                           | 在浏览器代码中导入 `@evidence/api` 根入口（含 `node:fs` 写入器）                  | ESLint 边界检查 & 打包错误                          |
| **运行时超媒体动态决议**    | 通过 `buildProjection` 检查断链；参考分发器 `createHttpDispatcher` 根据实例状态与角色裁剪动作链接 | 在客户端硬编码下游业务路径，或忽略 `API_OVERLAY_BROKEN_CHAIN` 等网络断链诊断      | `API_OVERLAY_BROKEN_CHAIN`、`API_ROUTE_UNREACHABLE` |
| **跨库夹具复用**            | 跨库单测夹具从 `@evidence/api/testing` 导入                                                       | 从 `libs/evidence-api/tests/fixtures/` 深链内部私有路径                           | ESLint / TS 路径边界违规                            |

## 3. 核心 API 速查

### 3.1 投影核心与模型加载（`@evidence/api`）

- **索引与校验**：`loadModel(modelDirectory, checkReport?)`（读取磁盘源树并校验读取期间未发生外部变更）、`loadModelFromDocument(document, options?)`、`digestBytes`、`assertOpenApiContract`、`reviewExamplesOf`、`diagnosticToJson`、`hasErrors`、`hasContractErrors`。
- **投影与契约构造**：`buildProjection({ index, policy })`、`buildDelivery(document, policy?)`、`buildDeliveryRoutes`、`resolveEffectiveRoutes`、`allowedCallerRoleRefs`、`bindStoryFlowsToRoutes`, `bindReadStories`、`canonicalJson`。

### 3.2 拓扑与契约同步

- **`buildDeliveryTopology`** 输出上下文、跨上下文连接、异步缝隙 `asyncSeams` 和能力插槽/渠道变化点 `variationPoints`，区分业务异步与 HTTP 202。
- **`splitOpenApiContract`** 输出单点入口、Path Item / Schema / Example 单元及路径映射；**`assertOpenApiContract`** 校验整棵引用树。
- **`planDelivery` / `writeDelivery`** 在专用目录暂存契约并更新摘要清单及状态；**`releaseFilesOf`** 在发布入口旁加入 `topology.json`。**`readPublishedContract`** 为需要单对象的工具在内存聚合引用。

### 3.3 超媒体网络与运行时分发（`@evidence/api`）

- **网络图与静态诊断**：`API_NETWORK_DIAGNOSTIC_CODES`、`queryApiNetwork`（构建与索引见 `./delivery`）。
- **HAL 与运行时**：`HAL_MEDIA_TYPE`（`application/hal+json`）、`createHttpDispatcher`（基于 `FulfillmentRuntime` 的内存 HTTP 分发器，使用 Hono 匹配路由、`fresh` 处理条件 GET，供参考服务与测试桩复用）。

### 3.4 浏览器安全子入口与测试子入口

- **`@evidence/api/delivery`（`surface:browser-safe`）**：导出无 `node:fs` 依赖的投影与网络能力，包括 `buildDeliveryRoutes`、`buildDeliveryContract`、`resolveEffectiveRoutes`、`fieldFor`、`bindStoryFlowsToRoutes`, `bindReadStories`、`itemResponseSchemaOf`、`weaveHypermedia`、`HAL_MEDIA_TYPE`、`EVIDENCE_CURIE`、`buildApiNetwork`、`indexApiNetwork`、`API_NETWORK_DIAGNOSTIC_CODES`、`parseResponsePath` 与 `compareText`。
- **`@evidence/api/testing`**：导出跨库共享的契约与投影测试夹具构造器。

## 4. 常见错误与诊断排查表

| 错误类 / 诊断码                                      | 典型触发原因                                                                             | 修复方向                                                                       |
| :--------------------------------------------------- | :--------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------- |
| `FM_CHECK_INVALID` / `FM_CHECK_STALE`                | 传入的检查报告未通过门禁，或其 `modelDigest` 与当前模型已不一致                          | 重新运行 `buildFmCheckReport` 或 `evidence check` 获取匹配当前摘要的报告       |
| `API_ROUTE_COLLISION`                                | 两个不同实体在去上下文化前缀后映射到相同的 `METHOD + path` 模式                          | 为其中一方调整唯一业务 `key`（通过 `upsert_entities`）或核对层级归属           |
| `API_OVERLAY_BROKEN_CHAIN` / `API_ROUTE_UNREACHABLE` | HAL 导航无法到达目标操作                                                                 | 补齐上游步骤或入口对应的故事                                                   |
| `API_DEAD_END_REQUEST` / `API_BREACH_UNWIRED`        | 履约请求路由缺少确认/补偿/升级下游入口，或模型已建违约分支但在当前投影中未接通超媒体跳转 | 补齐对应确认或违约处置路由并保留在选区中                                       |
| `DELIVERY_BUSY` / `DELIVERY_MODEL_MISMATCH`          | 另一同步进程持有 `.delivery-sync.lock`，或输出目录的 `delivery-status.json` 属于其他模型 | 等待并发同步完成；超过 60 秒未续租的锁可由下次同步回收。不同模型应写入不同目录 |

## 5. 开发与验证命令

```sh
pnpm nx build evidence-api
pnpm nx test evidence-api
pnpm nx typecheck evidence-api
pnpm nx lint evidence-api
pnpm nx run evidence-api:export-openapi
```

## 延伸阅读

- [模块三：OpenAPI 3.1 与超媒体投影](/architecture/api-projection) — 深入理解 URI 去上下文化、字段防篡改与固定投影顺序。
- [接入 CI 契约与双门禁 HTTP 验收](/how-to/ci-gates) — 了解如何将 `openapi.json`、`topology.json` 与引用单元接入自动化门禁。
- [`evidence-fulfillment` 履约推演库](/libraries/evidence-fulfillment) — 查阅下游投影依赖的 `buildRouteAddresses` 与 `fieldFor` 原语。
