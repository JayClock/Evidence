---
type: contract
title: API 聚合根契约与 HAL 投影
description: 如何从 FM v10 模型与可选 overlay 投影出 schemaVersion 13.0 快照、OpenAPI 3.1 契约、API 路由网络、strict HAL/HAL-FORMS、服务拓扑与结构限制。
tags: [api, projection, openapi, overlay, diagnostics, hypermedia-network, cli, contract]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-06T09:02:30.306Z
sources:
  - id: openwiki-source-0665c978968bd863d445c79a
    resource: repo://apps/cli/src/commands/export.ts
  - id: openwiki-source-eb64da3d440064cfd8e29c7a
    resource: repo://docs/api-projection-v6.md
  - id: openwiki-source-754dc32516e89c8397127a98
    resource: repo://libs/evidence-acceptance/src/pipelines/renderDeliverables.ts
  - id: openwiki-source-1d03de27b22f1e35cff14582
    resource: repo://libs/evidence-acceptance/src/runner/index.ts
  - id: openwiki-source-c04eb3f2becdc2db18da73a3
    resource: repo://libs/evidence-agent-sensors/src/sensors/native/nativeApiSensor.ts
  - id: openwiki-source-e7b8e25706f35341e5dd6899
    resource: repo://libs/evidence-api/src/diagnostics.ts
  - id: openwiki-source-026833012f41a5c6a638c25e
    resource: repo://libs/evidence-api/src/hypermedia/network.ts
  - id: openwiki-source-bece5240a3decff261a0e060
    resource: repo://libs/evidence-api/src/hypermedia/weaver.ts
  - id: openwiki-source-2c7aee53d3afebc6a2912e62
    resource: repo://libs/evidence-api/src/model/designOverlay.spec.ts
  - id: openwiki-source-d4d5ae7988c3768285916b22
    resource: repo://libs/evidence-api/src/model/designOverlay.ts
  - id: openwiki-source-2d5e808dcbf3bffbb48c8d7b
    resource: repo://libs/evidence-api/src/model/modelIndex.spec.ts
  - id: openwiki-source-6aa1e4535d59378eac1400e6
    resource: repo://libs/evidence-api/src/model/modelIndex.ts
  - id: openwiki-source-68b297549a72e13d480c047d
    resource: repo://libs/evidence-api/src/model/modelInspect.ts
  - id: openwiki-source-3ff920acca6046b36bfb203f
    resource: repo://libs/evidence-api/src/openapi/contractBuilder.ts
  - id: openwiki-source-c8b6a1aaa064c81359698781
    resource: repo://libs/evidence-api/src/openapi/contractSchemas.ts
  - id: openwiki-source-561a740200649f731d1630c1
    resource: repo://libs/evidence-api/src/openapi/openapi.spec.ts
  - id: openwiki-source-1f503f00b11806868abd12bc
    resource: repo://libs/evidence-api/src/openapi/tagGroups.ts
  - id: openwiki-source-a1cb876bb1cdb4dfdf52638c
    resource: repo://libs/evidence-api/src/projection/addressing.ts
  - id: openwiki-source-5619fa8b8bc4a524f4ed3faf
    resource: repo://libs/evidence-api/src/projection/fieldContract.spec.ts
  - id: openwiki-source-1bcdd5bda2c60a0dc3de3aef
    resource: repo://libs/evidence-api/src/projection/modelDelivery.ts
  - id: openwiki-source-a2347144cf956bdb3e2fd2ab
    resource: repo://libs/evidence-api/src/projection/projection.spec.ts
  - id: openwiki-source-c5b5eb647891c695a7ba9bed
    resource: repo://libs/evidence-api/src/projection/projector.ts
  - id: openwiki-source-c2661f92a019ff62d0f18c05
    resource: repo://libs/evidence-api/src/projection/routes.ts
  - id: openwiki-source-f99a8ad205e191b6e17d7c5b
    resource: repo://libs/evidence-api/src/projection/topology.ts
  - id: openwiki-source-8cc26d20b6e890ba0733dc09
    resource: repo://libs/evidence-api/src/publish/atomicWriter.spec.ts
  - id: openwiki-source-d303f3cc4b320dc4b7fed6c0
    resource: repo://libs/evidence-api/src/publish/atomicWriter.ts
  - id: openwiki-source-049bb4a0bb7db3e2635a47b8
    resource: repo://libs/evidence-api/src/publish/manifestRenderer.spec.ts
  - id: openwiki-source-f26194f1a28a412fc916ecfd
    resource: repo://libs/evidence-api/src/publish/manifestRenderer.ts
  - id: openwiki-source-378e50cc85fe37547c74614c
    resource: repo://libs/evidence-api/src/publish/releaseFiles.ts
  - id: openwiki-source-13153af2029f2aa63c0edef3
    resource: repo://libs/evidence-api/src/schemas/apiSchema.ts
  - id: openwiki-source-b6b6c0e38c718ba7eef29b0f
    resource: repo://libs/evidence-api/src/testing/openapi.ts
generated: { by: "pi", at: "2026-12-06T09:02:30.306Z" }
---

# API 聚合根契约与 HAL 投影

`evidence-api` 读取内存 FM v10 文档或模型目录及可选 JSON overlay，通过 `buildProjection`（或桌面/Agent 使用的同步封装 `buildDelivery`）生成 `EvidenceApiSnapshot`：包含 `routes`、`hypermedia`、`affordances`、`network`、`journeys`、`contexts`、`links`、`limitations`、归一化 `diagnostics` 与 OpenAPI 3.1 文档。快照固定 `schemaVersion: '13.0'`、`mode: 'draft'`（清单工具版本 `TOOL_VERSION: '13.0.0'`），表示可审查的设计投影，不宣称发布就绪。

## 输入、索引与只读清点

`loadModel`（`libs/evidence-api/src/model/modelIndex.ts`）在读取 `.evidence/model` 前后分别计算源字节摘要，若并发变更则返回 `SOURCE_CHANGED` 与 `index: null`；解析或源文件错误返回 `FM_INVALID`。`loadModelFromDocument` 先以 `structuredClone` 冻结输入再建立实体、关系、规则与上下文索引。未传 `checkReport` 表示尚未提供检查结果而非通过。

可选 `checkReport` 需满足 `checkVersion: 6`、`consistent: true`、`complete: true`、`valid: true`、`inputChanged: false`、`modelValidated: true`、`errors: []` 且具备字符串 `modelDigest`。无效报告记为 `FM_CHECK_INVALID` gap，摘要不匹配记为 `FM_CHECK_STALE` gap——两者保留草稿视图，不代替阶段门禁放行。磁盘摘要带 `sha256:` 前缀，overlay 与 check digest 为规范 JSON 的裸 hex。

`inspectSummary`（`libs/evidence-api/src/model/modelInspect.ts`）输出只读模型清点：角色（`roles`）、真实由 `participant.party` 扮演或未扮演的角色、evidence/participant 资源线索（显式保留 `contextRef: null`）、上下文 ID、story 样例索引与源摘要，不替业务发明路由。

## 业务 URI 与领域资源边界

公共 URI 从具名业务聚合根起始，不带 Context 或泳道前缀（例如 `/product-inquiries/{inquiryId}`、`/product-procurements/{contractId}`）。签约方案嵌套在征询下，支持直接签约或由方案签约并统一返回新合同主 URI；每个创建入口均有对称资源 `GET`，集合入口同步暴露集合 `GET`。

`references` 无论箭头方向均读取子端基数，仅当明确单子时生成单例路径；履约确认可按单份、可追加或共享拓扑提供多种 POST 写入形态，主 `GET` 统一落在确认资源规范 URI。领域上下文的持久化 `participant.party` / `participant.thing` 需声明 `contextRef`，在 FM v10 中仅投影只读内部 `GET` 契约，不再提供旧版 `creatable` 注册 POST；`rfp` 与独立 `proposal` 可借 `anchorRef` 挂载于领域资源详情 URI 下，响应 `rfp` 的提案改用 `references` 嵌套。未归属上下文的凭证保留在画布草稿而不生成公共路由。

服务仍按 Context 划分，使用 `routePrefixes`、精确 `routes`、`supplies`/`consumes` 与跨服务 `links` 表达逻辑所有权，不绑定具体部署拓扑。模型未闭环项（如缺确认的履约请求或需服务端运行时的派生属性）写入 `limitations`，并在交付输出非空时落盘为 `limitations.md`。

## Overlay、路由网络与投影流水线

`loadDesign`（`libs/evidence-api/src/model/designOverlay.ts`）以严格 JSON 校验 `schemaVersion: '6.0'` overlay（支持 `id`、`hypermediaFormat`、`routes`、`journeys`），拒绝 YAML、重复 JSON key（含嵌套与转义）、非常量数、重复 `routes`/`journeys` ID 与未知字段，并对嵌入的 `api.schema.json`、`api-projection.schema.json`、`deployment-overlay.schema.json` 保留字节校验测试。

`buildProjection`（`libs/evidence-api/src/projection/projector.ts`）按固定顺序运行：

1. 执行 `strictValidateDomainModel`，存在问题记为 `FM_INVALID` error；渲染交付管线（`renderDeliverables`）在 `hasErrors` 时阻止写出错误契约，而草稿快照仍可查看诊断。
2. 解析 `design` overlay：若 `loadDesign` 报出任何诊断，整体放弃 overlay 并回退至模型基线，绝不半应用。
3. 仅允许按既有 `route.id` 覆盖 `path` 或 `summary`（禁止更改路径参数身份或制造路由 pattern 冲突），并将所有创建的 `itemPath` 同步为最终主 `GET`。
4. 校验 `journeys` 引用的 `routeId`、合法当事人/回调角色与 `nextPossibleSteps`；按 `selection` 计算生效路由 `effectiveRoutes`。
5. 调用 `buildModelDelivery` 构建 `topology`、候选超媒体图与有向 **API 路由网络（`ApiNetwork`）**：`buildApiNetwork` 将路由（`route`）与边界/回调能力（`capability`）建模为节点，按 `transition`、`breach`、`navigation`、`reference`、`capability` 五层连边并跟踪角色作用域可达性与被 selection/overlay 剪枝的边，最终由最终 `effectiveRoutes` 生成 OpenAPI 3.1 合同。
6. 追加 `validateDeliveryExamples` 与 `validateApiNetwork` 诊断：后者发出 5 项路由网络诊断（`API_OVERLAY_BROKEN_CHAIN`、`API_ROUTE_UNREACHABLE`、`API_DEAD_END_REQUEST`、`API_ROLE_ISOLATED_STEP` 与 `API_BREACH_UNWIRED`），随后经 `normalizeDiagnostics`（`block/error`、`gap`、`warning` 三级严格去重排序）写入结果；`validateProjection` 负责输出契约校验。

## 超媒体、路由覆盖与严格式契约

默认 HAL（`application/hal+json`）通过 `_links["ev:<actionKey>"]` 暴露 POST 入口，HAL-FORMS（`application/prs.hal-forms+json`）通过 `_templates` 暴露 POST 动作并将 `_links` 专用于 GET 导航；二者共享相同的 `routes`、`contexts`、`links` 与 `journeys`。创建/异步受理响应的 `Location` 与 `self` 指向主 `GET`，请求详情借 `ev:result` 追溯本地或跨合约结果，条件违约分支在投影中附带 `breachBranch` 而静态样例默认省略。

`generateDeliveryContract` 生成 OpenAPI 3.1.0 文档：`info.version` 来自 `manifest.version`，操作保留标准 `tags`、`x-tagGroups` 与 `operationId`，仅当 POST 操作关联边界能力时附带 `x-evidence-capabilities`（已移除旧 `x-evidence-model-version`、`x-evidence-entity`、`x-evidence-context`、`x-evidence-service` 扩展）。POST 请求体强制 `additionalProperties: false`（仅收 `caller` 字段，`derived`/`stamped` 只读），共享 `openapi.spec.ts` / `contractProblems` 额外校验本地 `$ref` 闭合、唯一 `operationId`、路径参数匹配与 GET 无请求体。证据覆盖率由原生 API 传感器（`audit_api`）统计，未覆盖凭证报 `API_COVERAGE_GAP`。

`renderOutputs`（`publish/manifestRenderer.ts`）与 `writeOutput`（`publish/atomicWriter.ts`）将聚合及按 Context 切分的 OpenAPI、拓扑、投影、路由、`http-journeys.json`、可选 `limitations.md` 与含 SHA-256 的 `manifest.json` 经同级 staging 目录原子重命名发布，并有完整单元与契约测试守护。

## 相关页面

- [交付路由、快照与契约差异](./delivery-routes-and-diff.md)
- [FM v10 语言与严格契约](../language/fm-dsl.md)
- [统一 CLI 与分层验收工作流](../workflows/cli-governance.md)
