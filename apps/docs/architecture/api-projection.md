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

本模块位于 `layer:projection`（`scope:api`），负责把领域模型与故事**确定性地投影为可审查的 HTTP 契约、超媒体导航与服务拓扑**，并且绝不反向依赖验收执行层或捏造模型之外的接口。

- **源码位置**：[`libs/evidence-api`](https://github.com/evidence-modeling/Evidence/tree/main/libs/evidence-api)
- **边界约束**：标记 `surface:browser-safe`，允许桌面端交付中心直接导入投影逻辑进行实时预览；禁止依赖 `evidence-acceptance`、`@usebruno/lang` 或原生 `oasdiff`。

---

## 1. 输入与输出边界

| 维度           | 说明                                                                                                                                                                  |
| :------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **输入**       | `loadModel` / `loadModelFromDocument` 产出的索引，其中包含主业务故事、违约分支、领域生命周期和查阅故事。                                                              |
| **输出**       | `EvidenceApiSnapshot`（含规范化 `routes`、`topology`、`hypermedia`、`openapi`、`limitations` 与有序 `diagnostics`），以及通过 `releaseFilesOf` 生成的静态发布文件树。 |
| **关键不变量** | 实时预览在存在静态警告或阻断时仍可返回诊断，但 `renderDeliverables` 在有 error 诊断时保留上次有效交付产物；`POST` 请求体严格剔除派生字段与服务端时间字段。            |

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
2. 用 `resolveEffectiveRoutes` 绑定四类故事并按 `activatedByStories` 追溯发布来源。
3. 用 `buildModelDelivery` 生成活跃路由的契约与服务拓扑。
4. 编织超媒体链接：通过 `_links["ev:<actionKey>"]` 暴露后续动作，OpenAPI 描述请求方法与输入 Schema；启用 `asyncAcceptance` 的请求返回 `202 Accepted`、`Location` 与轮询链接 `ev:result`；
5. 构建并校验超媒体状态迁移网络（`buildApiNetwork` / `validateApiNetwork`）及 OpenAPI 3.1 契约结构（`assertOpenApiContract`）。

### 从上游资源发现已有单据

- 合同与领域锚点通过 `ev:child-<segment>` 暴露下游读取入口；RFP 用 `ev:proposals`，提案用 `ev:contracts` 查看已签合同。提案下的合同索引只返回 ID 和规范 `self` 链接，完整合同仍由合同上下文鉴权。
- 上下文 `GET` 与创建地址配对。集合按父实例过滤；单例未创建时返回 `404 resource.missing`。例如，跟随合同的 `ev:child-payments` 查看台账，从中选出 `requestState: "open"` 的请求，再以确认方身份读取其 `self` 并跟随 `ev:confirm-payment`。确认动作不挂到合同上。
- 违约请求通过 `ev:remedy` 查找已有的补偿与移交记录，产物通过 `ev:breached-request` 指回原请求。相互引用的凭证通过 `ev:downstream` / `ev:upstream` 追溯实际实例。
- 验收跨角色写入前，先由执行者读取前置资源。`follow-hal` 缺少链接就失败，不回退到拼接路径；验收还会断言无权限或已过期的动作链接不出现。

---

## 5. 单点契约与切片引用

发布契约是自包含的 `openapi.json`。路径、Schema 和示例均在同一文件，引用指向文档内部。实现清单按文档内指针定位操作，将能力卡关联到模型来源。离线 Scalar 文档使用同一份发布契约。

## 6. 最小验证命令

```sh
pnpm nx test evidence-api

# 内存重投影并与工作区已提交发布物逐字节比对
pnpm examples:fetch commodity-rfp
pnpm nx build cli
pnpm evidence export --workspace examples/commodity-rfp --verify
```

> 参考关联：[接入 CI 契约与验收门禁](/how-to/ci-gates) · [CLI 命令与参数](/reference/cli)
