---
type: concept
title: 关键数据、派生与来源追溯
description: 解析十类来源分类词表（含 capability-output）、关键数据台账、attributeSources 预检、Native CEL scoped AST 血缘以及 sourceSnippet/业务时间边界。
tags: [key-data, provider, provenance, ledger, lineage, business-time, sensors]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-06T09:02:30.306Z
sources:
  - id: openwiki-source-907db0a62784e18d1d287ccf
    resource: repo://libs/desktop/feature-inspector/src/inspector/KeyDataProvenanceView.tsx
  - id: openwiki-source-6cc38c2243cbfe09af6a689e
    resource: repo://libs/evidence-agent-sensors/src/sensors/native/nativeKeyDataAudit.ts
  - id: openwiki-source-1dfebe4ac03aac402d4eeba9
    resource: repo://libs/evidence-agent-sensors/src/sensors/native/nativeSensors.ts
  - id: openwiki-source-961040e0ec25738ab11121de
    resource: repo://libs/evidence-agent-sensors/src/sensors/sensorReport.spec.ts
  - id: openwiki-source-2da2689c8b8685a06790cacd
    resource: repo://libs/evidence-agent-sensors/src/sensors/sensorReport.ts
  - id: openwiki-source-ece7f3389ee03e6d65881863
    resource: repo://libs/evidence-agent/src/story/flowStoryProjector.ts
  - id: openwiki-source-1bcdd5bda2c60a0dc3de3aef
    resource: repo://libs/evidence-api/src/projection/modelDelivery.ts
  - id: openwiki-source-c72f3ae3bdeedab3b69531aa
    resource: repo://libs/evidence-ingestion/src/compileDraft.ts
  - id: openwiki-source-bab9cd022cd0c06c4edacf32
    resource: repo://libs/evidence-model-core/src/diff/modelDiff.ts
  - id: openwiki-source-3eab2ef500227664eb92f072
    resource: repo://libs/evidence-model-core/src/keyData/attributeSources.ts
  - id: openwiki-source-f4983b717b76eb5f0cfd69e1
    resource: repo://libs/evidence-model-core/src/keyData/keyDataLedger.spec.ts
  - id: openwiki-source-affb6c00c48ce99fa8d2ada0
    resource: repo://libs/evidence-model-core/src/keyData/keyDataLedger.ts
  - id: openwiki-source-35f4d5105c6f22bfa6348c97
    resource: repo://libs/evidence-model-core/src/mutations/fieldSource.ts
  - id: openwiki-source-9008514a60858ff717f539ab
    resource: repo://libs/evidence-model-core/src/validation/fmCheck.ts
  - id: openwiki-source-bb6561cac02f8a21961ea926
    resource: repo://libs/evidence-model-core/src/validation/scope.ts
  - id: openwiki-source-94d8041b675559a722964cce
    resource: repo://libs/evidence-model-core/src/validation/traceability.ts
  - id: openwiki-source-bb644615eda76f5d0dfe5de9
    resource: repo://libs/evidence-schema/src/model/clause.ts
  - id: openwiki-source-8b53e11e448e84683dfc92bb
    resource: repo://libs/evidence-schema/src/model/entity.ts
  - id: openwiki-source-aa919b70c2d3e9a252f9af40
    resource: repo://libs/evidence-schema/src/model/provenance.ts
  - id: openwiki-source-e68739f406cbfc417aa82256
    resource: repo://libs/evidence-schema/src/queries/keyDataSource.spec.ts
  - id: openwiki-source-6417a58871bb0404de4baae3
    resource: repo://libs/evidence-schema/src/queries/keyDataSource.ts
  - id: openwiki-source-44f2685b1c7e74b441f87486
    resource: repo://libs/evidence-schema/src/validation/validateAttribute.ts
  - id: openwiki-source-a95bfdec9319d9f3e59bd06e
    resource: repo://libs/evidence-schema/src/validation/validateAttributeSource.spec.ts
  - id: openwiki-source-6a3699c1d51070355b8c55a1
    resource: repo://libs/evidence-schema/src/validation/validateAttributeSource.ts
generated: { by: "pi", at: "2026-12-06T09:02:30.306Z" }
---

# 关键数据、派生与来源追溯

在 Evidence Framework 中，四个常被混为一谈的机制各自承担严格独立职责：`keyData` 标记决定字段是否进入关键数据台账；来源分类（`KeyDataSourceKind`）解释值的业务提供方；血缘分析（Lineage / `analyzeTraceability`）校验 CEL 公式与直接引用的模型读取与无环约束；`sourceSnippet` 则记录元素源自哪句原文。前后端执行正确性必须通过导出契约与黑盒 HTTP 验收验证，静态台账与追溯均不替代运行时测试。

---

## 1. 十类来源词表与分类顺序

`@evidence-poc/evidence-schema` 在 `queries/keyDataSource.ts` 中通过闭合词表单源声明全部 **10 类**关键数据来源及其标签与 `resolved` 状态：

| 来源类别（`KeyDataSourceKind`） | 中文标签 | `resolved` | 说明与触发条件 |
| --- | --- | --- | --- |
| `derived` | 派生规则（Derived） | `true` | 属性声明 `derivedByRuleRef`，通过派生规则计算得来 |
| `capability-output` | 能力操作输出 | `true` | 属性 `source.kind = 'capability-output'`，来自关联 Role 能力操作输出 |
| `contract-term` | 合同参数（Contract Term） | `true` | `evidence.contract` 默认或显式引用合同字段 |
| `domain-source` | 领域对象（Domain Source） | `true` | `participant`（已归属 Domain Context）或显式 `domain-source` 引用 |
| `negotiation-source` | 协商来源（Negotiation Source） | `true` | `evidence.rfp` 与 `evidence.proposal` 协商凭据字段 |
| `preceding-evidence` | 前序凭证（Preceding Evidence） | `true` | 显式 `preceding-evidence` 引用前置凭证字段 |
| `result-fact` | 结果事实（Result Fact） | `true` | `fulfillment_confirmation`/`other_evidence` 的 `timeRole: occurrence` 或显式 `result-fact` |
| `request-input` | 请求形成事实（Request Input） | `true` | `fulfillment_request` 的 `timeRole: start` 或显式 `request-input` |
| `needs-decision` | 待决（Decision Owed） | `false` | 请求/确认未声明来源且非标准起始/发生时间，或来源校验未通过被降级 |
| `other` | 未归类（Other） | `false` | 兜底类别：`isKeyDataResolved('other') === false`，同时 `isKeyDataDecisionOwed('other') === false` |

- **分类优先级**：`classifyKeyDataSource` 首先检查 `attribute.derivedByRuleRef`，再检查显式 `attribute.source?.kind`；未声明显式来源时，`contract` 归 `contract-term`，`participant` 归 `domain-source`，`rfp`/`proposal` 归 `negotiation-source`，`fulfillment_request` **仅当 `timeRole === 'start'` 时归为 `request-input`**（`deadline` 及其他字段仍为 `needs-decision`），`fulfillment_confirmation`/`other_evidence` **仅当 `timeRole === 'occurrence'` 时归为 `result-fact`**（不再默认所有确认字段均为结果事实，也不按字段名猜测）。
- **来源合法性预检（`inspectAttributeSources`）**：`buildKeyDataLedger` 在建账前先调用 `inspectAttributeSources`（基于 `validateAttributeSource` 与来源引用链成环检查）。若显式 `attribute.source` 不存在、目标类别错误、未连通 `capability-output` Role、类型不一致或形成引用环，`inspectAttributeSources` 会发出 `ATTRIBUTE_SOURCE_UNVERIFIED` 建议，并且**台账将其强行降级为 `needs-decision`（`decisionOwed: true`）**，防止损坏的来源声明伪装成已解决项。
- **台账仅纳入 `keyData === true`**：`buildKeyDataLedger` 只将显式标记 `keyData === true` 的属性纳入统计；每条 `derived` 记录附带 `ruleRef`、`expression` 与由 `rule.bindings` 解析出的 `providers`（含对象 `ref`/可选 `cardinality` 或运行时 `valueType`），`capability-output` 与引用型来源（`contract-term`/`domain-source`/`preceding-evidence`）同样展开对应 `providers`。

---

## 2. 同一台账，多端协同与门禁口径

- **编辑与审计共用单一真相**：检查器组件 `KeyDataProvenanceView`、原生审计 `runNativeKeyDataAudit` 与 `modelDiff` diff 均直接消费 `buildKeyDataLedger`。画布与 AI 工具通过 `bindKeyDataSourceMutator` 写入结构化 `attribute.source` 或经 CEL 解析/校验新增与更新派生规则（支持从能力输出直接 `createFromOutput` 补齐属性）；先验证替换来源再删除旧 `derivation` 规则，且仅在当前修改新增血缘错误时拒绝提交。
- **汇总与阶段门禁边界（`sensorReport.ts`）**：`keyDataSummaryOf` 生成 `totalItems`、`resolvedCount = max(0, totalItems - unresolved.length)`、`decisionOwedCount` 与上限 40 项的 `unresolvedItems`（全解决时产出 `info KEY_DATA_RESOLVED`，存在待决时最多产出 40 条 `warn KEY_DATA_DECISION_OWED`）。报告级 `passed` 仅统计 `block` 数量（待决决策不阻塞常规检查），而 **`isStageGateReady` 同时要求 `stageGate.passed === true`、`decisionOwedCount === 0`、`blockCount === 0` 且无未覆盖实体或破坏性变更**——因此未决提供方会关闭发布门禁，已解决计数本身也不证明业务充分性。
- **分支 Diff 漂移跟踪**：`diffDomainModels` 为基线与目标快照分别重建台账，逐项对比 `source`、规则与表达式变化并输出 `hasKeyDataDrift` 及双方 `decisionOwed` 计数。

---

## 3. 业务时间（FM v10）

FM v10 通过属性上的 `timeRole: 'start' | 'deadline' | 'occurrence'` 标记真实命名的业务时间字段，要求同一实体内 `timeRole` 唯一、匹配凭证时间形态与标准字段名（其中 `other_evidence` 在 FM v10 规范为 `created_at`）且属性必须为 `required: true, keyData: true, valueType: 'timestamp'`；错误声明由 Schema 静态检查拒绝，缺失必需时间字段则由 `scope` 完备性检查报告。

---

## 4. Native CEL Scoped AST 的血缘分析（`traceability.ts`）

- **词法作用域遍历**：`extractRuleAttributeAccesses` 直接编译 `@evidence-poc/evidence-cel` AST 并运行 `walkCelAst` / `resolveCelReference` 追踪宏作用域，`a.field`、`a['field']` 与可选访问均可解析回模型 `binding.ref`；`many` 绑定必须通过集合宏遍历且禁止与 `one` 混用，动态下标访问被拒绝，字符串字面量不会产生虚假读取，语法 `ParseError` 交由 CEL 静态诊断而不重复噪音。
- **图构建与一致性约束**：`analyzeTraceability` 将派生规则读写、非派生条件规则读访问与验证通过的直接来源引用边（携带 `sourceKind`）合并为稳定排序的 `TraceabilityDocument`，拒绝未知属性读取、绑定实体不匹配、多规则写入同一目标、属性 `derivedByRuleRef` 与 `derivation.target` 双向不一致及依赖环（`attribute lineage cycle`）。
- **关键派生读数与标量建模纪律**：`keyData: true` 的派生属性必须至少读取一项模型实体属性，且 `rule.bindings` 中**表达式实际用到的纯标量绑定（`'type' in binding`）必须改建为实体属性**；未在表达式中使用的声明不误报，此约束也并不自动将内联数字字面量判定为隐藏提供方。
- **与台账的分工**：`lineage` 错误进入 `fmCheck.errors`，导致 `check_fm` / `FM_INCONSISTENT` 阻断；提供方待决仅进入 `audit_key_data` 警告（`KEY_DATA_DECISION_OWED`），两者正交不可互替。

---

## 5. 原文条款与元素级来源追溯

- **条款阅读与录入编译**：录入前的 `ClauseAnnotation` 将合同原文逐句分类为 `business`（业务逻辑 -> 业务凭证）、`domain`（领域逻辑 -> 领域对象）与 `boilerplate`（纯法务条款 -> 不进模型）；`compileDraft`（`libs/evidence-ingestion`）将元素上的 `provenance` 复制为 `entity.sourceSnippet`（支持条款号与 UTF-16 字符范围校验），将全文与条款目录保存到 `manifest.sourceDocument`（草稿属性本身不携带独立来源字段）。
- **审查与对外暴露边界**：`runNativeSensors` 只分析磁盘模型本身而不对照访谈记录（`interview` 仅作为来源类型标注，`sourceSnippet` 是模型元素的辅助阅读线索）；对外生成的 `ModelDelivery`（OpenAPI 3.1 + 路由契约）与 `flowStoryProjector` 基于模型投影字段构造，不会将 `sourceDocument` 或 `sourceSnippet` 作为公开接口字段输出。

---

## 6. 相关页面

- [FM DSL（FM v10）与静态校验体系](./fm-dsl.md)
- [原生传感器与阶段门禁](../agents/sensor-orchestration.md)
- [业务泳道画布与属性检查器](../desktop/canvas-and-inspector.md)
- [静态检查、完备性与 CEL 仿真](../model/checks-and-simulation.md)
