---
title: 模块三：OpenAPI 3.1 与超媒体投影
description: 解析 layer:projection (evidence-api) 如何把模型确定性投影为零扩展 OpenAPI 3.1、超媒体链路与服务拓扑。
docType: architecture
nxProjects:
  - evidence-api
nxTargets:
  - evidence-api:test
  - cli:build
covers:
  - libs/evidence-api/src/index.ts
---

# 模块三：OpenAPI 3.1 与超媒体投影

本模块位于 `layer:projection`（`scope:api`），负责把领域模型与可选路由选区**确定性地投影为可审查的 HTTP 契约、超媒体导航与服务拓扑**，并且绝不反向依赖验收执行层或捏造模型之外的接口。

- **源码位置**：[`libs/evidence-api`](https://github.com/JayClock/Evidence/tree/main/libs/evidence-api)
- **边界约束**：标记 `surface:browser-safe`，允许桌面端交付中心直接导入投影逻辑进行实时预览；禁止依赖 `evidence-acceptance`、`@usebruno/lang` 或原生 `oasdiff`。

---

## 1. 输入与输出边界

| 维度           | 说明                                                                                                                                                                  |
| :------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **输入**       | `loadModel` / `loadModelFromDocument` 产出的索引、可选 `ApiSelectionDocument`（选定发布路由）、可选超媒体格式。                                                       |
| **输出**       | `EvidenceApiSnapshot`（含规范化 `routes`、`topology`、`hypermedia`、`openapi`、`limitations` 与有序 `diagnostics`），以及通过 `releaseFilesOf` 生成的静态发布文件树。 |
| **关键不变量** | 投影草稿在存在静态警告或阻断时仍可返回诊断，但 `renderDeliverables` 在有 error 诊断时拒绝发布正式交付物；`POST` 请求体严格剔除派生字段与服务端时间字段。              |

---

## 2. 业务聚合根寻址与服务边界

`projection/` 子目录（`addressing.ts`、`routes.ts`、`topology.ts`）决定模型元素如何映射为 REST + 超媒体资源：

1. **去上下文化前缀的聚合根 URI**
   - 公开 URI 直接从业务聚合根起名（如 `/product-inquiries/{inquiryId}`、`/product-procurements/{contractId}`），不把 `context` 名称硬编码进外部路径前缀。
   - 嵌套资源依据 `references` 关系的子端基数（`childShape`）区分单例（全部声明 `max = 1`，如 `/payment`）与集合（如 `/payments/{paymentId}`）；冲突名称通过稳定身份后缀消歧。
2. **Context 逻辑服务拓扑（`buildDeliveryTopology`）**
   - 每个 `Context` 映射为一个逻辑服务单元，并按能力/前置协商/领域/履约自动分类；跨合同 `plays_role` 投影为服务间供应与消费边界，而非把每张凭证表拆成微服务。
   - `asyncSeams` 投影履约主张/确认与征询/提案的业务异步缝隙，并独立标识 HTTP 202。`variationPoints` 指向可替换的证据角色提供方与签约渠道，不决定物理部署。

---

## 3. 字段来源与请求体防篡改合同

通过 `evidence-fulfillment` 提供的 `fieldFor` 规则确定每个属性在 HTTP 边界上的读写权限：

- **优先级**：`derived`（存在 `derivedByRuleRef` 或推导规则） > `service-time`（声明了 `timeRole`） > `caller`。
- **OpenAPI 3.1 投影（`openapi/contractBuilder.ts`）**：
  - `POST` 请求 Schema **仅包含 `caller` 字段**，且显式设置 `additionalProperties: false`——服务端派生金额与时间戳不可由调用方回填。
  - 响应 Schema 中所有 `derived` 与 `stamped` 字段标记 `readOnly: true`，并附带基于领域故事生成的合规请求/响应样例；最终导出的 `.evidence/delivery/release/openapi.json` 不包含任何私有 `x-evidence-*` 扩展，可直接交给 `openapi-typescript`、Orval 或 Mock 工具链消费。

---

## 4. 固定投影顺序与超媒体网络

`buildProjection` 按固定流水线执行：

1. 用 `buildDeliveryRoutes` 生成基线路由及资源的规范地址，再用 `strictValidateDomainModel` 校验模型。
2. 用 `resolveEffectiveRoutes` 应用选区，确定交付范围。
3. 用 `buildModelDelivery` 生成所选路由的契约与服务拓扑。
4. 编织超媒体链接：`hal` 模式通过 `_links["ev:<actionKey>"]` 暴露后续动作，`hal-forms` 模式通过 `_templates` 表达动作与输入模板；启用 `asyncAcceptance` 的请求返回 `202 Accepted`、`Location` 与轮询链接 `ev:result`；
5. 构建并校验超媒体状态迁移网络（`buildApiNetwork` / `validateApiNetwork`）及 OpenAPI 3.1 契约结构（`assertOpenApiContract`）。

---

## 5. 单点契约与切片引用

唯一入口 `openapi.json` 通过标准相对 `$ref` 引用 Path Item、Schema 与 Example 文件。v2 契约索引直接指向契约单元、原始模型规则与业务拓扑 ID；切片摘要同时覆盖卡片和验证依赖。

## 6. 最小验证命令

```sh
pnpm nx test evidence-api

# 内存重投影并与工作区已提交发布物逐字节比对
pnpm nx build cli
pnpm evidence export --workspace examples/commodity-rfp --verify
```

> 参考关联：[接入 CI 契约与验收门禁](/how-to/ci-gates) · [CLI 命令与参数](/reference/cli)
