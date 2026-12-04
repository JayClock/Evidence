---
type: desktop
title: 工作区、台账与交付
description: 编辑器如何通过左侧导轨切换台账、打开诊断与对象目录、在画布中建模，以及如何定位对象、使用快捷键和预览交付契约。
tags: [desktop, workspace, ledger, delivery, shortcuts]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-02T14:10:14.441Z
sources:
  - id: openwiki-source-50653d85dd136bcea03c759a
    resource: repo://apps/desktop/README.md
  - id: openwiki-source-2ff5ad29deef1166ab3731d6
    resource: repo://apps/desktop/src/renderer/components/canvas/CanvasFloatingHud.tsx
  - id: openwiki-source-29f60f1a4fe3d6d3c2e49178
    resource: repo://apps/desktop/src/renderer/components/layout/ActivityRail.tsx
  - id: openwiki-source-8e48283f038c8d59905f24b7
    resource: repo://apps/desktop/src/renderer/screens/editor/useCanvasNavigation.ts
  - id: openwiki-source-119225238141237a7ade4a1f
    resource: repo://apps/desktop/src/renderer/screens/editor/useEditorModeling.ts
  - id: openwiki-source-74158507676a0014907d29c4
    resource: repo://apps/desktop/src/renderer/screens/EditorScreen.spec.tsx
  - id: openwiki-source-9459ee1a8fc917f2d94619ce
    resource: repo://apps/desktop/src/renderer/screens/EditorScreen.tsx
  - id: openwiki-source-febf1dc4c40bace9f81ae6c9
    resource: repo://apps/desktop/src/renderer/state/commandRegistry.ts
  - id: openwiki-source-bb6258935fdbbe2efa81dede
    resource: repo://apps/desktop/src/renderer/state/useEditorShortcuts.spec.tsx
  - id: openwiki-source-e4eff0404180d86ccc5c9300
    resource: repo://apps/desktop/src/renderer/state/useEditorShortcuts.ts
  - id: openwiki-source-5c9b3359cf58a8175a7e8c84
    resource: repo://apps/desktop/src/renderer/state/useWorkspaceLayoutState.ts
  - id: openwiki-source-cd0c9b3dd84e3af20289b703
    resource: repo://apps/desktop/src/renderer/state/useWorkspaceViewMode.ts
  - id: openwiki-source-329e2fdd1b963b693d975c9a
    resource: repo://libs/desktop/feature-inspector/src/RightInspector.tsx
  - id: openwiki-source-42551ef7554748ac06244f9a
    resource: repo://libs/desktop/feature-ledger/src/useEntityLedger.ts
  - id: openwiki-source-245f4a200cbde2a0d89ec4b6
    resource: repo://libs/desktop/feature-story/src/state/useStoryPlayback.ts
generated: { by: "pi", at: "2026-12-02T14:10:14.441Z" }
---

# 工作区、台账与交付

EditorWorkspace 把画布或总台账放在中央，右侧为可折叠检查器或剧情详情；状态栏显示持久化与诊断。宽度通过 react-resizable-panels 保存。选择对象、切换视图和播放不写入模型。

## 业务模式与工程模式

默认以业务对象和业务关系为主。页眉 Dev Mode（Shift+D）加入工程图层、服务边界、接口和诊断信息，切换跨窗口保留。Mod+1 打开总台账；导轨 Mod+2/3/4 分别对应问题、业务流和对象目录，问题区受工程模式约束。总台账与画布共用会话，支持过滤和搜索；Dev Mode 加入 ID、路由和规则等列，CSV 只导出查询结果。台账定位返回画布；问题定位可选择属性或移动到 Context/关系。

## 业务流与 What-If

业务流可选整条路径或按步骤播放；右侧切换剧情演进和节点详情。用户拖动可接管镜头，随后恢复跟随。台账暂停播放，返回恢复选中的步骤。What-If 在当前履约请求上查看到期、凭证与 CEL 检查，属于模型推演而不是 HTTP 验收。继续与 AI 探讨沿用该步骤的焦点和分叉位置，批准后的草稿在同一线程审查。

## 交付与命令

工程模式的交付中心以领域资源和交易流程组织操作，支持查看接口与差异和复制 OpenAPI。预览不写盘；独立工作流处理保存产物和人工发布。工程诊断不复用过期的画布结果。Mod+K 搜命令和对象，Mod+I 或 Mod+反斜杠折叠检查器。节点详情的「业务与权责」展示权责、时间窗、原文条款与备注，「规则与字段」支持展开字段查看来源，并展示业务约束与履约结构。已消费的键不重复处理；Esc 先关活动 AI 面板，再清流程焦点或选区。待审轮用 Mod+Enter 保留或 Mod+Backspace 撤回，待授权时优先处理授权。

验证可从 ActivityRail、useWorkspaceLayoutState 和 EditorScreen 集成测试入手。

相关：[画布](./canvas-and-inspector.md) · [渲染会话](./renderer-state.md) · [交付路由](../contracts/delivery-routes-and-diff.md) · [对话内审查](./ingestion-and-patch-review.md)
