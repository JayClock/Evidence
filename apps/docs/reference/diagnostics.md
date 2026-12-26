---
title: 校验错误码与阶段门禁排查手册
description: model-core 静态 ValidationCode 与 evidence-model-core 作用域完备性、追溯性及非阻断建议（ModelAdvisoryCode）的可检索排查字典。
docType: reference
nxProjects:
  - evidence-schema
  - evidence-model-core
nxTargets:
  - evidence-schema:test
  - evidence-model-core:test
covers:
  - libs/evidence-model-core/src/validation/errors.ts
  - libs/evidence-model-core/src/validation/scope/completeness.ts
  - libs/evidence-model-core/src/validation/traceability.ts
---

# 校验错误码与阶段门禁排查手册

当 `evidence check`、`strictValidateDomainModel` 或桌面端交付中心报错时，问题通常来自两层检查：

1. **`evidence-model-core` 静态校验（`ValidationCode`）**：校验 AST 语法、实体落点、时间属性、`plays_role` 端点、规则触发与故事引用。
2. **`evidence-model-core` 阶段门禁与追溯校验**：在静态一致之后，进一步检查 CEL 血缘追溯、作用域完备性（`completenessGaps`）、违约补偿闭环（`breachFlowGaps`）以及非阻断式建模建议（`ModelAdvisoryCode`）。

> 可直接使用页面右上角搜索框按错误码（例如 `playsRole.momentOnly`、`nonCanonicalName`）或报错关键词检索。

## 1. 标识、实体与上下文归属（`evidence-model-core`）

| 错误码                                                                    | 触发原因                                                                       | 最小错误示例（Don't）                                         | 最小正确示例（Do）                                                      |
| :------------------------------------------------------------------------ | :----------------------------------------------------------------------------- | :------------------------------------------------------------ | :---------------------------------------------------------------------- |
| `id.invalid`                                                              | 实体 `id` 不是标准小写 UUID（36 位）                                           | `"id": "entity.order"`                                        | `"id": "7a1f3e20-9b44-4c68-8f12-1e3a9d5b6c01"`                          |
| `id.duplicate` / `key.duplicate`                                          | 模型内两个对象复用了同一个 `id` 或业务键 `key`                                 | 两个实体均使用 `"key": "evidence.order"`                      | 为每个实体分配全局唯一 `id` 与 `key`，重命名走 `upsert_entities`        |
| `entity.unknownField`                                                     | 实体或子对象包含 Schema 未声明的多余字段（`.strict()` 拦截）                   | 在 `EntityAST` 中写入 `"position": { "x": 100 }`              | 删除自定义 UI 字段，仅保留 Schema 契约字段                              |
| `entity.contextRef.missing` / `entity.contextRef.forbidden`               | `participant` / `role` 缺少 `contextRef`，或 `context` 自身声明了 `contextRef` | `context` 上写入 `"contextRef": "<uuid>"`                     | `participant` / `role` 指向所属上下文 UUID；`context` 不设 `contextRef` |
| `entity.responsibleRole.notPartyRole` / `entity.responsibleRole.foreign`  | 凭证的 `responsibleRoleRef` 指向了非 `role.party`，或指向了其他上下文的角色    | `responsibleRoleRef` 指向 `role.domain` 或外部合同的角色      | 指向**同一上下文**内的 `role.party` UUID                                |
| `entity.roleRefs.count`                                                   | `evidence.contract` 的 `roleRefs` 数量不合法（或含重复/外部角色）              | `contract` 只填 1 个 `roleRefs`                               | 声明同一合同上下文内 2 个不同的 `role.party`                            |
| `entity.domainHierarchy.ambiguousParent` / `entity.domainHierarchy.cycle` | 领域上下文内 `thing` 存在多个聚合父级或循环引用                                | `A -> B` 且 `B -> A`，或 `C` 同时被 `A` 与 `B` 聚合           | 在 `domain` 上下文的 `rootRefs` 中显式声明独立根资源，消除环路          |
| `entity.preContract.entryPlacement`                                       | 渠道入口定位无效                                                               | 仅在入口声明；`anchored` 需要唯一一条 `1..1` 领域参与者引用。 |
| `relationship.negotiation.cycle`                                          | 询价与报价的协商引用成环                                                       | 让每轮凭证引用较早的一轮。                                    |
| `relationship.signs.duplicate`                                            | 签约关系重复                                                                   | 同一对提案和合同之间有两条 `signs`                            | 同一对端点只保留一条签约关系。                                          |
| `relationship.signs.endpoints`                                            | 签约端点类型错误                                                               | `rfp --signs--> contract`                                     | 改用 `proposal --signs--> contract`。                                   |
| `relationship.signs.crossContext`                                         | 签约端点归属错误                                                               | 提案不在 `pre_contract` 中                                    | 把提案放在 `pre_contract` 中，合同放在合同上下文中。                    |
| `relationship.signing.nonTerminal`                                        | 签约提案还有后续协商响应                                                       | 报价后仍有反询价                                              | 将 `signs` 移到终局提案。                                               |

## 2. 属性、时间角色与来源契约（`evidence-model-core`）

| 错误码                                                                      | 触发原因                                                                               | 最小错误示例（Don't）                                                              | 最小正确示例（Do）                                                                                                                                          |
| :-------------------------------------------------------------------------- | :------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `attribute.time.nonCanonicalName`                                           | 带 `timeRole` 的属性名不符合该凭证类型的规范名                                         | `contract` 上声明 `{ "name": "order_time", "timeRole": "occurrence" }`             | 改用规范名：`contract` 用 `signed_at`，`fulfillment_confirmation` 用 `confirmed_at`，`other_evidence` 用 `created_at`，时段型用 `started_at` / `expired_at` |
| `attribute.time.notKeyTimestamp`                                            | 带 `timeRole` 的属性缺少 `valueType: "timestamp"`、`required: true` 或 `keyData: true` | `{ "name": "signed_at", "timeRole": "occurrence", "valueType": "string" }`         | 同时设置 `"valueType": "timestamp", "required": true, "keyData": true`                                                                                      |
| `attribute.source`                                                          | 同一属性同时声明 `source` 与 `derivedByRuleRef`，或 `source` 指向的类型/提供方不合法   | 同时写 `"source": { "kind": "fact" }` 与 `"derivedByRuleRef": "rule.x"`            | 直接来源与派生规则二选一；跨 `valueType` 转换必须使用 `derivation` 规则                                                                                     |
| `attribute.capabilitySource.conflict`                                       | 能力输出属性同时声明了 `derivedByRuleRef`                                              | `{ "source": { "kind": "capability-output", ... }, "derivedByRuleRef": "rule.x" }` | 保留 `capability-output`，移除 `derivedByRuleRef`                                                                                                           |
| `attribute.capabilitySource.unlinked`                                       | 凭证引用了某个能力角色的输出，但该凭证未与该角色建立关联                               | 属性声明 `capability-output`，凭证无 `references` 或 `callbackRoleRefs` 指向该角色 | 先在凭证上建立指向该 `role.domain` / `role.third_party` 的 `references` 边（或 `callbackRoleRefs`）                                                         |
| `attribute.capabilitySource.unresolved` / `attribute.capabilitySource.type` | 能力操作名/输出字段不存在，或输出 `valueType` 与属性不一致                             | 引用了未定义的 `operation` 或 `int` 映射到 `decimal`                               | 对齐角色 `capabilities[].outputs[]` 中的名称与 `valueType`                                                                                                  |

## 3. 关系与跨合同协作（`evidence-model-core`）

| 错误码                                         | 触发原因                                                                                      | 最小错误示例（Don't）                                         | 最小正确示例（Do）                                                                                                              |
| :--------------------------------------------- | :-------------------------------------------------------------------------------------------- | :------------------------------------------------------------ | :------------------------------------------------------------------------------------------------------------------------------ |
| `relationship.playsRole.momentOnly`            | 时段型凭证（`rfp` / `proposal` / `fulfillment_request`）尝试扮演 `role.evidence`              | `fulfillment_request --plays_role--> role.evidence`           | 改为由**时刻型**凭证（`contract` / `fulfillment_confirmation` / `other_evidence`）扮演 `role.evidence`                          |
| `relationship.playsRole.endpoints`             | `plays_role` 两端组合不合法（如目标非 `role`，或试图扮演 `role.domain` / `role.third_party`） | `participant.thing --plays_role--> role.party`                | 仅允许 `participant.party -> role.party`、`context.contract -> role.context`、`moment evidence / role.context -> role.evidence` |
| `relationship.contractPair`                    | 两个 `evidence.contract` 之间直接建立了关系                                                   | `contract A --references--> contract B`                       | 通过 `plays_role` 经由 `role.context` 或 `role.evidence` 建立跨合同协作                                                         |
| `relationship.fulfillment.sameResponsibleRole` | 履约确认与对应履约请求的 `responsibleRoleRef` 相同（自请自认）                                | 请求与确认都由 `role.buyer` 负责                              | 保持履约权责分离，请求方与确认方分配不同的 `role.party`                                                                         |
| `relationship.references.crossContext`         | 跨上下文 `references` 违反边界规则（如边界角色未归属同上下文，或 `proposal -> rfp` 跨上下文） | 凭证引用其他上下文的 `role.domain`                            | 将边界角色建在凭证所在上下文内，或通过合法跨合同契约连接                                                                        |
| `relationship.cardinality`                     | 在 `plays_role` 或指向边界角色的 `references` 上声明了基数                                    | `evidence --references--> role.domain` 带 `sourceCardinality` | 移除边界角色引用与 `plays_role` 上的基数配置                                                                                    |

## 4. CEL 规则与领域故事（`evidence-model-core`）

| 错误码                                                 | 触发原因                                                                     | 最小错误示例（Don't）                                     | 最小正确示例（Do）                                                          |
| :----------------------------------------------------- | :--------------------------------------------------------------------------- | :-------------------------------------------------------- | :-------------------------------------------------------------------------- |
| `rule.derivation.mismatch` / `rule.derivation.context` | 派生规则 `target` 与目标属性的 `derivedByRuleRef` 不双向一致，或跨上下文越界 | 规则 `target` 指向 `total`，但属性未写 `derivedByRuleRef` | 保持 `rule.target` 与属性 `derivedByRuleRef` 双向匹配，且规则与目标同上下文 |
| `rule.trigger.required` / `rule.trigger.invalidEvent`  | `completion` / `breach` 等规则缺少合法 `trigger` 或事件类型不匹配            | `completion` 规则省略 `trigger`                           | 声明合法 `trigger`（如 `on_emit` / `on_deadline`）并指向有效对象            |
| `story.fork`                                           | `breach_branch` 缺少有效 `forkedFrom: { storyId, stepId }`                   | `kind: "breach_branch"` 但未指定 `forkedFrom`             | 补充指向主流程某一步的 `forkedFrom`                                         |
| `story.reference`                                      | 步骤引用了不存在的实体、前置步骤或跨分支步骤                                 | 在子分支直接写父分支的本地 `stepId`                       | 同分支直接写 `stepId`；引用父分支步骤须写 `storyId#stepId`                  |

## 5. 阶段门禁与追溯阻断项（`evidence-model-core`）

通过 `evidence-model-core` 基础校验后，`evidence check --scope <contextId>` 会继续执行 **`analyzeTraceability`**、**`completenessGaps`** 与 **`breachFlowGaps`**，以下阻断项会阻止模型进入交付/导出阶段：

### 5.1 作用域完备性门禁（`completenessGaps`）

| 报错特征（关键词）                                                                                          | 触发原因                                                           | 修复方式                                                                            |
| :---------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------- | :---------------------------------------------------------------------------------- |
| `<contextId>: contract Context requires a root`                                                             | 合同或领域上下文未设置 `rootRefs`                                  | 在上下文上设置 `rootRefs`（合同上下文指向其 `evidence.contract`）                   |
| `<contractId>: Contract requires two distinct Party Roles`                                                  | 合同单据缺少 2 个不同的参与方角色                                  | 在 `evidence.contract.roleRefs` 填入同一合同上下文内 2 个不同的 `role.party`        |
| `<entityId>: <kind> requires responsibleRoleRef`                                                            | 非合同凭证未指派责任角色                                           | 为该凭证设置同上下文的 `responsibleRoleRef`                                         |
| `<entityId>: <kind> requires business time role '<role>' on '<name>'`                                       | 凭证缺少必备的规范时间属性                                         | 按凭证类型补齐 `started_at`/`expired_at` 或 `signed_at`/`confirmed_at`/`created_at` |
| `<entityId>.<attr>: missing valueType` / `missing required`                                                 | 属性省略了 `valueType` 或 `required` 布尔值                        | 为每个属性显式声明 `valueType` 与 `required`                                        |
| `<contextId>: Contract Context requires its primary Fulfillment Request before scope completion`            | 合同上下文下还没有任何主履约请求                                   | 至少建立一条指向根合同的 `fulfillment_request`                                      |
| `<reqId>: Fulfillment Request requires a direct reference to its root Contract`                             | 履约请求没有直接 `references` 指向根合同                           | 添加 `fulfillment_request --references--> contract` 关系                            |
| `<reqId>: must be associated with at least one Fulfillment Confirmation or Evidence Role`                   | 履约请求处于“悬空”状态，没有任何闭环确认凭证或凭证角色             | 关联至少一个 `fulfillment_confirmation` 或 `role.evidence`                          |
| `<edgeId>: compensation source must be a new Fulfillment Request` / `compensation chain must not be cyclic` | 违约补偿边起点不是新的履约请求，或补偿链形成环路                   | 让补偿边从新 `fulfillment_request` 指向违约请求，并消除循环依赖                     |
| `<edgeId>: escalation requires an Evidence record, responsible role and notes naming the hand-off endpoint` | 升级移交边（`flowKind: "escalation"`）缺少交接凭证、责任角色或说明 | 使用带 `responsibleRoleRef` 的 `other_evidence`，并在边上填写 `notes`               |

### 5.2 CEL 血缘与追溯错误（`analyzeTraceability`）

| 报错特征（关键词）                                                             | 触发原因                                                        | 修复方式                                                            |
| :----------------------------------------------------------------------------- | :-------------------------------------------------------------- | :------------------------------------------------------------------ |
| `CEL macro '...' iterates binding '...', which must declare cardinality: many` | 对 `cardinality: one` 的绑定使用了集合宏（如 `all` / `exists`） | 将对应 `rule.bindings` 改为 `cardinality: "many"`，或改用单对象访问 |
| `many binding '...' must be accessed through a CEL collection macro`           | 直接对集合绑定做点访问（如 `items.amount`）                     | 改用 `items.all(x, ...)` / `items.exists(x, ...)` 等集合宏遍历      |
| `CEL binding '...' reads unknown attribute '...'`                              | CEL 表达式读取了实体上未声明的属性名                            | 检查属性拼写，或在目标实体中补齐该属性定义                          |
| `key derived attribute must trace to at least one modeled Entity attribute`    | 关键派生属性（`keyData: true`）没有追溯到任何已建模实体属性     | 在规则 `bindings` 中绑定真实实体并在表达式中读取其属性              |
| `attribute lineage cycle: A -> B -> A`                                         | 派生规则或直接来源引用形成了属性循环依赖                        | 拆解环路，确保派生有向无环（DAG）                                   |

### 5.3 非阻断式建模建议（`ModelAdvisoryCode`）

`advisories` 不会导致 `evidence check` 失败，但提示了可提升模型可读性与演进性的改进点：

| `ModelAdvisoryCode`                    | 含义与建议                                                                                                           |
| :------------------------------------- | :------------------------------------------------------------------------------------------------------------------- |
| `ROLE_DOMAIN_NAME_NOT_ANTHROPOMORPHIC` | 领域角色名称偏向实现细节（如“折扣算法”），建议改为拟人化能力名（如“折扣计算器”、“资格检查器”）。                     |
| `ATTRIBUTE_SOURCE_UNVERIFIED`          | 属性来源声明存在潜在未核验项，建议核对 `source` 指向的目标实体与属性是否已完整建模。                                 |
| `CONTRACT_CONTEXT_ISOLATED`            | 多合同模型中某合同上下文与其他合同既无 `plays_role`/凭证依赖，也未共享领域上下文，请确认是否漏连或应拆分为独立模型。 |

## 延伸阅读

- [`evidence-schema` 契约库](/libraries/evidence-schema) — 在代码中调用 `strictValidateDomainModel` 并编程消费 `ValidationIssue`。
- [常见问题与排错](/how-to/troubleshooting) — 排查本地环境、CLI、MCP 与桌面端运行问题。
- [三道独立关卡](/concepts/three-gates) — 理解静态检查、离线故事推演与 HTTP 黑盒验收的排错分工。
