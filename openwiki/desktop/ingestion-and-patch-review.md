---
type: workflow
title: 资料导入与对话内审查
description: 非结构化资料如何通过空白工作区交给画布 AI 起草、evidence-ingestion 蓝图/协议解析与单调定点草稿编译规则，以及 AI 轮次补丁的事务化审阅、故事漂移提示、保留与一键撤回机制。
tags: [ingestion, draft, blueprint, contract-clauses, patch-review, story-drift, desktop]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-06T09:02:30.306Z
sources:
  - id: openwiki-source-96631daa0b2c8e332a97ecb3
    resource: repo://apps/desktop/src/main/windows.ts
  - id: openwiki-source-e7883d7e0923e51ae8b6bf50
    resource: repo://apps/desktop/src/preload/index.ts
  - id: openwiki-source-119225238141237a7ade4a1f
    resource: repo://apps/desktop/src/renderer/screens/editor/useEditorModeling.ts
  - id: openwiki-source-74158507676a0014907d29c4
    resource: repo://apps/desktop/src/renderer/screens/EditorScreen.spec.tsx
  - id: openwiki-source-87e5669496e1e215691f3e0c
    resource: repo://apps/desktop/src/renderer/state/useLiveModelBridge.ts
  - id: openwiki-source-af477b8a3e3d3695b6300a12
    resource: repo://libs/desktop/feature-agent/src/state/usePatchReview.spec.tsx
  - id: openwiki-source-0c662531e68a2db936eccc7f
    resource: repo://libs/desktop/feature-agent/src/state/usePatchReview.ts
  - id: openwiki-source-437dc6cc14c5a81494635153
    resource: repo://libs/desktop/feature-ingestion/src/IngestDraftModal.spec.tsx
  - id: openwiki-source-4118fb8b792cfa64e27f061d
    resource: repo://libs/desktop/feature-ingestion/src/IngestDraftModal.tsx
  - id: openwiki-source-a8401c74bdabce3583ee0faa
    resource: repo://libs/evidence-ingestion/src/blueprintParser.ts
  - id: openwiki-source-c72f3ae3bdeedab3b69531aa
    resource: repo://libs/evidence-ingestion/src/compileDraft.ts
  - id: openwiki-source-bea3b070120987aa7086cae7
    resource: repo://libs/evidence-ingestion/src/draftSupport.ts
  - id: openwiki-source-b4abb2821db0f045818014a1
    resource: repo://libs/evidence-model-core/src/session/createModelSession.ts
generated: { by: "pi", at: "2026-12-06T09:02:30.306Z" }
---

# 资料导入与对话内审查

桌面资料导入不经独立的桌面读取与编排 IPC：Dashboard 从模板/目录 API 创建空白项目后，将业务原文作为一次性 `initialPrompt` 交给普通画布 AI 建模；已批准的 AI/MCP 模型改动在渲染端按轮暂存为 `PatchReview`，由用户在同一对话线程中决定保留或一键撤回。与此同时，`evidence-ingestion` 库仍提供独立的协议分句、服务蓝图解析与草稿编译能力，既可供测试直接调用，也由 MCP 的只读导入辅助工具暴露给 Agent。

## 从资料到空白画布

`IngestDraftModal`（`libs/desktop/feature-ingestion`）接受粘贴文本或本地文件，在同一原文字段上拒绝空白输入；选择目录取消时保留已填原文，创建项目成功后若打开编辑器失败也保留原文以支持直接重试而不重复建库。

主进程 `windows.ts` 为新开启的编辑窗口保存一次性 `initialPrompt`，`useEditorModeling.startImportedSketch` 会在画布与 AI 就绪、且文档尚无任何实体时附加导入前缀发起起草；若工作区已存在业务对象则保留原文并提示用户核对后发送，不自动覆盖既有模型。

独立 `libs/evidence-ingestion` 库包含：

- **`blueprintParser`**：解析包含 `stage`、`activity`、`fulfillmentAction`、`evidence`、`kind`、`party`、`thing`、`system` 等中英表头别名的服务蓝图表格（同时支持 MCP 的 `parse_service_blueprint` 只读梳理）。
- **`compileIngestionDraft`（`compileDraft.ts`）**：为草稿实体重编唯一 ID，并在 Context、Role、Thing/Participant 与 Evidence 四个集合上以单调不动点迭代计算可写性——例如丢失合同会传递性裁掉其立足的上下文及所属凭证，每次裁撤只报告一次且绝不凭空编造缺失角色或根对象。

## 从工具授权到逐轮审查

工具权限审批是写入模型前的关口，线程中的补丁审阅卡则是写入后的整轮复核：主进程针对 owner 的 live revision 原子验证并提交 RFC 6902 补丁（拒绝、仅 `test` 或无净变更不生成事务），渲染端 `useLiveModelBridge` 合并广播与回执、按 revision 顺序去重并重放 `ModelSession.applyCommittedTransaction` 至当前待审轮次。

`usePatchReview`（`libs/desktop/feature-agent`）对比轮次前（`before`）与轮次后（`after`）快照的实体、关系与上下文，额外计算：

- **变更与删除定位**：新增/修改节点与边高亮，并在上下文中统计与定位被移除的节点和边（`removedLocations`）。
- **业务变更摘要与故事漂移（`storyDrifts`）**：调用 `describeBusinessChanges` 与 `detectStoryDrift` 提示本轮改写是否造成既有故事或步骤失配，待审期间台账与交付预览不将未保留修改当作已保存事实。

审阅快捷键受 `modelActionsBlocked` / `canKeepPatch` 守卫：存在未决权限请求或会话仍在运行/锁定时禁用快捷键；当且仅当文档仍匹配待审 `after` 且未被锁定时可执行保留（`acceptReview` 将整轮事务记入历史栈）或撤回（`revertReview` 恢复 `before` 快照）。保留之后仍可通过常规撤销历史回退。

代表测试：`IngestDraftModal.spec.tsx` 保护取消、空输入与重试；`usePatchReview.spec.tsx` 保护前后快照差异、删除定位、故事漂移与保留/撤回；`EditorScreen.spec.tsx` 保护权限请求优先级与画布快捷键守卫。

## 相关页面

- [工作区、台账与交付](./workspace-surfaces.md)
- [ACP Agent 与 Pi Harness](../agents/pi-harness.md)
- [受控模型变更、会话与历史](../model/commands-and-session.md)
- [渲染会话、布局与实时同步](./renderer-state.md)
