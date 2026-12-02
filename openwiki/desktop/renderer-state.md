---
type: architecture
title: 渲染会话、布局与实时同步
description: 一个编辑窗口如何保持单一 ModelSession、同步几何、递增的实时镜像和持久化版本，以及如何隔离写入、交付与诊断的竞态。
tags: [desktop, renderer, state, model-session, ipc, mcp, react]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-02T14:37:16.944Z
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
generated: { by: "pi", at: "2026-12-02T14:10:14.441Z" }
---

# 渲染会话、布局与实时同步

EditorWorkspace 持有一份 ModelSession，业务图与编辑历史不因切换视图而分叉。useEditorSession 在 layout effect 订阅会话与持久化状态；useGraphLayout 以 graph/viewMode 缓存同步布局，失败给空几何和错误。React Flow 只负责呈现与视口，选择和回放不重新计算几何。

## 写入、持久化与基线

本地模型变更加入主进程的持久化队列。入队使用 persistenceId 与本地写入 revision，暂存或撤回审查不会入队。冲突不覆盖文件；明确重载时锁会话，请求 discard-pending，内容相同则不替换文档，待审或正在改动不能重载。打开时的 initialDocument 仍是实时桥和交付比较基线，保存不是接受基线。

## 实时桥、工具与审查

useLiveModelBridge 为编辑器分配 editorId；首次挂载与本地文档变更发布递增快照，纯选区和重放不发布。提示前等待当前镜像；主进程拒绝错项目，忽略旧 revision，新版本清最新报告。镜像 revision、持久化 revision 与交付请求代号分别由各消费者维护。

已提交事务通过广播与提示回执到达：按 owner 过滤、按 revision 去重并依序重放 applyCommittedTransaction；有缺口或基线不符则报错。按轮写入 pending review；保留并入历史，撤回还原前快照。普通 MCP 查询从会话取当前图，渲染端只协助读/截图或转交写入票据，主进程负责 commit。截图矩形为 viewport/stage/target 交集，无可见区域返回 null；主进程在 capture 前后切换模式。

## 交付、诊断与对话

交付预览 150 ms 防抖，拒绝旧代或版本不匹配的响应；待审阶段使用轮前快照，预览始终只读。诊断优先匹配实时 revision 的显式检查，否则取与保存版本绑定的流水线报告；加载、失败或无有效结果不画诊断。镜像上的运行时报告不会覆盖较新修订。

useAgentConversation 追踪线程摘要、事件与授权；根路径切换清理状态，结束时合并回执遗漏事件。story feature 提供故事、播放和求值数据，编辑器协调流程选区、What-If 与镜头。台账和画布共享选择，定位可以切回画布并清掉阻挡目标的范围。工程模式下才开放台账、问题与交付等工程动作；命令可用性和键帽由命令注册表提供。视图不是模型写入。

相关：[桌面宿主](./app-shell.md) · [画布与检查器](./canvas-and-inspector.md) · [模型会话](../model/commands-and-session.md)
