---
title: DSL 与 JSON Schema 参考
description: FM 工作区模型源格式（model.json、entities、relationships、rules、stories、domain-stories、journeys）与 10 份正式 JSON Schema 契约参考。
docType: reference
nxProjects:
  - evidence-schema
nxTargets:
  - evidence-schema:test
covers:
  - libs/evidence-schema/schemas/*.schema.json
  - libs/evidence-delivery-contracts/schemas/workspace-config.schema.json
  - libs/evidence-schema/src/model/*.ts
---

# DSL 与 JSON Schema 参考

Evidence 使用语言无关的 JSON AST 描述履约模型，规则语言固定为 `CEL`。模型契约由 `@evidence/schema` 发布，工作区配置契约由 `@evidence/delivery-contracts` 发布。

- [`model.schema.json`](https://github.com/evidence-modeling/Evidence/blob/main/libs/evidence-schema/schemas/model.schema.json)
- [`entity.schema.json`](https://github.com/evidence-modeling/Evidence/blob/main/libs/evidence-schema/schemas/entity.schema.json)
- [`relationship.schema.json`](https://github.com/evidence-modeling/Evidence/blob/main/libs/evidence-schema/schemas/relationship.schema.json)
- [`rule.schema.json`](https://github.com/evidence-modeling/Evidence/blob/main/libs/evidence-schema/schemas/rule.schema.json)
- [`story.schema.json`](https://github.com/evidence-modeling/Evidence/blob/main/libs/evidence-schema/schemas/story.schema.json)
- [`domain-story.schema.json`](https://github.com/evidence-modeling/Evidence/blob/main/libs/evidence-schema/schemas/domain-story.schema.json)
- [`journey.schema.json`](https://github.com/evidence-modeling/Evidence/blob/main/libs/evidence-schema/schemas/journey.schema.json)
- [`workspace-config.schema.json`](https://github.com/evidence-modeling/Evidence/blob/main/libs/evidence-delivery-contracts/schemas/workspace-config.schema.json)
- [`compiled-model.schema.json`](https://github.com/evidence-modeling/Evidence/blob/main/libs/evidence-schema/schemas/compiled-model.schema.json)（`evidence compile` 输出的编译文档快照）
- [`traceability.schema.json`](https://github.com/evidence-modeling/Evidence/blob/main/libs/evidence-schema/schemas/traceability.schema.json)（`evidence lineage` 输出的属性追溯图）

## 1. 模型清单（`model.json`）

声明模型标识、名称、规则语言以及核心校验入口 `entryContextRefs`（Context UUID 列表）：

```json
{
  "type": "fm_model",
  "id": "commodity-rfp",
  "name": "商品询价与订单签约",
  "ruleLanguage": "CEL",
  "entryContextRefs": ["c4ba2d7b-cf05-58b9-95e4-d24365c36c34"]
}
```

## 2. 业务对象（`entities/*.json`）

每个实体具有全局唯一 UUID `id`、用于文件名与路由派生的唯一业务键 `key`、英文业务名 `name` 和中文展示名 `label`（不加括号英文后缀，不含 `角色`/`上下文` 等元模型词）。

| `category`    | `kind` 可选值                                                                                      | 关键特有字段                                                                                                                                                 |
| ------------- | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `context`     | `contract`、`pre_contract`、`domain`                                                               | 不含 `contextRef`                                                                                                                                            |
| `participant` | `party`（组织/个人）、`thing`（标的物）                                                            | `thing` 必须带 `contextRef`                                                                                                                                  |
| `role`        | `party`、`domain`、`third_party`、`context`、`evidence`                                            | 必须带 `contextRef`；不可设置 `responsibleRoleRef`；`domain`/`third_party` 可声明 `capabilities` 操作契约                                                    |
| `evidence`    | `rfp`、`proposal`、`contract`、`fulfillment_request`、`fulfillment_confirmation`、`other_evidence` | `responsibleRoleRef`、`stage`、`fulfillmentAction`（仅请求）、`asyncAcceptance`、`callbackRoleRefs`（仅确认）、`entryPlacement`、`subjectMatter`、`roleRefs` |

### 角色能力契约（`capabilities`）与高阶语义

- **边界能力契约**：`role.domain` 与 `role.third_party` 可声明 `capabilities` 数组，每项包含操作名 `name`、`label`、`description`、`inputs`、`outputs`（至少一项），以及可选的 `errors`（`code`、`label`、`httpStatus: 409 | 422 | 502 | 503`、`retryable`）和 `idempotency`（`none` / `natural-key` / `idempotency-key`）。交付时会为第三方能力补齐未声明的可重试 `502`/`503` 响应；幂等模式省略或为 `none` 时，运行时会向能力提供方传入生成的幂等键。源模型不变。
- **离线演练中的业务状态变化**：能力操作可选填 `storyStateChanges`，每条绑定使用 `entityRef`（业务对象 UUID）、`field`（目标字段名）和同一次操作的三个不同输出名：`instanceIdOutput` 为该实例的 `id` 类型输出，`beforeOutput`、`afterOutput` 与目标字段同类型。通过凭证属性的 `capability-output` 绑定这三个输出，并在故事步骤的 `values` 提供能力观测样本。只有三项样本齐备且值发生变化时，桌面端才显示这一行；这是离线示例，不代表真实 HTTP 验收。
- **渠道入口**：唯一一条 `targetCardinality: { "min": 1, "max": 1 }` 的主要 `references` 边把入口挂到领域参与者详情下。`entryPlacement: "top_level"` 可保持顶层入口。多个或可重复的标的物使用顶层入口，实例 ID 放在请求体中。纯服务入口可声明 `subjectMatter: "service"`。
- **渠道协商与签约**。同一 `pre_contract` 内，后续 `rfp` 或 `proposal` 引用上一轮不同类型的凭证，引用不能成环。只有没有后续协商响应的终局 `proposal` 才能通过 `signs` 创建合同。`rfp` 即使处于最后一轮也不能签约。调用方在签约时按值提交约定条款。
- **异步受理与第三方回调**：仅 `fulfillment_request` 可设 `asyncAcceptance: true`（POST 返回 `202 Accepted`，后续由请求 GET 暴露 `ev:result` 供轮询）；`fulfillment_confirmation` 可通过 `callbackRoleRefs` 授权同一上下文内的 `role.third_party` 执行回调写入。

### 属性时间角色与来源约束

- **`timeRole`**：`rfp` / `proposal` / `fulfillment_request` 使用 `started_at`（`start`）与 `expired_at`（`deadline`）；`contract` 使用 `signed_at`（`occurrence`）；`fulfillment_confirmation` 使用 `confirmed_at`（`occurrence`）；`other_evidence` 使用 `created_at`（`occurrence`）。带 `timeRole` 的属性必须是 `valueType: "timestamp"` 且 `required: true, keyData: true`。
- **属性来源**：同一属性上 `source` 与 `derivedByRuleRef` 互斥。`source.kind` 支持以下三种值：
  - `fact` 表示本凭证形成的事实，限 `fulfillment_request`、`fulfillment_confirmation` 和 `other_evidence`。
  - `reference` 通过 `entityRef` 和 `attribute` 引用合同、领域参与方或另一张凭证的同类型属性。合同的 `source.entityRef` 不能指向渠道或渠道内的任何凭证。合同也不能通过 `references` 引用渠道凭证。
  - `capability-output` 通过 `roleRef`、`operation` 和 `output` 引用边界角色操作的同类型输出。凭证必须通过 `references` 或 `callbackRoleRefs` 关联该角色。

## 3. 关系（`relationships/*.json`）

| `kind`       | 用途                                                                                                   | 约束规则                                                                                                                                                                                                                            |
| ------------ | ------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `references` | 凭证间、合同与标的、请求与确认、或跨合同间的业务引用                                                   | 支持 `flowKind`（`primary` / `breach_compensation` / `escalation`）和两端基数（`min` + `max: number \| "many"`）；若含 `terminalRemedyKind`（`lawsuit` / `arbitration` / `contract_termination`），`flowKind` 必须为 `escalation`。 |
| `signs`      | `pre_contract` 中的终局 `proposal` 签约创建合同上下文中的 `contract`                                   | 两端基数可选。`flowKind` 只能省略或设为 `primary`，不得声明 `terminalRemedyKind`。                                                                                                                                                  |
| `plays_role` | 参与方扮演参与方角色（`Party → role.party`）或确认凭证扮演跨合同凭证角色（`Evidence → role.evidence`） | 不允许设置两端基数；若声明 `flowKind`，必须为 `primary`。                                                                                                                                                                           |

来自 `video-vip-membership` 的凭证角色扮演示例：

```json
{
  "type": "relationship",
  "id": "relation.confirmation.auto-debit-role.recharge-confirmation",
  "kind": "plays_role",
  "sourceRef": "89f27bf7-47a6-595b-b50a-8ece8b1cc9ed",
  "targetRef": "5a519521-61de-5f6d-8198-97ac3ef6ab99",
  "label": "自动代扣回执作为主协议当期的充值确认"
}
```

## 4. CEL 规则（`rules/*.json`）

`kind` 支持 `derivation`、`precondition`、`invariant`、`eligibility`、`completion`、`breach`。其中 `derivation` 类型必须提供 `target`（目标实体 UUID 与属性名），并通过 `bindings` 将 CEL 变量绑定到单个（`one`）或集合（`many`）实体。支持的 `resultType` 包括 `bool`、`int`、`uint`、`double`、`decimal`、`string`、`bytes`、`timestamp`、`duration`、`date`、`money`、`enum`、`id`、`list`、`map`、`dynamic`。

只有下表中的三类规则可以声明 `counterexamples`。每条反例填写 `id`、`title`，用 `storyId` 和 `atStepId` 指向已有的正向步骤。`inputs` 可覆盖输入，`expect` 只用于补充业务响应断言。

默认重放目标步骤之前的全部操作。指定 `basedOn` 时，验收只重放到所引步骤中最后执行的一步，再尝试目标操作。履约请求以指定凭证为依据，领域写入使用该时刻的聚合版本。例如，要验证未付定金时无法开工，`basedOn` 可以只引用签约步骤。

验收会重放前置步骤，并核对拒收请求的确实是指定规则。履约和领域聚合运行时都按 `rule.kind` 推导 HTTP 状态码和 `ProblemDetails.code`。编译器自动生成 `$.status`、`$.code`、`$.failedRuleRef`，禁止在 `expect` 中填写这三个键。

| `rule.kind`    | HTTP 状态码 | `ProblemDetails.code` |
| -------------- | ----------- | --------------------- |
| `eligibility`  | 422         | `guard.rejected`      |
| `precondition` | 409         | `guard.rejected`      |
| `invariant`    | 409         | `invariant.violated`  |

## 5. 业务故事（`stories/*.json`）

- `primaryContextRef` 指向一个合同或前期上下文。本地步骤的 `workObjectRef` 必须归属该上下文。
- `breach_branch` 只能在同一合同内分叉。`forkedFrom.stepId` 须指向履约请求，或有 `breach_compensation`、`escalation` 出边的凭证。角色槽位不能作为锚点。若填写 `forkedFrom.asOf`，它应在父故事锚点和分支第一步之间，允许相等。时钟平移后仍须满足该约束。
- 同一实例到分叉点为止。要同时演练正常完成与违约，请使用独立别名。跨合同补救用 `primary` 故事承接，在本地步骤的 `basedOn` 或 `pathParameters.stepRef` 中引用每个上游违约分支的可达凭证。
- `prerequisites` 填写 `{ storyId, stepId?, alias? }`。锚点限制前置重放的范围，别名隔离重复实例。用 `storyId#stepId` 或 `alias#stepId` 引用前置凭证。
- 中途委托时，用本地 `role.evidence` 作为槽位。履行故事通过 `inputs: [{ id, entityRef }]` 声明入参，并在 `basedOn` 或 `pathParameters.stepRef` 引用入参 ID。
- `fixtures` 为演练预置领域参与方。`values`、`asOf` 和 `expect` 描述业务样本与成功响应，不用来定义技术拒收。
- 角色权限和查阅故事说明谁能读取哪些结果。旧的步骤字段 `observations` 会触发校验错误。按[迁移说明](./workspace-layout#迁移已有工作区)交接页面测试要求，征得同意后再改动模型源文件。

## 6. 领域生命周期故事（`domain-stories/domain-story--*.json`）

每个文件声明 `type: "domain_story"`、唯一的 `id`、`title`、`contextRef`、`rootEntityRef` 和有序的 `steps`。编译文档将这些文件放在 `domainStories`。业务故事只消费领域数据。每笔交易的成交价保留在业务凭证中，外采服务通过能力契约调用。

- 聚合根必须在领域上下文的 `rootRefs` 中。子实体沿同域 `references` 唯一回溯到根。在可写的参与方上声明非空 `roleRefs` 数组，引用本领域的 `role.party`。根通过 `plays_role` 扮演的角色只管理所属聚合及其子实体。没有扮演方的角色可管理获授权实体的所有实例。
- 每步填写 `id`、`actingRoleRef`、`entityRef` 和 `operation`。`actorSlot` 默认 `primary`，`foreign` 表示另一主体。`asOf` 可指定 UTC 时间。`values` 只填调用方可写字段，默认 `{}`。`expect` 用 JSONPath 指定响应字段的期望值。
- 创建根时用 `create`。创建子实体时，`parentStepRef` 指向先前的父实例步骤。`read`、`update`、`replace`、`delete` 用 `targetStepRef` 指向之前仍然存在的实例。读取和删除不传输入。参与方属性上的 `immutable: true` 禁止调用方在任何请求体中传入该字段。凭证属性不能使用此标记。
- `precondition` 用 `trigger.event: "before_write"` 比较 `previous` 和 `next`，创建时前者为 `null`，删除时后者为 `null`。`invariant` 用 `trigger.event: "on_write"` 在提交前检查候选聚合树。两者的 `trigger.subjectRef` 都填写领域参与方 UUID。把 `column` 绑定到专栏，就能用 `column.status == 'published' ? size(column.chapters) >= 1 : true` 要求发布时至少有一章。

可参考[完整出版故事](https://github.com/evidence-modeling/example-column-subscription/blob/main/.evidence/model/domain-stories/domain-story--column-lifecycle.json)。验收编译器会捕获生成的 ID 和聚合最新的强 `ETag`，供后续写入使用。

## 7. 组合旅程（`journeys/*.json`）

旅程指定 `rootStoryId`，可声明两类绑定。可选的 `prerequisites` 按执行顺序列出不重复的领域故事 ID，如 `["column-lifecycle"]`。仅运行指定业务上下文时，执行器按原有预置数据的地址执行 GET。

- `prerequisiteBindings` 的 `targetRef` 写根故事的前置键（优先 `alias`，否则用 `storyId`），或用 `storyId#前置键` 选择深层故事的前置。每项至少指定 `providerStoryId`、`stepId`、`instanceOverrides` 中的一项，分别用于切换提供方、调整截止步骤和配置演练。替换保留引用前缀。不能重复绑定同一个目标，也不能改写 `forkedFrom`。
- `roleBindings` 的每项声明 `slotStepRef`、`providerStoryId`、`returnStepId` 和 `inputBindings`，把履行故事的入参绑定到已有前序事实。返回凭证必须通过 `plays_role` 扮演槽位角色。可选 `alias` 隔离重复调用。必须绑定所有可达槽位，不能绑定分叉点之后被截断的槽位。

`evidence story --flow <id>` 可查看故事或旅程。未绑定的片段不会导出独立验收流。

## 延伸阅读

- [`evidence-schema` 契约库](/libraries/evidence-schema) — TypeScript SDK 类型、两段式静态校验 API 与只读领域查询。
- [校验错误码与阶段门禁排查手册](/reference/diagnostics) — 按 `ValidationCode`、完备性阻断项与 CEL 追溯错误检索修复方法。
- [模块一：Schema 契约与工作区 IO](/architecture/schema-and-io) — 了解 Schema 层与工作区磁盘适配层的架构边界。
