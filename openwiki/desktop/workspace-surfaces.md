---
type: desktop
title: 工作区、台账与交付
description: 编辑器如何通过页眉、双标签活动导轨、中央画布/总台账与可调节右栏组织建模、故事放映与 What-If 推演，并整合统一设置对话框以及含 API 网络连通性、派生防御评审与 Fuzz 就绪状态的交付中心。
tags: [desktop, workspace, ledger, delivery, settings, fuzz-readiness, shortcuts]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-06T09:02:30.306Z
sources:
  - id: openwiki-source-50653d85dd136bcea03c759a
    resource: repo://apps/desktop/README.md
  - id: openwiki-source-2ff5ad29deef1166ab3731d6
    resource: repo://apps/desktop/src/renderer/components/canvas/CanvasFloatingHud.tsx
  - id: openwiki-source-29f60f1a4fe3d6d3c2e49178
    resource: repo://apps/desktop/src/renderer/components/layout/ActivityRail.tsx
  - id: openwiki-source-ec2d5807f3d43cd3519b5a27
    resource: repo://apps/desktop/src/renderer/components/settings/SettingsModal.tsx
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
  - id: openwiki-source-62648a2e50b714a10c81d700
    resource: repo://libs/desktop/contracts/src/settings.ts
  - id: openwiki-source-8a70012bfb7949156b756611
    resource: repo://libs/desktop/feature-delivery/src/components/delivery/DeliveryStatusBar.tsx
  - id: openwiki-source-5edd69f07528f82233853953
    resource: repo://libs/desktop/feature-delivery/src/components/delivery/FlowReviewWorkspace.tsx
  - id: openwiki-source-42551ef7554748ac06244f9a
    resource: repo://libs/desktop/feature-ledger/src/useEntityLedger.ts
  - id: openwiki-source-245f4a200cbde2a0d89ec4b6
    resource: repo://libs/desktop/feature-story/src/state/useStoryPlayback.ts
generated: { by: "pi", at: "2026-12-06T09:02:30.306Z" }
---

# 工作区、台账与交付

`EditorScreen` 将页眉、左侧双标签 `ActivityRail`、中央画布或总台账（`DomainLedgerTable`）、可调节宽度的右侧检查器/剧情详情栏及底部状态栏组合在同一工作台，并将面板比例持久化在 `react-resizable-panels` 的 `evidence-studio-horizontal-v2` 中。项目路径缺失或打开失败时显示全屏提示页面，实时镜像同步异常则在页眉与工作台间以 `role="alert"` 条带暴露而不遮掩。切换视图、筛选台账与播放故事均不写入模型。

## 业务模式、工程透视与总台账

工作台默认呈现业务对象与关系，开关「工程透视」（页眉开关或 `Shift+D`）可跨窗口与重启保留。活动导轨通过 `RAIL_TAB_CHORDS`（`useWorkspaceLayoutState`）提供 **`模型合规检查`（`Mod+2`）** 与 **`业务流`（`Mod+3`）** 两个标签；页眉「总台账」（`Mod+1`）与画布共享同一 `ModelSession`，支持按全部对象、业务凭证、待补齐来源与已绑定接口筛选（Dev/技术列展示 ID、英文名、路由与规则），CSV 只导出当前查询结果，点击「在画布定位」即切回画布聚焦目标。`ProblemsPanel` 支持定位至 `entity#attribute`、Context 或关系，以及为缺少负向覆盖的发现项发起 AI 澄清。

## 业务流、Rejection Review 与 What-If

业务流抽屉与编辑器协调播放声明流程与违约处置支线（`useStoryPlayback`）：在业务视角点击步骤节点可展开场景详情、凭据回执与「系统自动核定 / 带出」，拖动画布接管镜头后可一键「重新跟随」；切换总台账会暂停播放，返回画布保留步骤位置。

在履约请求上发起 **What-If（「如果这一步没按约定发生？」）** 只做本地临界假设与 CEL 规则求值，不等同 HTTP 验收；选择「和 AI 一起续写异常分支」则沿用该步的焦点与分叉起点，可在对话内补充补偿分支或以 `negative` 故事记录拒签预期。工作区侧对已编写的负面用例还在流程列表中按「负面验收用例」分组，并在交付中枢关联 Rejection Review。

## 交付中枢（API 网络、派生防御与 Fuzz 就绪）

交付中心（`DeliveryHub`，快捷键 `Alt+D`）始终执行只读实时预览且不写盘，提供「API 候选清单」与「上下文边界」视图：

- **API 路由网连通性与增量对比**：`DeliveryStatusBar` 实时统计可达路由比例及 Overlay 断链/不可达数量并支持一键跳转画布定位（切至工程透视），「会话破坏性变更」抽屉展示与已发布基线/会话基线的 oasdiff 差异，并显示磁盘自动同步与本地验收用例生成状态。
- **业务反例与自动派生校验**：状态栏分别统计业务反例（`authored`）与自动派生防御（`derived`）条目；`FlowReviewWorkspace` 提供「按接口浏览」与 **`自动派生校验`** 双视图，逐路由展示触发条件与预期错误防御证据（`RouteNegativeChecks` / `DerivedDefenseReview`）。
- **Fuzz 就绪评估**：检查是否已声明 `ErrorResponse` 且每个 POST 端点均声明 `400` 响应，就绪后呈现 `模糊测试就绪` 徽标与可一键复制的推荐 CLI 命令（如 `evidence fuzz`）。

## 统一设置与工作区快捷键

顶栏齿轮与 `Cmd/Ctrl+,` 打开统一设置对话框 `SettingsModal`（对应 `desktop-contracts/settings`）：工作区打开时含 **交付与契约**（HAL / HAL-FORMS、Bruno、GitHub 工作流、部署切分开关）、**部署单元切分**（`.evidence/deployment.overlay.json` 预览与校验）与 **验收与门禁**（超时、并发、`allowDrift`/`allowPending`），保存后由主进程重投影交付产物；本机分页含 **AI 模型服务**、**本地 CLI 助手**与 **工作台与通用**（`userData/preferences.json`，含默认画布透镜与自动更新，其中 `EVIDENCE_DISABLE_AUTO_UPDATE` 优先生效）。

键盘策略（`useEditorShortcuts`）：已调用 `defaultPrevented` 的事件直接跳过，保证各弹出/编辑表面独占按键；`Mod+K` 搜命令与对象、`/` 或 `Mod+Shift+K` 聚焦画布 AI 输入、`Mod+I` / `Mod+\` 折叠右栏、`Alt+X` 切换问题面板、`Mod+S` 强制刷盘；`Esc` 先关闭活动 AI 表面，否则逐层退出流程或清除选区；存在可撤回/保留的待审 AI 修改且无权限卡阻断时，捕获期 `Mod+Enter` 保留、`Mod+Backspace` 撤回。

代表验证见 `ActivityRail`、`useWorkspaceLayoutState`、`useEditorShortcuts.spec.tsx`、`DeliveryHub.spec.tsx`、`FlowReviewWorkspace.spec.tsx`、`SettingsModal.spec.tsx` 与 `EditorScreen.spec.tsx`。

## 相关页面

- [业务泳道画布与属性检查器](./canvas-and-inspector.md)
- [渲染会话、布局与实时同步](./renderer-state.md)
- [交付路由、快照与契约差异](../contracts/delivery-routes-and-diff.md)
- [资料导入与对话内审查](./ingestion-and-patch-review.md)
- [原生传感器与阶段门禁](../agents/sensor-orchestration.md)
