---
title: evidence-schema 契约库
description: FM 语法、AST 类型、JSON Schema 生成与 model-core 的校验分工。
docType: library
nxProjects:
  - evidence-schema
nxTargets:
  - evidence-schema:build
  - evidence-schema:test
  - evidence-schema:typecheck
  - evidence-schema:lint
covers:
  - libs/evidence-schema/src/index.ts
  - libs/evidence-schema/schemas/*.schema.json
---

# `evidence-schema` 契约库

`@evidence/schema` 定义桌面端、CLI 和服务端共用的 FM 语法、AST 类型与值约束。`@evidence/model-core` 在解析文档后检查跨对象引用和关系。

- **运行环境**：零 Node / DOM 依赖，可在浏览器、Electron 渲染进程与 Node 服务端直接导入；包边界禁止依赖任何上层库（`onlyDependOnLibsWithTags: []`）。
- **源码与契约**：[`libs/evidence-schema`](https://github.com/evidence-modeling/Evidence/tree/main/libs/evidence-schema) · 随包发布 12 份正式 JSON Schema（`libs/evidence-schema/schemas/*.schema.json`）。

交付契约的维护者从 `@evidence/schema` 导入 `generateContractSchema(kind, schema)`，从运行时定义生成固定文件名 `<kind>.schema.json` 的 JSON Schema。`readContract(schema, input, code)` 校验 JSON 数据与结构，`contractSchemaArtifacts(...schemas)` 按 Schema 的 `$id` 生成文件名和内容。

### 明确非目标（Non-Goals）

为保持底层契约纯净与确定性，本包**刻意不包含**以下能力：

- **磁盘读写与路径安全**：由 `evidence-model-io`（`platform:node`）负责。
- **CEL 表达式求值与类型检查**：由 `evidence-cel` 负责。
- **追溯链与作用域完备性**由 `evidence-model-core` 负责，编辑算子归属 `evidence-model-session`。
- **OpenAPI 3.1 / HTTP 验收投影**：由 `evidence-api` 与 `evidence-acceptance` 负责。

## 1. 最小可运行闭环

下面的自包含示例展示了如何创建一个最小合同上下文模型，执行两段式静态校验，并在失败时读取结构化错误码：

```ts
import { createEmptyDomainModel, prettyCanonicalJson } from '@evidence/schema';
import { DomainModelValidationError, assertValidDomainModel, strictValidateDomainModel } from '@evidence/model-core';

const contractContextId = 'c4ba2d7b-cf05-58b9-95e4-d24365c36c34';
const contractEvidenceId = '7a1f3e20-9b44-4c68-8f12-1e3a9d5b6c01';

const model = createEmptyDomainModel({
  id: 'commodity-order',
  name: 'Commodity Order',
  entryContextRefs: [contractContextId],
});

model.entities.push(
  {
    type: 'entity',
    id: contractContextId,
    key: 'context.commodity-order',
    name: 'Commodity Order Context',
    label: '商品采购合同',
    category: 'context',
    kind: 'contract',
  },
  {
    type: 'entity',
    id: contractEvidenceId,
    key: 'evidence.commodity-order-contract',
    name: 'Commodity Order Contract',
    label: '商品采购合同单',
    category: 'evidence',
    kind: 'contract',
    contextRef: contractContextId,
    attributes: [
      {
        name: 'signed_at',
        label: '签约时间',
        meaning: '双方签署确认订单生效的时刻',
        valueType: 'timestamp',
        timeRole: 'occurrence',
        required: true,
        keyData: true,
      },
    ],
  },
);

// 1) 非抛出式校验：适合表单、MCP 工具返回结构化诊断
const result = strictValidateDomainModel(model);
console.log(result);
// => { valid: true, issues: [] }

// 2) 断言式校验：不合法时抛出 DomainModelValidationError（不修改原对象）
try {
  assertValidDomainModel(model);
  console.log(prettyCanonicalJson(model.manifest));
} catch (err) {
  if (err instanceof DomainModelValidationError) {
    for (const issue of err.issues) {
      console.error(`${issue.path} [${issue.code}]: ${issue.message}`);
    }
  }
}
```

> **校验不变量**：`strictValidateDomainModel` 与 `assertValidDomainModel` 不会归一化或修改调用方传入的对象；若只需快速判断顶层形态，可先调用廉价守卫 `isDomainModelDocumentShape(input)`。

## 2. 常见误用对比（Do / Don't）

FM 的静态校验直接编码了履约建模法的业务不变量。下面 6 组对比覆盖了集成与建模时最容易触发校验报错的场景：

| 主题                         | 推荐写法（Do）                                                                                                                                                                    | 避免写法（Don't）                                                                              | 对应约束 / 错误码                                                   |
| :--------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------- | :------------------------------------------------------------------ |
| **`id` 与 `key` 分工**       | 用小写 UUID 作为 `id` 及所有 `contextRef` / `sourceRef` / `targetRef` 引用；用符合 `DOMAIN_ID_PATTERN` 的唯一业务键 `key` 派生路由与文件名，改名时通过 `upsert_entities` 同步迁移 | 把 `key` 填进引用字段，或直接手工修改 `key` 导致故事路径参数失联                               | `id.invalid`、`key.duplicate`                                       |
| **凭证扮演 `role.evidence`** | 仅允许**时刻型**凭证（`contract`、`fulfillment_confirmation`、`other_evidence`）通过 `plays_role` 扮演跨上下文的 `role.evidence`                                                  | 让时段型凭证（`rfp`、`proposal`、`fulfillment_request`）扮演 `role.evidence`                   | `relationship.playsRole.momentOnly`                                 |
| **规范时间属性 `timeRole`**  | 严格使用规范命名（时段：`started_at` / `expired_at`；时刻：`signed_at` / `confirmed_at` / `created_at`），并同时声明 `valueType: "timestamp"`、`required: true`、`keyData: true`  | 给带 `timeRole` 的属性自造名称（如 `order_time`），或漏设 `timestamp` / `required` / `keyData` | `attribute.time.nonCanonicalName`、`attribute.time.notKeyTimestamp` |
| **属性来源互斥**             | 同一属性要么通过 `source` 声明直接来源（或 `capability-output`），要么通过 `derivedByRuleRef` 指向 `derivation` 规则做计算/类型转换                                               | 在同一属性上同时声明 `source` 与 `derivedByRuleRef`，或用直接来源跨类型拷贝                    | `attribute.source`、`attribute.capabilitySource.conflict`           |
| **履约请求与确认权责分离**   | 让 `fulfillment_confirmation` 与其对应的 `fulfillment_request` 拥有不同的 `responsibleRoleRef`（履约方与确认方分离）                                                              | 让同一个 `role.party` 既发起请求又自行确认履约完成                                             | `relationship.fulfillment.sameResponsibleRole`                      |
| **严格 AST 边界**            | 仅向 AST 对象写入 Schema 声明的字段；画布坐标、分组折叠等 UI 状态保存在外部元数据层                                                                                               | 在 `EntityAST` / `RuleAST` / `manifest` 中混入未声明的自定义字段                               | `entity.unknownField`（`.strict()` 拦截）                           |

## 3. 核心能力速查

从 `@evidence/schema` 导入构造函数、`DomainModelDocumentSyntaxSchema`、`canonicalStepRef` 和值类型守卫。从 `@evidence/model-core` 导入全量校验、编辑预检和领域查询。

### 3.1 文档构造与两段式校验

- **构造与形态守卫**：`DomainModelManifestSchema`、`createEmptyDomainModel`、`isDomainModelDocumentShape`、`isDomainModelManifest`。
- **全量校验**：`DomainModelDocumentSyntaxSchema`（语法 `.strict()` 校验）、`DomainModelDocumentSchema`（语法 + 语义 `superRefine`）、`strictValidateDomainModel`、`assertValidDomainModel`、`DomainModelValidationError`。
- **细粒度预检（供编辑器与算子复用）**：`entityPlacementIssues`、`isAllowedRoleContext`、`validateAttributeSource`、`isAllowedPlaysRoleEndpoints`、`isAllowedReferenceEndpoints`、`isAllowedSignsEndpoints`、`referenceConstraintIssues`、`signingContextsOf`、`ruleTriggerIssues`。

### 3.2 纯只读领域查询

所有查询均为无副作用纯函数，保证画布、侧边栏、台账与门禁传感器口径一致：

- 从 `@evidence/model-core` 导入生命周期查询 `lifecycleStageOf`、`evidenceStageOf`、`LIFECYCLE_STAGES` 和关键数据分类 `classifyKeyDataSource`、`isKeyDataDecisionOwed`、`KEY_DATA_SOURCE_LABELS`。
- **领域聚合与故事血缘**：`domainHierarchy(doc, domainContext)`、`isDomainParticipant`、`storyLineageSteps`、`storyLineageFixtures`、`listStoryWorkObjects`。

### 3.3 实体类型守卫与时间原语

- **实体判别**：`isContextEntity`、`isContractContext`、`isEvidenceEntity`、`isContractEntity`、`isFulfillmentRequest`、`isFulfillmentConfirmation`、`isEvidenceMoment`、`isParticipantEntity`、`isRoleEntity`、`isPartyRole`、`isCapabilityRole`、`entitySignature`、`entityKindLabel`。
- **时间属性工具**：`EVIDENCE_TIME_ATTRIBUTES`、`evidenceTimeRolesOf`、`timeAttributeOf`、`canonicalTimeAttributeName`、`canonicalTimeRoleForName`。

### 3.4 原语、规范序列化与 JSON Pointer

- **标识与值类型**：`DomainIdSchema`、`EntityIdSchema`、`EntityKeySchema`、`AttributeNameSchema`、`CEL_VARIABLE_PATTERN`、`VALUE_TYPE_NAMES`。
- 从 `@evidence/delivery-contracts` 导入 `HTTP_VALUE_SCHEMAS`、`workspaceConfigSchema` 和 `implementationQuerySchema`。
- `prettyCanonicalJson` 和 `compactCanonicalJson` 按键排序，保证哈希和 Git 差异稳定。`escapeJsonPointerSegment` 和 `unescapeJsonPointerSegment` 负责 JSON Pointer 片段的转义和还原。
- 试算和重放使用的 `JsonPatchSchema` 和 `JsonPatchOperation` 从 `@evidence/model-session/contracts` 导入。

### 3.5 外部协作契约与正式 JSON Schema

- `@evidence/model-session/contracts` 提供凭证角色化、流程重命名、生长和追溯算子的输入契约，包括 `RoleifyConfirmationIntentSchema`、`FlowRenameRequestSchema` 和 `FlowRenameCommitSchema`。

旧工作区如果保存过资料原文或摘录，请先备份，再从 `.evidence/model/model.json` 移除 `sourceDocument`、从实体 JSON 移除 `sourceSnippet`。严格校验会拒绝这些已移除的字段。业务字段的取值来源和派生规则不受影响。

- **随包发布的 8 份 JSON Schema**（`libs/evidence-schema/schemas/`）：`model.schema.json`、`entity.schema.json`、`relationship.schema.json`、`rule.schema.json`、`assumption.schema.json`、`dispute-playback.schema.json`、`domain-story.schema.json`、`read-story.schema.json`、`story.schema.json`、`journey.schema.json`、`compiled-model.schema.json`、`traceability.schema.json`。发布文件由 Zod v4 的 `z.toJSONSchema()` 生成，不手工编辑；修改契约后运行 `pnpm schemas:generate` 并提交生成文件。跨文档引用等图语义仍由 `strictValidateDomainModel()` 检查。

## 4. 高频 `ValidationCode` 排查表

`strictValidateDomainModel` 返回的每条 `ValidationIssue` 均包含 `code`、`path`、`message` 与可选的 `objectId`：

| `ValidationCode`                                                     | 典型触发原因                                                                               | 修复方向                                                                   |
| :------------------------------------------------------------------- | :----------------------------------------------------------------------------------------- | :------------------------------------------------------------------------- |
| `id.invalid` / `id.duplicate` / `key.duplicate`                      | 实体 `id` 非小写 UUID，或模型内 `id` / `key` 冲突                                          | 为实体生成标准小写 UUID，保持 `key` 全模型唯一                             |
| `entity.unknownField`                                                | 实体或子对象包含 Schema 未声明的多余字段                                                   | 删除多余字段，UI 辅助数据不要混入模型源文件                                |
| `entity.contextRef.missing` / `entity.contextRef.forbidden`          | 非 Context 实体缺失合法 `contextRef`，或 `context` 自身声明了 `contextRef`                 | `participant` / `role` 必须归属合法上下文；`context` 不得设置 `contextRef` |
| `attribute.time.nonCanonicalName` / `attribute.time.notKeyTimestamp` | 时间属性命名不符合凭证类型规范，或未满足 `timestamp + required + keyData`                  | 改用 `EVIDENCE_TIME_ATTRIBUTES` 对应名称，并补齐三个标记                   |
| `attribute.source` / `attribute.capabilitySource.unlinked`           | `source` 与 `derivedByRuleRef` 冲突、类型不匹配，或 `capability-output` 未关联对应能力角色 | 二选一声明来源；引用能力输出前先建立 `references` 或 `callbackRoleRefs`    |
| `relationship.playsRole.momentOnly`                                  | 时段型凭证尝试扮演 `role.evidence`                                                         | 改为由时刻型凭证（如 `fulfillment_confirmation`）扮演该凭证角色            |
| `relationship.contractPair`                                          | 两个 `evidence.contract` 直接相连                                                          | 通过 `plays_role` 经由 `role.context` 或 `role.evidence` 建立跨合同协作    |
| `relationship.fulfillment.sameResponsibleRole`                       | 履约确认与履约请求共享同一 `responsibleRoleRef`                                            | 为请求方与确认方分配不同的 `role.party`                                    |
| `rule.derivation.mismatch` / `rule.derivation.context`               | 派生规则目标属性未回指 `derivedByRuleRef`，或跨上下文派生越界                              | 保证 `rule.target` 与属性 `derivedByRuleRef` 双向一致并位于合法上下文      |
| `story.fork` / `story.reference`                                     | `breach_branch` 缺少有效 `forkedFrom`，或步骤引用了不存在的本地/父分支步骤                 | 补齐 `forkedFrom: { storyId, stepId }`，跨分支引用使用 `storyId#stepId`    |

## 5. 开发与验证命令

本包的所有构建、测试、类型检查与代码规范均收敛为 Nx targets：

```sh
pnpm nx build evidence-schema
pnpm nx test evidence-schema
pnpm nx typecheck evidence-schema
pnpm nx lint evidence-schema
```

## 延伸阅读

- [模块一：Schema 契约与工作区 IO](/architecture/schema-and-io) — 了解 `evidence-schema` 与 `evidence-model-io` 在整条流水线中的边界与协作。
- [DSL 与 JSON Schema 参考](/reference/dsl-schema) — 查阅 `.evidence/model/` 磁盘文件结构与各字段语义。
- [履约建模法与 `plays_role`](/concepts/fulfillment-101) — 理解时刻/时段划分、权责分离与跨合同协作的领域动机。
