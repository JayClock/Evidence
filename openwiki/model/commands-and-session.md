---
type: architecture
title: 受控模型变更、会话与历史
description: 解析 guarded mutations、operators 注册表（dual / ai-only）、Immer ModelSession 会话、RFC 6902 安全补丁边界及主进程事务合并策略。
tags: [mutations, session, undo, subscriptions, patches, diff, graph, purity]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-06T09:02:30.306Z
sources:
  - id: openwiki-source-55138c775f581f8c989ca7dc
    resource: repo://apps/desktop/src/main/agentRuntime.ts
  - id: openwiki-source-8a985fe113b4313884662500
    resource: repo://apps/desktop/src/main/artifactPipeline.ts
  - id: openwiki-source-87e5669496e1e215691f3e0c
    resource: repo://apps/desktop/src/renderer/state/useLiveModelBridge.ts
  - id: openwiki-source-0c662531e68a2db936eccc7f
    resource: repo://libs/desktop/feature-agent/src/state/usePatchReview.ts
  - id: openwiki-source-bab9cd022cd0c06c4edacf32
    resource: repo://libs/evidence-model-core/src/diff/modelDiff.ts
  - id: openwiki-source-c6f998270d30fac839dc0715
    resource: repo://libs/evidence-model-core/src/model/graph.ts
  - id: openwiki-source-5f7aa18271519108d52c8b0d
    resource: repo://libs/evidence-model-core/src/mutations/attributeMutations.ts
  - id: openwiki-source-aaf58ed7b096df5d492894d8
    resource: repo://libs/evidence-model-core/src/mutations/capabilityMutations.ts
  - id: openwiki-source-6aa88597ad507455da0395d6
    resource: repo://libs/evidence-model-core/src/mutations/derivationMutations.ts
  - id: openwiki-source-f9bdd97bedce682d7ba772f7
    resource: repo://libs/evidence-model-core/src/mutations/entityMutations.ts
  - id: openwiki-source-719c33f78b7e011a9ae31e2b
    resource: repo://libs/evidence-model-core/src/mutations/errors.ts
  - id: openwiki-source-bbf79e218d6aafb73b87b3af
    resource: repo://libs/evidence-model-core/src/mutations/evidenceGrowth.ts
  - id: openwiki-source-018d7f07550f9f8d085a8f81
    resource: repo://libs/evidence-model-core/src/mutations/fulfillmentMutations.ts
  - id: openwiki-source-435cf97447e9a87f2921f3cd
    resource: repo://libs/evidence-model-core/src/mutations/guards.ts
  - id: openwiki-source-32b6905d2b3e0b5d4b3caa0f
    resource: repo://libs/evidence-model-core/src/mutations/relationshipMutations.ts
  - id: openwiki-source-ff9543d041ae3c5c225cf524
    resource: repo://libs/evidence-model-core/src/mutations/ruleMutations.ts
  - id: openwiki-source-d7cdc808c1bcecd21d76fde6
    resource: repo://libs/evidence-model-core/src/mutations/storyMutations.ts
  - id: openwiki-source-4c4f0db3349252fd6e1ca091
    resource: repo://libs/evidence-model-core/src/operators/execute.ts
  - id: openwiki-source-59faec0d038d74b9000ceda9
    resource: repo://libs/evidence-model-core/src/operators/registry.ts
  - id: openwiki-source-36b616eafb8331e3eddb8d31
    resource: repo://libs/evidence-model-core/src/purity.spec.ts
  - id: openwiki-source-b4abb2821db0f045818014a1
    resource: repo://libs/evidence-model-core/src/session/createModelSession.ts
  - id: openwiki-source-5552b65f098f7942c5396da6
    resource: repo://libs/evidence-model-core/src/session/jsonPatches.ts
  - id: openwiki-source-c942e4aaedbc6e89cb7d819f
    resource: repo://libs/evidence-model-core/src/session/transactions.ts
  - id: openwiki-source-8572b31fbe187e48bcd01b7a
    resource: repo://libs/evidence-schema/src/primitives/jsonPatch.ts
  - id: openwiki-source-f3dd6cff8734842de5630223
    resource: repo://libs/evidence-tools/src/index.ts
generated: { by: "pi", at: "2026-12-06T09:02:30.306Z" }
---

# 受控模型变更、会话与历史

`createModelSession`（`libs/evidence-model-core/src/session/createModelSession.ts`）围绕类型化算子、Immer 草稿隔离执行与正反 RFC 6902 补丁管理模型编辑生命周期；外部 AI / MCP 写入在桌面主进程验证基线与安全 JSON Pointer 边界后原子提交，再由渲染进程重放并按轮次审阅。

---

## 1. 会话所有权、选择修复与历史

`createModelSession` 持有当前不可变文档（`freeze`）、惰性缓存的 `DomainGraph`（`createDomainGraph` 按文档建立索引并延迟计算履约配对与规则绑定）、选区状态（`ModelSelection`）、撤销/重做栈（默认上限 `100`）与订阅者集合：

- **只读与校验接口**：提供 `getDocument`、`getGraph`、`getSelection`、`validate`（调用 `strictValidateDomainModel`）、`canUndo`、`canRedo`、`isDocumentLocked` 与 `getPendingReview`。
- **本地修改与重放**：`dispatch` 仅允许从 UI 通道执行 `channel: 'dual'` 的算子（在 Immer `produceWithPatches` 隔离草稿内执行 `executeOperator`，失败或未产生补丁不登记事务）；普通提交清空 `redoStack`，而撤销/重做（`travel`）直接重放已存正反 `JsonPatchOperation` 补丁而不重跑领域算子。
- **同步订阅与过期选区清理**：`listener Set` 按注册顺序同步触发——监听回调抛错时文档已提交（不是回滚）且后续监听不再执行。切换文档或提交修改时自动收敛选区：对象删除则清空选区；仅选中属性被删除则只清除 `attributeName` 而保留实体选中状态，防止检查器持有悬空引用。
- **主进程外部事务与按轮审查**：`applyCommittedTransaction` 仅接受来自 `agent` / `mcp` 的事务并支持按 `turnId` 暂存 `PendingModelReview`（`acceptReview` 将整轮聚合为单条撤销历史，`revertReview` 恢复轮前快照；待审与锁定期间禁止本地编辑与常规撤销）；`reloadDocument` 替换快照并重置历史。

---

## 2. 受控算子注册表与双通道隔离

`libs/evidence-model-core/src/operators/registry.ts` 集中注册全量模型算子，将入参校验（`inputSchema`）、领域执行逻辑（`apply`）与操作摘要绑定为单一真源：

- **UI vs AI 通道边界**：`executeOperator` 严格拦截从 `'ui'` 通道调用 `channel: 'ai-only'` 算子（目前包括 `batch_add_evidence`、`create_story`、`fork_story`，抛出 `operator.channelForbidden`）。`@evidence-poc/evidence-tools` 直接从同一注册表生成 MCP 工具契约，而 What-If 保持只读不入写算子集合。
- **边界能力与故事算子（FM v10）**：
  - `define_role_capability` / `remove_role_capability`（`capabilityMutations.ts`）：仅允许在 `domain` / `third_party` Role 上维护 `capabilities` 契约，删除时检查 `attributes[*].source` 与边界关系引用，支持 `cascade` 清理。
  - `add_attribute` 明确拒绝直接写入 `source.kind === 'capability-output'` 字段，引导通过 `bind_key_data_source`（支持 `decision.createFromOutput = true`）从能力输出原子创建并校验字段契约。
  - `storyMutations.ts`（`createStory` / `replaceStory` / `forkStory` 等）支持 `primary`、`breach_branch` 与 `negative` 故事；每次写入前先以 `assertValidDomainModel` 校验待提交文档，防止无效步骤引用落盘。

---

## 3. Guarded Mutators 与静态不变量

`libs/evidence-model-core/src/mutations/` 下所有 mutator 在 Immer 草稿内原地变更，`DomainModelDocumentSchema.parse(draft)` 作为执行器退出门禁，拒绝时抛出带稳定机器码（`MutationErrorCode`）的 `ModelMutationError`：

- **身份字段与重命名守卫**：`guards.ts` 复用 `@evidence-poc/evidence-schema` 的放置守卫（Context/Contract 根、Party Role 绑定、ID 语法与跨集合唯一性）；实体 `update`/`rename` 保护不可变身份字段（`id`/`type`/`category`），规则 `update` 保护 `kind`/`contextRef`/`target`；存在 `derivation` 规则指向的目标属性禁止盲目重命名或无 `cascade` 移除，防止悬空公式目标；实体删除在未开启 `cascade` 时枚举全部引用并拒绝，开启后仅清理安全可删依赖。
- **复合原子变更与独立生长**：`derivationMutations`（含履约变更中的必填 `timeRole` 守卫）、`entityMutations`（同步维护合同 `rootRefs`）、`fulfillmentMutations` 均在单个 recipe 内形成单一历史条目；`evidenceGrowth.ts` 支持从无归属草稿凭证逐步生长，后续再拆分为请求/确认双联对、绑定结构化数据来源、指定上下文与记录违约补偿；`relationshipMutations` 拒绝自环与非法 `plays_role` 方向。

---

## 4. RFC 6902 安全补丁与主进程同步边界

- **标准 JSON Patch 与防原型污染（`primitives/jsonPatch.ts` & `session/jsonPatches.ts`）**：跨进程传输仅使用 RFC 6902 六类标准操作（`add`/`remove`/`replace`/`move`/`copy`/`test`）与 RFC 6901 指针（屏蔽 Immer 内部数组路径并拒绝 `__proto__`/`constructor`/`prototype`）；`assertLocation` 强制自身属性（`Object.hasOwn`）及安全非负整数索引，`move` 拒绝移入自身后代并在移除 `from` 后重新校验目标路径。
- **外部写入口的双重契约（`transactions.ts`）**：
  1. **具名算子提交**：要求 `patches` 为首条且仅有一条针对根路径 `''` 的 `test` 操作比对完整文档基线（防止基于过期状态提交），随后在主进程重新运行 `executeOperator` 产生事务。
  2. **原始通用补丁（`RAW_PATCH_OPERATOR = 'apply_model_patch'`）**：`assertRawPatchBoundary` 与 `assertRawPatchResult` 严禁直接增删改 `/rules`、`/entities/*/attributes`、`/entities/*/capabilities` 以及增删对象或改动任何对象的 `id`/`key`（这些对象必须走对应类型化算子），最终仍通过 `DomainModelDocumentSyntaxSchema` 验证，任一步失败整批放弃。
- **主进程/渲染进程协同（`agentRuntime.ts` & `useLiveModelBridge.ts`）**：渲染端在本地文档变更时发布递增 `revision` 与 `editorId`（重放外部事务或修改选区不回发）；发送访谈提示前等待最新镜像到达并锁定本地写入；主进程 `commitMcpPatch` / `requestSessionPatch` 拒绝过期 `revision` 并附带模型 Diff 与 `strictValidateDomainModel` 诊断返回工具调用方，镜像更新同时使前一份手动诊断失效。自动传感器另由已落盘的 `artifactPipeline` 调度。

---

## 5. 相关页面

- [MCP 工具接口集成](../agents/mcp-integration.md)
- [渲染会话、布局与实时同步](../desktop/renderer-state.md)
- [静态门禁、CEL 与样例求值](./checks-and-simulation.md)
- [模型工作区与源文件](./source-formats.md)
