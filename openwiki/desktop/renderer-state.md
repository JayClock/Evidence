---
type: architecture
title: 渲染会话、布局与实时同步
description: 单个编辑窗口如何维护单一 ModelSession、同步折叠上下文几何、递增实时镜像与持久化版本、归因补丁反馈信号，并隔离写入、交付与诊断的并发竞态。
tags: [desktop, renderer, state, model-session, ipc, mcp, react]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-06T09:02:30.306Z
sources:
  - id: openwiki-source-55138c775f581f8c989ca7dc
    resource: repo://apps/desktop/src/main/agentRuntime.ts
  - id: openwiki-source-8e48283f038c8d59905f24b7
    resource: repo://apps/desktop/src/renderer/screens/editor/useCanvasNavigation.ts
  - id: openwiki-source-6a569b2430203dde1ec18e6b
    resource: repo://apps/desktop/src/renderer/screens/editor/useEditorDiagnostics.ts
  - id: openwiki-source-03ac6156bb86191812bfc284
    resource: repo://apps/desktop/src/renderer/screens/editor/useEditorPlayback.ts
  - id: openwiki-source-9459ee1a8fc917f2d94619ce
    resource: repo://apps/desktop/src/renderer/screens/EditorScreen.tsx
  - id: openwiki-source-febf1dc4c40bace9f81ae6c9
    resource: repo://apps/desktop/src/renderer/state/commandRegistry.ts
  - id: openwiki-source-691a65e70d0a88e8032e0166
    resource: repo://apps/desktop/src/renderer/state/mcpCapture.ts
  - id: openwiki-source-f0f06a0981a7ca97c510b44d
    resource: repo://apps/desktop/src/renderer/state/useEditorSession.ts
  - id: openwiki-source-50f41d92dd610018f85692d8
    resource: repo://apps/desktop/src/renderer/state/useGraphLayout.ts
  - id: openwiki-source-87e5669496e1e215691f3e0c
    resource: repo://apps/desktop/src/renderer/state/useLiveModelBridge.ts
  - id: openwiki-source-034a304691f6c1f77f682d25
    resource: repo://apps/desktop/src/renderer/state/useMcpBridge.ts
  - id: openwiki-source-694f14a9d64dcf9f23bb8a3b
    resource: repo://apps/desktop/src/renderer/state/useSensorsState.ts
  - id: openwiki-source-5c9b3359cf58a8175a7e8c84
    resource: repo://apps/desktop/src/renderer/state/useWorkspaceLayoutState.ts
  - id: openwiki-source-cd0c9b3dd84e3af20289b703
    resource: repo://apps/desktop/src/renderer/state/useWorkspaceViewMode.ts
  - id: openwiki-source-55662d405492cfd3a6e7e1bd
    resource: repo://libs/desktop/contracts/src/delivery.ts
  - id: openwiki-source-dbcb6fd8115f60f51fbc6d88
    resource: repo://libs/desktop/feature-agent/src/state/useAgentConversation.ts
  - id: openwiki-source-0c662531e68a2db936eccc7f
    resource: repo://libs/desktop/feature-agent/src/state/usePatchReview.ts
  - id: openwiki-source-32df59b611c02b85d275991a
    resource: repo://libs/desktop/feature-delivery/src/state/useDeliveryHub.ts
  - id: openwiki-source-245f4a200cbde2a0d89ec4b6
    resource: repo://libs/desktop/feature-story/src/state/useStoryPlayback.ts
  - id: openwiki-source-582687140a7ffcc45796a4a5
    resource: repo://libs/desktop/services/src/mcpBridgeRuntime.ts
  - id: openwiki-source-29536c90f762c67d4e41b9c9
    resource: repo://libs/desktop/testing/src/desktopApi.ts
  - id: openwiki-source-b4abb2821db0f045818014a1
    resource: repo://libs/evidence-model-core/src/session/createModelSession.ts
generated: { by: "pi", at: "2026-12-06T09:02:30.306Z" }
---

# 渲染会话、布局与实时同步

`EditorWorkspace`（`EditorScreen.tsx`）为每个打开的工作区创建唯一的 `ModelSession`（初始文档为打开时的 `initialDocument`），业务图与撤销/重做历史在切换画布、总台账、Story 放映与交付中心时不分叉。`useEditorSession` 在 layout effect 订阅会话变更与持久化状态；`useGraphLayout` / `placeGraph` 按 `graph`、`viewMode` 与折叠上下文集合（`collapsedContextIds`）计算同步布局几何并在异常时回退为空几何与错误信息。React Flow 仅管理视口与渲染，纯选区或回放操作不重算几何。

## 写入、持久化与基线

本地文档变更（排除 `reload`、`stage` 与 `revert-review`）递增 `persistenceRevision` 并携带 `persistenceId` 进入主进程 `enqueuePersistence` 队列，暂存（`stage`）与审查撤回不直接触发落盘。检测到磁盘外部冲突时绝不覆盖文件；显式触发 `reloadFromDisk` 时先锁会话并请求 `discard-pending`（若存在正在编辑或待审轮次则阻止重载）。编辑器始终把最初打开的 `initialDocument` 作为实时桥（`baseDocument`）与交付预览比较的会话基线，保存磁盘不等于自动批准基线变更。

## 实时桥、工具、反馈归因与审查

`useLiveModelBridge` 为编辑窗口分配 `editorId`：首次挂载与每次非 `stage` 的本地文档变更都会向主进程发布递增快照，纯选区变化和已提交事务重放不会重复上传。`trackPatchFeedback` 同时跟踪与 agent 轮次绑定的事务，识别并随下次 `notifyModelChanged` 回传 `reject_patch`、`undo_ai_write` 与精确字段级的 `overwrite_ai_write` 反馈信号。`withWriteLock` 等待当前镜像发布成功后才允许发起 `prompt` 或 `commitMcpPatch`；主进程 `agentRuntime` 拒绝非当前项目的镜像、忽略不大于当前 `revision` 的旧快照、保留首个 `baseDocument`，并在文档更新后清除过期的 `latestReport`。

主进程通过 `commitMcpPatch` 与 `requestSessionPatch` 按 `revision` 与活动轮次守卫原子提交补丁（仅净变更递增 `revision` 并广播事务，严格诊断不回滚已提交事务）。`useLiveModelBridge` 合并广播推送与请求回执，按 `editorId` 与严格连续的 `baseRevision`/`revision` 排序去重并重放 `applyCommittedTransaction` 至当前待审轮（`stage`）；若出现序号缺口或基线错配立即置 `fault` 报错。待审轮在当前文档仍匹配 `after` 时可由 `usePatchReview` 保留入历史或还原至 `before`。普通 MCP 截图截取可见视口与舞台/目标节点的交集矩形（整数像素、`VIEWPORT_INSET = 0`、无布局返回 `null`），主进程捕获前后 `finally` 恢复编辑器外观。

## 交付、诊断与工作台表面控制器

`useDeliveryHub` 对交付预览防抖 150ms 并携带请求代号（`generation`），拒绝过期响应与修订不匹配结果（还支持 `settingsRevision` 变更刷新与勾选保存锁），待审阶段始终使用轮前快照 `before` 且只读预览不写盘。`useEditorDiagnostics` 优先采用匹配实时 revision 的手动传感报告，否则使用匹配保存版本的产物流水线报告，不以旧镜像结果覆盖更新修订。

`useAgentConversation` 跟踪会话事件与工具审批并在切换项目根时重置对话、在结束时合并回执。`useEditorPlayback` 与 `useStoryPlayback` 协调场景播放、What-If 焦点与拒签分支预览。`useWorkspaceLayoutState` 统一管理流程抽屉（`⌘+3`）、诊断面板（`⌘+2`）与交付模态，工程动作受 Dev Mode（工程透视）约束；`useCanvasNavigation` 与 `useWorkspaceViewMode` 共享跨表面选区，从台账定位可自动切回画布并清除遮挡 Scope；`commandRegistry` 按当前表面权限与 handler 实时生成命令与快捷键；`libs/desktop/testing/src/desktopApi.ts` 的 `installDesktopApi` 为渲染端提供无 Electron/真实模型运行的脚本化测试替身。

相关：[桌面宿主与项目生命周期](./app-shell.md) · [业务泳道画布与属性检查器](./canvas-and-inspector.md) · [受控模型变更、会话与历史](../model/commands-and-session.md) · [建模轮次、工具分组与反馈归属](../agents/turn-observability.md)
