---
type: contract
title: 交付路由、快照与契约差异
description: 业务聚合根如何成为公共 URI、Context 如何归属服务、五类字段来源与故事锁定如何约束契约与 Deployment Overlay，以及固定原生 oasdiff 如何检测破坏性变更。
tags: [delivery, topology, routing, openapi, field-origin, deployment-overlay, api-diff, breaking-changes, desktop]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-07T05:09:43.050Z
sources:
  - id: openwiki-source-19442573d926816973f7a35a
    resource: repo://apps/cli/src/commands/diff.ts
  - id: openwiki-source-8a985fe113b4313884662500
    resource: repo://apps/desktop/src/main/artifactPipeline.ts
  - id: openwiki-source-fc371e1f84c3b5d478075b07
    resource: repo://apps/desktop/src/main/deliveryProjection.ts
  - id: openwiki-source-eb64da3d440064cfd8e29c7a
    resource: repo://docs/api-projection-v6.md
  - id: openwiki-source-71d7e1232409d0d4ee39377c
    resource: repo://libs/desktop/feature-delivery/src/components/delivery/DeliveryHub.tsx
  - id: openwiki-source-32df59b611c02b85d275991a
    resource: repo://libs/desktop/feature-delivery/src/state/useDeliveryHub.ts
  - id: openwiki-source-da7d9ed7229ea1d3aab94a15
    resource: repo://libs/desktop/services/src/mcpDeliveryService.ts
  - id: openwiki-source-57110244e247dc01b14ea0b1
    resource: repo://libs/desktop/services/src/readDelivery.ts
  - id: openwiki-source-d0f0c50af79c1c9e74ccaeb4
    resource: repo://libs/evidence-acceptance/src/diff/compareContracts.ts
  - id: openwiki-source-2676f3406a1dbecfad9d3f33
    resource: repo://libs/evidence-acceptance/src/diff/diffCommand.ts
  - id: openwiki-source-d7e13f22c3acec1fe75d3f7c
    resource: repo://libs/evidence-acceptance/src/diff/oasdiffRunner.ts
  - id: openwiki-source-754dc32516e89c8397127a98
    resource: repo://libs/evidence-acceptance/src/pipelines/renderDeliverables.ts
  - id: openwiki-source-6ba5f007a712040f96721d99
    resource: repo://libs/evidence-acceptance/src/renderers/bruno/contractIndexRenderer.spec.ts
  - id: openwiki-source-c04eb3f2becdc2db18da73a3
    resource: repo://libs/evidence-agent-sensors/src/sensors/native/nativeApiSensor.ts
  - id: openwiki-source-d85d1f03fc22d2651660a34c
    resource: repo://libs/evidence-api/src/hypermedia/runtime/dispatcher.ts
  - id: openwiki-source-3ff920acca6046b36bfb203f
    resource: repo://libs/evidence-api/src/openapi/contractBuilder.ts
  - id: openwiki-source-c8b6a1aaa064c81359698781
    resource: repo://libs/evidence-api/src/openapi/contractSchemas.ts
  - id: openwiki-source-a1cb876bb1cdb4dfdf52638c
    resource: repo://libs/evidence-api/src/projection/addressing.ts
  - id: openwiki-source-b1260a58682c2b283066deea
    resource: repo://libs/evidence-api/src/projection/cacheContract.ts
  - id: openwiki-source-1bcdd5bda2c60a0dc3de3aef
    resource: repo://libs/evidence-api/src/projection/modelDelivery.ts
  - id: openwiki-source-c2661f92a019ff62d0f18c05
    resource: repo://libs/evidence-api/src/projection/routes.ts
  - id: openwiki-source-dc15823e191e161bfe52be29
    resource: repo://libs/evidence-api/src/projection/routeSelection.ts
  - id: openwiki-source-1f508c4c8d9ab8a5fafa1fe3
    resource: repo://libs/evidence-api/src/projection/storyBinding.ts
  - id: openwiki-source-f99a8ad205e191b6e17d7c5b
    resource: repo://libs/evidence-api/src/projection/topology.ts
  - id: openwiki-source-b544fbcb9e126662d6aee84f
    resource: repo://libs/evidence-api/src/publish/deploymentOverlay.ts
  - id: openwiki-source-378e50cc85fe37547c74614c
    resource: repo://libs/evidence-api/src/publish/releaseFiles.ts
  - id: openwiki-source-64dc70c450b8ecc4be89fc77
    resource: repo://libs/evidence-model-core/src/delivery/fieldOrigin.ts
  - id: openwiki-source-c9821c991d213d7ece364ec9
    resource: repo://libs/evidence-model-core/src/delivery/routeAddressing.ts
  - id: openwiki-source-a4e65c96ec706bbc897c5f8c
    resource: repo://libs/evidence-model-core/src/delivery/segments.ts
  - id: openwiki-source-e8a639f5189ba0922f28dd2a
    resource: repo://libs/evidence-model-core/src/delivery/storyRouteSelection.ts
generated: { by: "pi", at: "2026-12-07T05:09:43.050Z" }
---

# 交付路由、快照与契约差异

业务路由寻址、URL 分段与字段来源分类现归属于 `@evidence-poc/evidence-model-core`（`src/delivery/`），服务拓扑、故事路由绑定、选择过滤与发布归属于 `evidence-api`（`src/projection/` 与 `src/publish/`），而基于原生 `oasdiff` 的契约差异对比与基于发布契约的 `Schemathesis` fuzzing 归属于 `evidence-acceptance`。`buildDelivery(document)` 与 `buildProjection` 生成同一 `schemaVersion: '14.0'` 草稿快照。

## Context、服务与跨边界

`buildDeliveryTopology`（`libs/evidence-api/src/projection/topology.ts`）坚持每个业务 Context 一个逻辑服务（以 Context 稳定 ID 为标识），避免将一次协议内的请求/确认拆成分布式事务。服务通过最终有效路由的 `routePrefixes` 与精确 `routes` 声明所有权。部署 overlay 不改变 Context 与公开路由的归属关系。分类顺序为：为其他 Context 提供 `evidence-role` 插槽确认者为 `capability`，否则 `pre_contract` 为 `channel`、`domain` 为 `domain`、其余为 `fulfillment`。

- `channel` 承载高并发的合同前询报价，签约单向推进核心履约，不回写渠道状态。
- `fulfillment` 持有独立履约账本，异常走补偿履约而非回滚。
- `domain` 管理跨上下文共享的持久化主体与标的物。
- `capability` 以确认凭证通过 `plays_role` 扮演外部能力插槽，产生 `supplies`/`consumes` 及 `capability`（`mode: 'async'`，不隐式声明 webhook）连边。

Domain 规则或属性引用投影为 `reads` 连边，anchor 或凭证引用投影为 `subject` 连边，通道实际签约路径生成 `signs/sync` 边。所有链接按 ID 去重排序。

## HTTP 寻址、角色与故事锁定

`buildRouteAddresses` 与 `segments.ts` 从具名业务聚合根分配公共 URI（与 Context 名称或部署前缀解耦）：`segment` 来自实体 `key` 末段，根名在全局命名空间分配、子段在兄弟节点间分配，碰撞时采用 FNV-1a 确定性短后缀消歧而不依赖索引顺序；`operationId` 为确定性 camelCase。

`childShape`（`routeAddressing.ts`）忽略 `references` 箭头方向而读取子端基数，仅当全部已知基数 `max === 1` 时生成单例路径（例如 `/payment` vs `/payments/{paymentId}`）。持久化的 Domain `participant.party` / `participant.thing` 需声明所属 Domain Context 并在 FM v10 中仅投影内部只读 `GET`（已移除旧版 `creatable` 注册 POST）；`rfp` 与独立 `proposal` 可用 `anchorRef` 挂载其下，应征提案按 `references` 嵌套。

履约请求与确认各投影创建 POST 与规范详情 GET，集合读随基数和可选路由选择生成。经提案签署仍返回合同的规范详情地址。模型核心在创建寻址时派生 `uniquenessScope`（单例槽位由创建路径上的父实例与写入实体类型限定，冲突为 `409 state.conflict`）、`lineageRefs`（含 URI 不携带 ID 的因果父凭证）及 `causalPredecessors`（业务时间不得晚于当前写入的证据父项）。下游无需再次分析模型来推断这些契约。

角色准入方面：合同 `GET` 面向两侧已绑定且被扮演的 `Party Role`；履约与违约 POST 限制绑定 `responsibleRoleRef`；预合约使用对应渠道的角色，经提案签署使用合同角色；确认 POST 支持显式声明的同上下文 `role.third_party` 回调角色（`allowedCallbackRoleRefs`）；Domain GET 不声明业务角色限制。启用 `asyncAcceptance` 的履约请求 POST 返回 `202 Accepted` 与 `Location`，共享确认 POST 校验非空且唯一的 `request_ids`。

`bindStoryFlowsToRoutes`、`selectStepRoute`（`storyRouteSelection.ts`）与 `resolveEffectiveRoutes`（`routeSelection.ts`）将故事流绑定到精确路由并锁定全部必需路径（步骤命令与主 GET、`202` 请求关联的 `ev:result` 确认 GET、以及故事 `fixtures` 依赖的 Domain 详情 GET），再合并 `.evidence/delivery/selection.json` 中的可选路由（移除的残留选择报 `API_SELECTION_STALE_ROUTE` warning）。

## 字段来源与 Deployment Overlay

`fieldFor`（`libs/evidence-model-core/src/delivery/fieldOrigin.ts`）按严格优先级划分五类 `DeliveryFieldReason`：`derived`（存在派生规则或悬空 `derivedByRuleRef`，绝不降级为 caller）、`service-value`（`capability-output`、`domain-source` 或非 `request-input` 的 Domain 参与方字段）、`service-id`（`valueType: 'id'` 的 `id` 主键）、`service-time`（带 `timeRole` 的业务时刻）与 `caller`。OpenAPI 请求体仅允许 `caller` 字段并强制 `additionalProperties: false`（Zod `.strict()`），其余非 caller 字段在响应 schema 中标为 `readOnly: true`（后端仍须在运行时独立校验）。

可选 `.evidence/deployment.overlay.json`（`publish/deploymentOverlay.ts`，schemaVersion `'1.0'`）按 `includeRoutes` > `includeContexts` > `defaultUnit` 将生效路由划分到多个逻辑部署单元；未知目标报 `DEPLOYMENT_TARGET_NOT_FOUND`、重叠归属报 `DEPLOYMENT_ROUTE_CONFLICT`、遗漏路由报 `DEPLOYMENT_ROUTE_UNASSIGNED`，通过后输出 `deployments/<unitId>/openapi.json` 与 `deployments/deployment-topology.json` 跨单元依赖图。

`releaseFilesOf` 产出聚合 OpenAPI、`topology.json`、`projection.json` 和各 `contexts/<contextId>/openapi.json`。部署切片复用同一聚合操作与 schema，不改变 URI、超媒体或 HTTP 缓存约束。验收导出复用同一个部署归属投影标注契约索引：`index/manifest.json` 记录 POST 的部署单元，`index/slices/<sliceKey>.json` 中的写入与规范 GET 可以属于不同单元。

## GET 缓存契约

所有成功 GET 使用 `Cache-Control: private, no-cache` 和 `Vary: Accept, Authorization, x-evidence-role`。只读 Domain GET 和终态凭证详情还声明 `ETag`、`If-None-Match` 与无响应体的 `304`。参考 HTTP 分发器先做鉴权和资源查找，再按完整响应表示（含超媒体）计算验证器，因此新增导航不必撤销已发布的 ETag 契约。

## oasdiff 是兼容性权威

`compareContracts` 异步调用原生固定版 `oasdiff 1.38.0` 比较两份有效投影的最终 OpenAPI；`compareOpenApiContracts` 直接比较同范围 OpenAPI 契约。`compareContracts` 拒绝不同 `modelId` 与任一侧非导航阻断错误，返回双端 `modelDigest`、changes、Markdown changelog 与完整 details；`oasdiff` 以 `level >= 2` 为 breaking（若双方 `hypermediaFormat` 不同会额外注入 level 3 破坏性变更）。

`OasdiffRunner` 按显式传参 → `EVIDENCE_OASDIFF_BIN` → 向上回溯的 `node_modules/.cache/evidence/oasdiff/1.38.0/` → `PATH` 解析二进制，从不在线下载（需先执行 `pnpm api:setup`），以 `execFile` 无 shell 执行并在失败时保留完整 stdout/stderr 抛出 `OasdiffError`。针对已发布聚合 OpenAPI 的随机合规测试则由 `evidence fuzz`（`Schemathesis`）承担。

## 桌面与外部边界

主进程 `artifactPipeline` 只从通过源摘要复核的磁盘提交触发自动草稿写出与发布刷新（取决于配置开关）；桌面实时预览（`deliveryProjection` + `useDeliveryHub`）对编辑会防抖 150ms 计算内存基线与契约差异，待审未保留变更不计入预览，在 `DeliveryHub` 中按候选清单与上下文边界浏览并可复制 OpenAPI。MCP 交付接口固定通过 `readDelivery` 读取已保存模型。`evidence diff` 支持双工作区或 `.json` 契约对比与 `--context` 作用域过滤，默认输出 Markdown 并按状态码区分无破坏、破坏与失败。

## 相关页面

- [API 聚合根契约与 HAL 投影](./api-projection.md)
- [构建、打包与维护](../operations/build-and-package.md)
- [统一 CLI 与分层验收工作流](../workflows/cli-governance.md)
