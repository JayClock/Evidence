---
type: reference
title: FM DSL（FM v10）与静态校验体系
description: 解析 @evidence-poc/evidence-schema 在 FM v10 中对四类模型对象、Role 能力边界、关系、CEL 规则、故事与静态校验的单源定义。
tags: [fm-dsl, fm-v10, evidence-schema, zod, validation, cel]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-06T09:02:30.306Z
sources:
  - id: openwiki-source-64a2b18876b184e07c424672
    resource: repo://apps/cli/src/commands/model.ts
  - id: openwiki-source-7bb156d03ddba2cff4399f8b
    resource: repo://apps/desktop/src/main/projectIpc.ts
  - id: openwiki-source-c5b5eb647891c695a7ba9bed
    resource: repo://libs/evidence-api/src/projection/projector.ts
  - id: openwiki-source-b4abb2821db0f045818014a1
    resource: repo://libs/evidence-model-core/src/session/createModelSession.ts
  - id: openwiki-source-9008514a60858ff717f539ab
    resource: repo://libs/evidence-model-core/src/validation/fmCheck.ts
  - id: openwiki-source-bb6561cac02f8a21961ea926
    resource: repo://libs/evidence-model-core/src/validation/scope.ts
  - id: openwiki-source-2c4cbeffd18cdc1b75d15ef4
    resource: repo://libs/evidence-model-io/src/adapters/diskAdapter.ts
  - id: openwiki-source-dd948eb74e58734da3b37ea9
    resource: repo://libs/evidence-schema/package.json
  - id: openwiki-source-2c491cfc8a2451565605a9c8
    resource: repo://libs/evidence-schema/src/model/capability.ts
  - id: openwiki-source-bb644615eda76f5d0dfe5de9
    resource: repo://libs/evidence-schema/src/model/clause.ts
  - id: openwiki-source-ebae7169c4c86b4368b9d4c7
    resource: repo://libs/evidence-schema/src/model/document.ts
  - id: openwiki-source-8b53e11e448e84683dfc92bb
    resource: repo://libs/evidence-schema/src/model/entity.ts
  - id: openwiki-source-aa919b70c2d3e9a252f9af40
    resource: repo://libs/evidence-schema/src/model/provenance.ts
  - id: openwiki-source-6cc93e7b0962861cc321078c
    resource: repo://libs/evidence-schema/src/model/relationship.ts
  - id: openwiki-source-c9abc882639915c77dd64531
    resource: repo://libs/evidence-schema/src/model/rule.ts
  - id: openwiki-source-3f1f0d9cc0e7703a609f610a
    resource: repo://libs/evidence-schema/src/model/story.ts
  - id: openwiki-source-e391de85ef334959a4a2af0f
    resource: repo://libs/evidence-schema/src/primitives/identifiers.ts
  - id: openwiki-source-f4778c4fdc29d9998fa3b25d
    resource: repo://libs/evidence-schema/src/primitives/valueTypes.ts
  - id: openwiki-source-fc48544de6918a8830d01aa7
    resource: repo://libs/evidence-schema/src/primitives/vocabulary.ts
  - id: openwiki-source-a7be6659247893a47c92f244
    resource: repo://libs/evidence-schema/src/validation/mapZodIssues.ts
  - id: openwiki-source-3a801269d4e9a920c1e0021d
    resource: repo://libs/evidence-schema/src/validation/strictValidate.ts
  - id: openwiki-source-44f2685b1c7e74b441f87486
    resource: repo://libs/evidence-schema/src/validation/validateAttribute.ts
  - id: openwiki-source-6a3699c1d51070355b8c55a1
    resource: repo://libs/evidence-schema/src/validation/validateAttributeSource.ts
  - id: openwiki-source-106f352fca5bd14abc729108
    resource: repo://libs/evidence-schema/src/validation/validateDocument.ts
  - id: openwiki-source-4352f7162e6671288c9a1586
    resource: repo://libs/evidence-schema/src/validation/validateEntity.ts
  - id: openwiki-source-cb9aeac0c47f8f50c456f67d
    resource: repo://libs/evidence-schema/src/validation/validateEvidence.ts
  - id: openwiki-source-bfca71fdc96c1a1b34c96307
    resource: repo://libs/evidence-schema/src/validation/validateRelationship.ts
  - id: openwiki-source-9d71bbe1a7319af6028b4caa
    resource: repo://libs/evidence-schema/src/validation/validateRule.ts
  - id: openwiki-source-3f9097fab5789497594ae897
    resource: repo://libs/evidence-schema/src/validation/validateRuleTrigger.ts
  - id: openwiki-source-17d5e5cadf9fd0ffe7c695ab
    resource: repo://libs/evidence-schema/src/validation/validateStory.ts
generated: { by: "pi", at: "2026-12-06T09:02:30.306Z" }
---

# FM DSL（FM v10）与静态校验体系

`@evidence-poc/evidence-schema` 作为全仓最底层的通用语言包（`layer:schema`），定义 **FM v10**（`FM_SCHEMA_VERSION = '10.0'`、`FM_RULE_LANGUAGE = 'CEL'`）的严格语法与跨对象静态图语义。在 FM v10 中，实体与语义实现重组为 `primitives/`、`model/` 与 `validation/` 三层目录，`evidence-model-core` 负责作用域选择、完备性审计、CEL 求值与追溯派生，桌面端与 CLI 则通过共享接口消费同一套校验结论。

---

## 1. 文档结构与磁盘契约

一个完整的 FM v10 文档由 `DomainModelDocumentSyntaxSchema` 约束，包含 `manifest`（必填 `type`、`schemaVersion`、`id`、`name`、`version`、`ruleLanguage` 与可选 `entryContextRefs`、`description`、`sourceDocument`）、`entities`、`relationships`、`rules`、`stories` 与可选 `readme`，并由 `@evidence-poc/evidence-model-io` 的 `diskAdapter` 以标准化 JSON 源树形式原子持久化到 `.evidence/model/`。

- **全局唯一标识符**：`DOMAIN_ID_PATTERN` 约束模型、关系、规则、故事 ID 及实体业务键；`validateDocument` 在索引阶段强制实体、关系、规则与故事 ID 全局唯一（重复键不覆盖首个索引）且 `entity.key` 不重名，`CEL_VARIABLE_PATTERN` 约束规则变量别名，`MODEL_VERSION_PATTERN` 约束语义化版本号。
- **单源闭合词表**：所有枚举词表通过 `primitives/vocabulary.ts`（`vocabularyIds` / `vocabularyLabels` / `vocabularyField` / `isVocabularyId`）以“落盘键 -> 元数据”的单源对象声明并生成 Zod 枚举；声明顺序即界面阅读顺序，而非画布布局坐标（阅读词表本身也不作为字段落盘）。
- **值类型体系**：`VALUE_TYPES` 支持 16 种类型——CEL 标量（`bool`、`int`、`uint`、`double`、`string`、`bytes`、`timestamp`、`duration`、`date`）以及业务扩展类型（`decimal`、`money`、`enum`、`id`、`list`、`map`、`dynamic`），`BindingCardinalitySchema` 区分 `one` / `many`。

---

## 2. 四类模型实体与 FM v10 约束

实体按 `category` 划分为 `evidence`（凭证）、`participant`（参与方）、`role`（边界角色）与 `context`（边界上下文），并在 `model/entity.ts` 中通过**按类别严格分支的 Zod Schema**（`.strict()` 拒绝未知字段）替代旧式扁平键白名单。

### 2.1 Context 与参与方归属（FM v10 收紧）

| 类别 | `kind` 词表 | 上下文归属与根约束 | FM v10 关键变更 |
| --- | --- | --- | --- |
| `context` | `domain`、`pre_contract`、`contract` | 不允许声明 `contextRef`；`rootRefs` 须解析到自身成员，合同 `context` 若声明 `rootRefs` 则仅能包含唯一合同根 | 通过 `domainHierarchy` 与 `validateRelationships` 检验 `domain` 内部聚合父链无多父冲突且无环 |
| `participant` | `party`、`thing` | **所有参与方在 FM v10 中均必须声明 `contextRef` 且必须属于 `domain` Context** | **移除旧版 `lifecycle` 字段与无归属 `party`**；禁止声明 `responsibleRoleRef` / `roleRefs` |
| `role` | `party`、`context`、`evidence`、`domain`、`third_party` | 必须归属 Context：`party`/`context`/`evidence` 仅允许置于 `contract` 或 `pre_contract` Context | `domain` / `third_party` Role 在 FM v10 承担**外部能力边界**，须声明至少一项 `capabilities` |

### 2.2 凭证（Evidence）、职责绑定与时间角色

`EVIDENCE_KIND_DEFINITIONS` 包含六类凭证：`rfp`、`proposal`、`contract`、`fulfillment_request`、`fulfillment_confirmation` 与 `other_evidence`。

- **阶段与责任绑定**：`validateEntity` 校验显式 `stage` 必须匹配凭证种类；责任 `Party Role`（`responsibleRoleRef` 或合同上的 `roleRefs`）必须属于凭证自身的 Context，且 `contract` 不可重复绑定或绑定超过 2 个签约方。`validateEvidence` 同时强制 `rfp` 与未应征 `rfp` 的独立 `proposal` 方可使用 `anchorRef` 锚定 Domain 参与方。
- **标准 `timeRole`**：同一实体内每种 `timeRole`（`start`、`deadline`、`occurrence`）最多出现一次，必须匹配凭证自身合法时点形态与标准字段名（`rfp`/`proposal`/`fulfillment_request` 对应 `started_at`/`expired_at`，`contract` 对应 `signed_at`，`fulfillment_confirmation` 对应 `confirmed_at`，**`other_evidence` 在 FM v10 中使用 `created_at`**），且属性声明须满足 `required: true`、`keyData: true`、`valueType: 'timestamp'`。
- **属性名与来源互斥**：属性名在同一实体内唯一且符合 `lower_snake_case`（`ATTRIBUTE_NAME_PATTERN`），`label` 与 `meaning` 非空。`source` 支持 `request-input`、`result-fact`、`contract-term`、`domain-source`、`preceding-evidence` 与新增的 `capability-output`，且 `source` 与 `derivedByRuleRef` 严格互斥；`validateAttributeSource` 校验 `capability-output` 必须通过 `references` 或 `callbackRoleRefs` 连通目标 `domain`/`third_party` Role，且输出类型与属性 `valueType` 完全一致。
- **异步履约与回调 Role**：`fulfillment_request` 可声明 `fulfillmentAction` 与 `asyncAcceptance: true`；`fulfillment_confirmation` 可声明 `callbackRoleRefs`，`validateEvidence` 要求其指向同一 Context 下不重复的 `third_party` Role。

### 2.3 Role 能力契约（`CapabilityOperationSchema`）

在 FM v10 中，`role.domain` 与 `role.third_party` 通过 `capabilities` 数组声明对外可调用或异步回调的操作契约（而 `party`/`context`/`evidence` 角色禁止声明 `capabilities`）：
- 每项操作包含 `lower_snake_case` `name`、非空 `label`/`description`、`inputs`、**至少一项 `outputs`**、`idempotency`（`none` / `natural-key` / `idempotency-key`）以及 `errors`。
- 每个能力错误通过 `CapabilityErrorCodeSchema`（大写蛇形编码）描述，其 `httpStatus` 严格限定为 `409 | 422 | 502 | 503`，并附带 `retryable` 标记供测试投影与拒绝故事引用。

---

## 3. 关系、CEL 规则、故事与来源追溯

### 3.1 关系语义（`relationship.ts` & `validateRelationship.ts`）

- 禁止自环（`relationship.self`）与合同直连合同（`relationship.contractPair`）。`flowKind` 可选 `primary`、`breach_compensation`、`escalation` 三值，缺省按 `primary` 语义读取而不物化默认值。
- **`plays_role`**：禁止声明基数与非 `primary` 的 `flowKind`；端点白名单为 `party -> role.party`、`contract context -> role.context`、`跨 Context moment evidence -> role.evidence` 或 `同 Context role.context -> role.evidence`（`domain` 与 `third_party` Role 不可参与 `plays_role`）。
- **`references`**：`evidence` 可指向其他 `evidence`、已归属 `domain` Context 的 `participant` 或非 `party` 的边界 Role，`thing` 可指向同一 `domain` Context 的 `participant`。同一 `fulfillment_confirmation` 与其确认的 `fulfillment_request` 不可由同一 `Party Role` 承担责任；`breach_compensation` 与 `terminalRemedyKind`（`lawsuit` / `arbitration` / `contract_termination`）均不得跨合约 Context 配对。

### 3.2 CEL 规则与触发器（`rule.ts` & `validateRule.ts` & `validateRuleTrigger.ts`）

- 六类规则分为 **值派生型** `derivation` 与五类 **布尔判定型**（`precondition`、`invariant`、`eligibility`、`completion`、`breach`）。
- 仅 `derivation` 允许且必须声明 `target`（且不可声明 `trigger`），属性的 `derivedByRuleRef` 必须与同 Context 下 `derivation.target` 双向精确对齐；其余五类必须声明 `resultType: 'bool'` 与匹配的 `trigger.event`（`precondition`/`eligibility` 限 `before_emit`；`invariant`/`completion` 限 `on_emit`；`breach` 限 `on_emit` 或 `on_deadline`）。
- `completion` 及 `on_emit` 形态的 `breach` 规则还必须声明 `trigger.requestRef`，并经 `ruleTriggerIssues` 验证 `subjectRef` 确认该 `fulfillment_request`；`bindings` 中每项绑定严格互斥 `{ ref, cardinality? }` 与 `{ type }`。

### 3.3 领域故事（`story.ts` & `validateStory.ts`）

- **三类故事**：`STORY_KINDS` 包含 `primary`（主履约）、`breach_branch`（违约分支，必须声明 `forkedFrom` 并可指向父故事分支点与触发规则）与 **`negative`**（负向拒绝场景，用于驱动黑盒负面契约测试与 Fuzz 覆盖）。
- **Fixtures 与步骤时钟约束**：`fixtures` 在故事开篇提供可读 Domain 参与方初始数据种子；`steps` 要求单调业务时钟（带显式时区偏移的 RFC 3339 时间戳）、唯一步骤 ID 与序号，`basedOn` 及 `pathParameters` 仅能引用前置 `fixture` 或早于/等于当前业务时钟的成功步骤。`inputs` 覆盖与 `expect.capabilityError`（须匹配已绑定 Role 操作的 `errorCode` 与 `httpStatus`）均仅允许在显式 `expectedStatus >= 400` 时使用。

### 3.4 协议条文分类与原文追溯（`clause.ts` & `provenance.ts`）

- 阅读契约将条文划分为 `business`（业务逻辑 -> 凭证）、`domain`（领域逻辑 -> 领域对象）与 `boilerplate`（纯法务条款 -> 不进模型）三类；该分类仅供抽取评审与录入编译器使用，不污染建模核心图。
- `manifest.sourceDocument` 可携带协议全文与按序切片的 `clauses`，实体上可附带 `sourceSnippet` 指向局部出处，两者均为作者私有材料，其 `charStart` / `charEnd` UTF-16 字符区间由 Zod 严格校验。

---

## 4. 校验契约与全仓复用边界

```text
输入 JSON 对象
   │
   ├─► DomainModelDocumentSyntaxSchema.safeParse(input)   ──► 仅语法与结构校验（用于桌面渐进编辑与草稿持久化）
   │
   └─► strictValidateDomainModel(input) / assertValidDomainModel(input)
         ├─ mapZodIssues(...) 映射 Zod 原始错误到闭合 ValidationCode（含 path / message / objectId）
         └─ dedupeIssues(...) 去重，绝不修改或归一化调用方输入对象
```

1. **Runtime 权威与外部 JSON Schema 契约**：TypeScript 类型直接由 Zod Schema 通过 `z.infer` 推导（`@evidence-poc/evidence-schema` 依赖 `zod` 与 `fast-json-stable-stringify`），同时 `libs/evidence-schema/schemas/` 目录随包提供 `model.schema.json`、`entity.schema.json`、`relationship.schema.json`、`rule.schema.json`、`story.schema.json`、`compiled-model.schema.json` 与 `traceability.schema.json` 供外部工具消费。
2. **静态门禁复用策略**：`strictValidateDomainModel` / `assertValidDomainModel` 不执行 CEL 表达式或 HTTP 调用（这些下沉至 `evidence-model-core` 与 `evidence-acceptance`），被 Core 的 `buildFmCheckReport`（`FM_CHECK_VERSION = 6`）、CLI `compile` / `lineage`、API `projector` 以及交互会话 `createModelSession().validate()` 直接复用；而桌面端渐进保存（`projectIpc` `enqueuePersistence`）仅执行语法校验，会话编辑过程中也允许暂未完备的中间草稿存在。
