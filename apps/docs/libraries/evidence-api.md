---
title: evidence-api 交付与 OpenAPI 投影库
description: 领域模型向交付路由、逻辑上下文拓扑、HAL / HAL-FORMS 超媒体网络与零私有扩展 OpenAPI 3.1 的确定性投影与发布同步。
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

`@evidence-poc/evidence-api` 是 Evidence Framework 的 API 投影与交付契约库（`layer:projection`、`platform:node`、`surface:browser-safe`、`scope:api`），负责将 `DomainModelDocument` 确定性投影为**去上下文化前缀的业务路由、逻辑上下文拓扑、`HAL` / `HAL-FORMS` 超媒体迁移网、零私有扩展 OpenAPI 3.1 文档，以及按上下文分片的交付目录产物**。

- **运行环境与子路径**：根入口 `@evidence-poc/evidence-api` 包含 Node 文件加载、交付同步与部署覆盖读取；浏览器和 Electron 渲染进程必须导入标记为 `surface:browser-safe` 的纯内存子入口 `@evidence-poc/evidence-api/delivery`；跨库测试夹具由 `@evidence-poc/evidence-api/testing` 提供。
- **源码位置**：[`libs/evidence-api`](https://github.com/JayClock/Evidence/tree/main/libs/evidence-api) · 公开导出路径为 `.`、`./delivery` 与 `./testing`。

### 明确非目标（Non-Goals）

为保证投影层单向依赖模型层而不掺入运行时执行细节，本包**刻意不包含**以下能力：

- **HTTP 黑盒验收、Bruno 渲染与原生 `oasdiff`**：归属 `evidence-acceptance`，`evidence-api` 禁止依赖验收运行时或 `@usebruno/lang`。
- **业务服务实现代码生成**：本包只输出标准 OpenAPI 3.1（`openapi.json`）、拓扑（`topology.json`）与投影快照（`projection.json`）。
- **浏览器端磁盘读写**：`loadModel`、`writeContextDelivery`、`readPublishedProjection` 与 `readWorkspaceDeploymentOverlay` 仅限 Node 宿主/CLI 使用；渲染端只允许导入 `./delivery`。

## 1. 最小可运行闭环

下面的自包含示例展示了如何从内存模型索引构建完整投影（`buildProjection` / `buildDelivery`）、校验零私有扩展 OpenAPI 3.1 契约，并生成与校验按上下文分片的交付计划（`planContextDelivery` / `verifyContextDelivery`）：

```ts
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { ContextDeliveryBlockedError, assertOpenApiContract, buildDelivery, buildProjection, loadModelFromDocument, planContextDelivery, verifyContextDelivery, writeContextDelivery } from '@evidence-poc/evidence-api';
import { createPaymentStory, createProcurementModel } from '@evidence-poc/evidence-model-core/testing';

async function projectAndSync() {
  const model = createProcurementModel();
  model.stories.push(createPaymentStory());

  // 1) 构建内存索引并投影路由、拓扑、超媒体网与 OpenAPI 3.1（schemaVersion: "14.0"）
  const { index } = loadModelFromDocument(model);
  const { projection, diagnostics } = buildProjection({
    index: index!,
    hypermediaFormat: 'hal',
  });
  console.log('Routes:', projection.routes.length, 'Diagnostics:', diagnostics.length);

  // 2) 用内置 @scalar/openapi-parser 校验零私有扩展 OpenAPI 3.1 契约
  await assertOpenApiContract(projection.openapi);

  // 3) 规划分上下文交付（若全局阻断则抛出 ContextDeliveryBlockedError）
  const outDir = mkdtempSync(path.join(tmpdir(), 'evidence-api-demo-'));
  try {
    const plan = await planContextDelivery(model, 'hal');
    const sync = await writeContextDelivery(outDir, plan);
    console.log('Synced contexts:', sync.synced, 'Changed files:', sync.changedFiles.length);

    // 4) 字节级校验交付目录是否与当前模型保持同步
    console.log('Stale files:', verifyContextDelivery(outDir, plan)); // => []
  } catch (err) {
    if (err instanceof ContextDeliveryBlockedError) {
      console.error('Delivery blocked:', err.message);
    }
    throw err;
  } finally {
    rmSync(outDir, { recursive: true, force: true });
  }
}

void projectAndSync();
```

> **请求体不可篡改契约**：`buildDelivery` / `buildProjection` 会依据 `fieldFor` 自动从 `POST` 请求体剥离所有 `derived`（CEL 派生）、`service-time`（业务时标）与 `service-id`/`service-value` 字段，并在请求 Schema 设置 `additionalProperties: false`；响应体中对应字段标记为 `readOnly: true`。

## 2. 常见误用对比（Do / Don't）

| 主题                        | 推荐写法（Do）                                                                                   | 避免写法（Don't）                                                                 | 对应守卫 / 报错                                     |
| :-------------------------- | :----------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------- | :-------------------------------------------------- |
| **零扩展 OpenAPI 单一来源** | 通过 `buildProjection` / `releaseFilesOf` 生成标准 OpenAPI 3.1 并经 `assertOpenApiContract` 校验 | 手工编辑 `.evidence/delivery/release/openapi.json` 或注入 `x-evidence-*` 私有扩展 | `evidence export --verify` 失败                     |
| **尊重交付阻断门禁**        | 先调用 `planContextDelivery` 处理全局与单上下文阻断项，修复后再同步交付目录                      | 绕过 `ContextDeliveryBlockedError` 或篡改 `delivery-status.json` 状态             | `ContextDeliveryBlockedError`、`FM_INCOMPLETE`      |
| **浏览器安全子路径隔离**    | 在桌面渲染进程或前端组件中导入 `@evidence-poc/evidence-api/delivery`                             | 在浏览器代码中导入 `@evidence-poc/evidence-api` 根入口（含 `node:fs` 写入器）     | ESLint 边界检查 & 打包错误                          |
| **运行时超媒体动态决议**    | 结合 `resolveRuntimeHypermedia` 与 `validateApiNetwork` 根据实例状态与角色裁剪动作链接           | 在客户端硬编码下游业务路径，或忽略 `API_OVERLAY_BROKEN_CHAIN` 等网络断链诊断      | `API_OVERLAY_BROKEN_CHAIN`、`API_ROUTE_UNREACHABLE` |
| **跨库夹具复用**            | 跨库单测夹具从 `@evidence-poc/evidence-api/testing` 导入                                         | 从 `libs/evidence-api/tests/fixtures/` 深链内部私有路径                           | ESLint / TS 路径边界违规                            |

## 3. 核心 API 速查

### 3.1 投影核心与模型加载（`@evidence-poc/evidence-api`）

- **索引与校验**：`loadModel(modelDirectory, checkReport?)`（读取磁盘源树并校验读取期间未发生外部变更）、`loadModelFromDocument(document, options?)`、`digestBytes`、`assertOpenApiContract`、`reviewExamplesOf`、`diagnosticToJson`、`hasErrors`、`hasContractErrors`。
- **投影与契约构造**：`buildProjection({ index, selection, hypermediaFormat })`、`buildDelivery(document, hypermediaFormat?, selection?)`、`buildDeliveryRoutes`、`buildDeliveryContract`、`resolveEffectiveRoutes`、`allowedCallerRoleRefs`、`bindStoryFlowsToRoutes`、`fieldFor`、`canonicalJson`。

### 3.2 交付拓扑、分上下文同步与导出（`@evidence-poc/evidence-api`）

- **逻辑上下文拓扑与分片**：`buildDeliveryTopology`（输出 `ContextBoundary[]` 与跨上下文 `DeliveryLink[]`：`signs`、`capability`、`reads`、`subject`）、`planContextDelivery`（逐上下文隔离校验，沿跨合同依赖收敛；由 Scalar 收集分片所需的传递引用，输出仍保留 `$ref`）、`ContextDeliveryBlockedError`。
- **交付目录同步与读取**：`verifyContextDelivery`、`writeContextDelivery`（异步同步，使用带心跳的 `.context-sync.lock` 和逐文件原子替换，阻断上下文保留上一版有效草稿）、`releaseFilesOf(bundle, deployment?)`（生成 `openapi.json`、`topology.json`、`projection.json`、`contexts/<id>/*` 及可选 `deployments/*`）、`writeOutput`、`readPublishedProjection`、`readPublishedContract`、`readPublishedHypermediaFormat`。
- **部署单元覆盖（`.evidence/deployment.overlay.json`）**：`parseDeploymentOverlay`、`readDeploymentOverlay`、`readWorkspaceDeploymentOverlay`。

### 3.3 超媒体网络与运行时分发（`@evidence-poc/evidence-api`）

- **网络图与静态诊断**：`buildApiNetwork`、`indexApiNetwork`、`validateApiNetwork`、`API_NETWORK_DIAGNOSTIC_CODES`、`queryApiNetwork`。
- **超媒体格式与运行时**：`hypermediaFormatOf`、`HYPERMEDIA_MEDIA_TYPES`（`application/hal+json` 与 `application/prs.hal-forms+json`）、`EVIDENCE_CURIE`、`resolveRuntimeHypermedia`、`createHttpDispatcher`（基于 `FulfillmentRuntime` 的内存 HTTP 分发器，使用 Hono 匹配路由、`fresh` 处理条件 GET，供参考服务与测试桩复用）。

### 3.4 浏览器安全子入口与测试子入口

- **`@evidence-poc/evidence-api/delivery`（`surface:browser-safe`）**：导出无 `node:fs` 依赖的投影与网络能力，包括 `buildDeliveryRoutes`、`buildDeliveryContract`、`resolveEffectiveRoutes`、`fieldFor`、`bindStoryFlowsToRoutes`、`itemResponseSchemaOf`、`weaveHypermedia`、`hypermediaFormatOf`、`HYPERMEDIA_MEDIA_TYPES`、`EVIDENCE_CURIE`、`buildApiNetwork`、`indexApiNetwork`、`API_NETWORK_DIAGNOSTIC_CODES`、`parseResponsePath` 与 `compareText`。
- **`@evidence-poc/evidence-api/testing`**：导出跨库共享的契约与投影测试夹具构造器。

## 4. 常见错误与诊断排查表

| 错误类 / 诊断码                                            | 典型触发原因                                                                              | 修复方向                                                                         |
| :--------------------------------------------------------- | :---------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------- |
| `ContextDeliveryBlockedError`                              | 模型存在无法归属到单个上下文的全局静态错误，导致无法形成任何有效交付计划                  | 先修复错误信息中列出的 `FM_INVALID` / `FM_INCOMPLETE` 等全局阻断项               |
| `FM_CHECK_INVALID` / `FM_CHECK_STALE`                      | 传入的检查报告未通过门禁，或其 `modelDigest` 与当前模型已不一致                           | 重新运行 `buildFmCheckReport` 或 `evidence check` 获取匹配当前摘要的报告         |
| `API_ROUTE_COLLISION`                                      | 两个不同实体在去上下文化前缀后映射到相同的 `METHOD + path` 模式                           | 为其中一方调整唯一业务 `key`（通过 `rename_entity`）或核对层级归属               |
| `API_DEPENDENCY_BLOCKED` / `API_CONTEXT_INVALID`           | 当前上下文依赖的能力提供方或领域上下文自身被阻断，或分片 OpenAPI 校验失败                 | 先排查提示中引用的上游上下文阻断诊断，保证依赖链路闭环                           |
| `API_OVERLAY_BROKEN_CHAIN` / `API_ROUTE_UNREACHABLE`       | 路由选区裁剪了关键中间动作导致下游超媒体迁移边断裂，或某非入口路由无法从入口 HATEOAS 到达 | 在 `selection.json` 中恢复必需的上游前置路由，或补齐入口与导航链                 |
| `API_DEAD_END_REQUEST` / `API_BREACH_UNWIRED`              | 履约请求路由缺少确认/补偿/升级下游入口，或模型已建违约分支但在当前投影中未接通超媒体跳转  | 补齐对应确认或违约处置路由并保留在选区中                                         |
| `DELIVERY_BUSY` / `DELIVERY_MODEL_MISMATCH`                | 另一同步进程持有 `.context-sync.lock`，或输出目录的 `delivery-status.json` 属于其他模型   | 等待并发同步完成；超过 60 秒未续租的锁可由下次同步回收。不同模型应写入不同目录   |
| `DEPLOYMENT_OVERLAY_INVALID` / `DEPLOYMENT_ROUTE_CONFLICT` | `.evidence/deployment.overlay.json` 格式不合法，或同一个路由被多个部署单元同时声明        | 用 `parseDeploymentOverlay` 校验并消除重叠的 `includeContexts` / `includeRoutes` |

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
- [接入 CI 契约与双门禁 HTTP 验收](/how-to/ci-gates) — 了解如何将 `openapi.json`、`topology.json` 与分片契约接入自动化门禁。
- [`evidence-model-core` 领域引擎库](/libraries/evidence-model-core) — 查阅下游投影依赖的 `buildRouteAddresses` 与 `fieldFor` 原语。
