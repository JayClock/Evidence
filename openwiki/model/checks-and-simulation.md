---
type: pipeline
title: 静态门禁、CEL 与样例求值
description: 解析 FM v10 静态报告 v6（一致性 vs 范围完备性）、原生 CEL 编译与精确整数边界、瞬态 Oracle、Story 业务轨迹/What-If 推演与 StoryDrift 检测。
tags: [validation, check, cel, examples, traceability, what-if, drift]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-06T09:02:30.306Z
sources:
  - id: openwiki-source-52a825b501b0001cef1b2ecc
    resource: repo://apps/cli/src/commands/check.ts
  - id: openwiki-source-64a2b18876b184e07c424672
    resource: repo://apps/cli/src/commands/model.ts
  - id: openwiki-source-69d58f985d20203ea0c2f899
    resource: repo://apps/cli/src/router.ts
  - id: openwiki-source-55138c775f581f8c989ca7dc
    resource: repo://apps/desktop/src/main/agentRuntime.ts
  - id: openwiki-source-8a985fe113b4313884662500
    resource: repo://apps/desktop/src/main/artifactPipeline.ts
  - id: openwiki-source-694f14a9d64dcf9f23bb8a3b
    resource: repo://apps/desktop/src/renderer/state/useSensorsState.ts
  - id: openwiki-source-74d7b554a01c3f371dc93772
    resource: repo://libs/desktop/feature-story/src/state/journeyPreview.ts
  - id: openwiki-source-245f4a200cbde2a0d89ec4b6
    resource: repo://libs/desktop/feature-story/src/state/useStoryPlayback.ts
  - id: openwiki-source-754dc32516e89c8397127a98
    resource: repo://libs/evidence-acceptance/src/pipelines/renderDeliverables.ts
  - id: openwiki-source-2da2689c8b8685a06790cacd
    resource: repo://libs/evidence-agent-sensors/src/sensors/sensorReport.ts
  - id: openwiki-source-e3dc1e37e05da126ce2513f8
    resource: repo://libs/evidence-cel/src/engine/exampleEvaluator.ts
  - id: openwiki-source-72fcf3ae8a9f74ca441bbc13
    resource: repo://libs/evidence-cel/src/values/codec.ts
  - id: openwiki-source-59ccb45c10b28a0260d835c3
    resource: repo://libs/evidence-cel/src/values/validate.ts
  - id: openwiki-source-6bde6f92cbd36f67100d6ded
    resource: repo://libs/evidence-model-core/src/diff/storyDrift.ts
  - id: openwiki-source-f201ffc0ff01adb8f2133181
    resource: repo://libs/evidence-model-core/src/trace/storyResolver.ts
  - id: openwiki-source-3e7834b533bab2b333114bd2
    resource: repo://libs/evidence-model-core/src/trace/whatIfScenario.ts
  - id: openwiki-source-1375ef32da94e5a47494a6c0
    resource: repo://libs/evidence-model-core/src/validation/breachFlow.ts
  - id: openwiki-source-9008514a60858ff717f539ab
    resource: repo://libs/evidence-model-core/src/validation/fmCheck.ts
  - id: openwiki-source-f1f4a36fd7c708ebe345d142
    resource: repo://libs/evidence-model-core/src/validation/lintRules.ts
  - id: openwiki-source-bb6561cac02f8a21961ea926
    resource: repo://libs/evidence-model-core/src/validation/scope.ts
  - id: openwiki-source-bfca71fdc96c1a1b34c96307
    resource: repo://libs/evidence-schema/src/validation/validateRelationship.ts
generated: { by: "pi", at: "2026-12-06T09:02:30.306Z" }
---

# 静态门禁、CEL 与样例求值

FM v10 源模型的静态检查（`FM_CHECK_VERSION = 6`）、原生 CEL 编译与瞬态样例 Oracle、只读 What-If 假设推演以及真实 HTTP 验收各自回答完全不同层面的问题，严禁将上游静态通过等同于后端可执行或业务签收。

---

## 1. FM Check v6：区分“静态一致性”与“范围完备性”

`buildFmCheckReport`（`libs/evidence-model-core/src/validation/fmCheck.ts`）同步聚合 `sourceIssues`、`strictValidateDomainModel`（含通过 `storyIssueLocation` 补充的故事/步骤定位信息）与 `analyzeTraceability` 血缘错误，去重形成 `staticErrors` 与 `modelValidated`：

- **Scoped Selection 交付单位**：仅当静态模型有效且传入 `scopeRefs` 时调用 `selectScope`；若遇到 `ScopeSelectionError`（如选中非 Context、重名或子切片）则记入错误。`completenessGaps` 对所选范围（或全模型）计算完备性缺口。
- **严谨的状态布尔判定**：
  - 若 `currentDigest()` 返回值不同于检查起始 `modelDigest`，则将 `inputChanged` 置为 `true` 并追加错误。
  - `consistent = (staticErrors.length === 0 && !inputChanged)`。
  - `complete = scopeRefs === undefined ? null : (gaps.length === 0 && consistent)`（未指定 Scope 时为 `null` 而非 `true`）。
  - `valid = (errors.length === 0 && complete !== false)`。
- **统计与建议隔离**：`checkVersion: 6`、`humanConfirmation: 'not-asserted-by-machine'`、`testExampleCount` 仅统计声明的故事步骤数（不是 HTTP 执行数）；`advisories` 包含 Domain Role 拟人命名检查（`ROLE_DOMAIN_NAME_NOT_ANTHROPOMORPHIC`）、孤立合同 Context 提示（`CONTRACT_CONTEXT_ISOLATED`）与直接来源问题，不影响 `consistent`/`complete`/`valid`。

---

## 2. 作用域选择与完备性检查（`scope/` & `breachFlow.ts`）

- **`selectScope`**：只接受独立 Context ID（禁止重复或片段切片），保留选中 Context 子树与真实出站引用/规则依赖，**共享 `participant.party` 绝不会将无关合同拉入 Scope**，未解析的 `Context Role` 实现保留供校验拦截。
- **`completenessFindings`**：验证实体根（`domain`/`contract` 须声明根且合同须绑定 2 个不同 `Party Role` 作为其 Context 根）、每属性 `valueType` 与 `required` 完整、凭证必填 `timeRole`、履约请求/确认/权利人闭环及违约流程缺口，避免重复报告已在 `staticErrors` 中的问题。
- **`breachFlowGaps`**：对于 `flowKind !== 'primary'` 的 `references` 边，要求补偿请求或升级记录显式指向被违约 `fulfillment_request`——`breach_compensation` 源头必须为新 `fulfillment_request` 且不得成环；`escalation` 须为 `other_evidence` 并具责任角色与交接 `notes`。它仅证明结构闭合，不能越过请求自身的确认闭环，也不判断法律终局。
- **`readyScope`**：下游消费前必须重建同一 `scopeRefs`，核对 `checkVersion === 6`、`consistent === true`、`complete === true`、`valid === true`、无 `errors`/`gaps`、`inputChanged === false` 且 `contextRefs` 与当前源码一致。

---

## 3. 原生 CEL 引擎与精确整数边界

- **解析与词法 AST**：`compileCelExpression`（`libs/evidence-cel/src/engine/evaluator.ts`）使用 `@marcbachmann/cel-js`（`unlistedVariablesAreDyn: true`）直接编译并暴露 `ParseResult` 与 `walkCelAst`；`identifiers()` 排除 CEL 内建符号与宏局部变量，Timestamp 自动转换为 `Date`。
- **64 位精确整数契约**：`libs/evidence-cel/src/values/validate.ts` 与 `codec.ts` 将 `int`/`uint` 视为精确 `bigint` / `UnsignedInt`——JSON 输入允许安全整数（safe integer）或符合 CEL int64/uint64 范围的精确十进制字符串（拒绝不安全浮点数与越界格式）；`celValueToJson` 将安全范围整数还原为 JSON `number`，**超出 JS 安全整数范围的合法 int64/uint64 则保持精确十进制 `string`**，杜绝双精度静默舍入。

---

## 4. 瞬态样例 Oracle 与 What-If / 故事推演

- **瞬态编译期 Oracle（`evaluateRuleOnExample`）**：位于 `libs/evidence-cel/src/engine/exampleEvaluator.ts`，无 Node I/O 与系统时钟读取，要求显式 `RFC 3339` 格式 `asOf`；`now`/`asOf` 标量绑定强制对齐输入时点（传异值报错），按模型声明类型转换并隔离拷贝输入，评估后通过 `celValueToJson` 与 `validateTypedValue` 验证返回值及纯 JSON 可序列化性（并支持缺席证明在安全 `has()`/短路以外触发 `no_such_key` 时判定为 `false`）。它是**编译期预期生成器，并非 HTTP 模拟器**。
- **领域故事解析与业务投影（`storyResolver.ts`）**：解析继承链（`forkedFrom`）下的所有步骤与 `fixtures`，并提供 `scope: 'all' | 'business'`——`businessStorySteps` 在画布播放视图中过滤 `negative` 故事与 `expectedStatus >= 400` 的拒绝步骤，重新连续编号为业务主线步伐，而完整轨迹（`all`）继续保留负向用例与步骤哈希（`computeStepHash`）供 `renderDeliverables` 生成验收测试。
- **桌面旅程预演与 What-If 假设（`journeyPreview.ts` & `whatIfScenario.ts` & `useStoryPlayback.ts`）**：
  - `previewJourneyStep` 对当前步之前 `expectedStatus < 400` 的步骤前缀与前置 `fixtures` 求值适用规则，缺绑定跳过而不判通过。
  - `whatIfScenario` 派生自由分支运行态，校验 `WhatIfHypothesis`（输入覆写、下游补全、`omitProofs`、`asOf`/`confirmedAt` 时钟单调性），计算 `requestState`、`requestDeadline` 与 `completionGap`；在桌面端 `selectWhatIfTrigger` 只做只读评估，确认生成分支时才通过 `agentRuntime`（核验 `forkSource` 与分支时点不早于触发时点）经受控算子写入 `breach_branch` 或 `negative` 故事。
- **模型与故事漂移检测（`detectStoryDrift`）**：`libs/evidence-model-core/src/diff/storyDrift.ts` 对比改动前后模型中新增的静态诊断、`derivation` 规则变化对故事步骤的影响、新增必填输入缺失、变动的 `anchorRef` 路径参数与被删 `references` 引用的前置依赖，按 `storyId` + `stepId` + `reason` 输出确定性漂移清单。

---

## 5. CLI 与桌面入口

- **CLI**：`evidence check [--workspace <dir>] [--scope <id>] [--json]` 复用 `buildFmCheckReport` 输出共享静态报告（支持多次传入 `--scope`）。`evidence model compile / lineage` 须静态有效方可写入 `.evidence/derived/`。
- **桌面端**：`artifactPipeline` 在每次源码落盘修订后自动运行完整生成与传感器流水线，Renderer 的 `useSensorsState` 消费报告并在“诊断”面板呈现（`FM errors` 折为 `block`；`gaps`/`inputChanged`/`advisories` 折为 `warn`；已取消旧版 `FM_NO_SCENARIO`）。用户也可点击显式刷新针对当前编辑画布即时执行检测。

---

## 6. 相关页面

- [FM DSL（FM v10）与静态校验体系](../language/fm-dsl.md)
- [关键数据、派生与来源追溯](../language/key-data-and-provenance.md)
- [受控模型变更、会话与历史](./commands-and-session.md)
- [CLI 交付工作流与质量门禁](../workflows/cli-governance.md)
- [测试边界与验证策略](../testing/verification-strategy.md)
