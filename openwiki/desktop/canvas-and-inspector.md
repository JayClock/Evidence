---
type: frontend
title: 业务泳道画布与属性检查器
description: 业务泳道几何与 libavoid 路由、React Flow 视口、工程透视下的 API 路由连通性叠加与网络健康徽标、故事叙事标牌、字段来源清单及步骤履约 I/O 与负向防御检查。
tags: [canvas, layout, swimlane, react-flow, inspector, api-network, cel, renderer]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-06T09:02:30.306Z
sources:
  - id: openwiki-source-50653d85dd136bcea03c759a
    resource: repo://apps/desktop/README.md
  - id: openwiki-source-8e402d467433b1e5f7f64178
    resource: repo://apps/desktop/src/renderer/screens/editor/EditorCanvasStage.tsx
  - id: openwiki-source-bcda79c0fdad4cd5c098911b
    resource: repo://apps/desktop/src/renderer/screens/editor/useCanvasQuickMutations.ts
  - id: openwiki-source-269b4334df0f0e56a2b6595b
    resource: repo://apps/desktop/src/renderer/screens/EditorPlayback.integration.spec.tsx
  - id: openwiki-source-f0f06a0981a7ca97c510b44d
    resource: repo://apps/desktop/src/renderer/state/useEditorSession.ts
  - id: openwiki-source-50f41d92dd610018f85692d8
    resource: repo://apps/desktop/src/renderer/state/useGraphLayout.ts
  - id: openwiki-source-c3f380ab8a670460d9653b41
    resource: repo://libs/desktop/feature-canvas/src/ArchitectureRoutes.tsx
  - id: openwiki-source-0e9598c3f82a767e6ca10632
    resource: repo://libs/desktop/feature-canvas/src/CanvasViewport.tsx
  - id: openwiki-source-f061fbcec05a0bf931e07581
    resource: repo://libs/desktop/feature-canvas/src/colors.ts
  - id: openwiki-source-f172557f5294fb7b6d40b660
    resource: repo://libs/desktop/feature-canvas/src/diagnosticIndex.ts
  - id: openwiki-source-6e68c0c1e5717ade71a301bb
    resource: repo://libs/desktop/feature-canvas/src/DiagnosticMarkers.tsx
  - id: openwiki-source-4627c03fe3c69aaf82172492
    resource: repo://libs/desktop/feature-canvas/src/FulfillmentEdge.tsx
  - id: openwiki-source-7a1228eb46af6c602fefd762
    resource: repo://libs/desktop/feature-canvas/src/NodeCard.tsx
  - id: openwiki-source-6d874554d1c41740fadb809b
    resource: repo://libs/desktop/feature-canvas/src/useReactFlowAdapter.ts
  - id: openwiki-source-000b39f31699cab4b8d68ff9
    resource: repo://libs/desktop/feature-inspector/src/inspector/AttributeDataGrid.tsx
  - id: openwiki-source-124f96739a75992558c391b8
    resource: repo://libs/desktop/feature-inspector/src/inspector/cel/CelCodeMirrorViewer.tsx
  - id: openwiki-source-a53a7bfdf40eccf7935bee73
    resource: repo://libs/desktop/feature-inspector/src/inspector/EntityInspectorPane.tsx
  - id: openwiki-source-eeff197f4f41b9f080a458eb
    resource: repo://libs/desktop/feature-inspector/src/inspector/EntityRoutesSection.tsx
  - id: openwiki-source-f7e8d09c3ed8fd5b35774669
    resource: repo://libs/desktop/feature-inspector/src/inspector/FlowChainTable.tsx
  - id: openwiki-source-2705304ded6d7ebcd7c41094
    resource: repo://libs/desktop/feature-inspector/src/inspector/FulfillmentPairSection.tsx
  - id: openwiki-source-907db0a62784e18d1d287ccf
    resource: repo://libs/desktop/feature-inspector/src/inspector/KeyDataProvenanceView.tsx
  - id: openwiki-source-0bbf7fcc3eebc0d544d9c1ef
    resource: repo://libs/desktop/feature-inspector/src/inspector/resolveEntityApiView.ts
  - id: openwiki-source-329e2fdd1b963b693d975c9a
    resource: repo://libs/desktop/feature-inspector/src/RightInspector.tsx
  - id: openwiki-source-9ee70d5240554c9ba831c12f
    resource: repo://libs/evidence-canvas-interaction/src/adapter/domainToLayoutTree.ts
  - id: openwiki-source-83718bb983fce0c284abb003
    resource: repo://libs/evidence-canvas-interaction/src/adapter/layoutTreeToGraph.ts
  - id: openwiki-source-933a43e088b5330b0086d177
    resource: repo://libs/evidence-canvas-interaction/src/engine/fulfillmentLayout.spec.ts
  - id: openwiki-source-66c9e1fc070aed34ca49ed14
    resource: repo://libs/evidence-canvas-interaction/src/engine/fulfillmentLayout.ts
  - id: openwiki-source-7df3ae17b1f14e113dbe0f71
    resource: repo://libs/evidence-canvas-interaction/src/engine/libavoidRouter.spec.ts
  - id: openwiki-source-0ae760ad3a5c96a106b90cc0
    resource: repo://libs/evidence-canvas-interaction/src/layout/serializable.ts
  - id: openwiki-source-66b7977509885454f014f8d1
    resource: repo://libs/evidence-canvas-interaction/src/overlay/devOverlay.ts
  - id: openwiki-source-3b8cee887561dc24e2e125cf
    resource: repo://libs/evidence-canvas-interaction/src/ruler/math.ts
  - id: openwiki-source-8d0ffb3d7528805a524ee47f
    resource: repo://libs/evidence-canvas-interaction/src/selection/contextScope.ts
  - id: openwiki-source-40ed2cf21089af3de30a0699
    resource: repo://libs/evidence-canvas-interaction/src/selection/hoverHighlight.ts
generated: { by: "pi", at: "2026-12-06T09:02:30.306Z" }
---

# 业务泳道画布与属性检查器

桌面画布与检查器分四层协作：`evidence-canvas-interaction` 负责无 DOM/React 的业务泳道几何、工程覆盖层模型（`buildDevOverlay`）与标牌/跟随相机计算；`desktop-feature-canvas` 渲染 React Flow、节点卡片、关系折线、路由徽标与故事标牌；`desktop-feature-inspector` 组织右栏检查器、字段来源、接口 I/O 链与负向防御；app shell 仅负责组合与事件回调，避免跨层直接导入 React Flow 或底层布局实现。

## 业务泳道布局与工程叠加层

`computeFulfillmentLayout` 按上下文业务带放置结构节点、分组履约请求与确认，再经 `libavoid` 在单个路由事务内计算正交折线；签约角色与扮演它的参与方对齐。适配器将 Context 作为布局根的直接子节点、按 `contextRef` 归入实体卡片并保留局部与世界坐标，`toSerializableLayout` 输出无 DOM、无 Map 的纯几何树供测试与序列化消费。

跨 Context 关系与 `plays_role` 使用虚线（`plays_role` 带箭头），责任线源自 `roleRefs` 与 `responsibleRoleRef`。在工程透视（`buildDevOverlay`）下，`evidence-canvas-interaction` 额外投影结构边、演化稳定性等级与 `ApiNetworkProjection`（汇总每个实体挂接路由的 `reachable` / `partial_pruned` / `unreachable` / `broken` 状态与入口标识）。

## React Flow 只管理视口

`useReactFlowAdapter` 先列出 Context 再以 `parentId` 传递子卡片坐标（未归属卡片使用根坐标），为首次测量前预留初始尺寸与句柄，并对关系边与履约配对直接沿用布局器计算出的世界坐标折线。`CanvasViewport` 只由 React Flow 控制平移、捏合缩放与视口 fit，禁止通过 React Flow 自由拖拽节点或重连关系；点击画布空白或 Context 底纸取消选中。

视口拟合基于布局或 `computeContextScope` 遮罩后的作用域边界：切换 scope 时重新取景，同 scope 下尽量保留视口上下文（新增评审对象可触发跟随）；`placeStoryCallout` 与 `computeCameraFollow` 在故事放映期间放置 `StoryCalloutOverlay` 叙事标牌，避免遮挡焦点节点与邻接连线。

## 节点、路由连通性与诊断

`NodeCard` 按凭证时间角色展示不同外形（带 `occurrence` 为时点卡片、其余凭证为时段卡片、参与方/标的为普通卡片）。开启工程透视时，节点通过 `ArchitectureRoutes` 显示主路由、`+N` 折叠数量、“入口”标签与连通性圆点（`路由可达`、`含裁剪路由`、`存在不可达路由`、`Overlay 断链`）以及过期提示（`API 待刷新`）。

`FulfillmentEdge` 绘制正交折线，按需叠加诊断色、基数筹码、变更光环与故事序号；`plays_role` 绘制箭头，履约配对的细虚线表达既有履约声明而非新增模型关系。`createDiagnosticIndex` 仅按明确 `targetNodeId` 前缀或 `contextRef` 回退挂接诊断，不从文本猜 ID；过期报告由应用整份丢弃。

## 右侧检查器、字段来源与履约 I/O

`RightInspector` 根据选区分发对象详情（`EntityInspectorPane`）、关系详情、多选摘要或全局概览（`OverviewInspectorPane`）；支持内联更名等受控快捷算子与 AI 意图分派，并对能力契约、`on_emit` 完成/违约规则及不变量提供专门卡片（CEL 表达式经原生分析展示诊断）。

字段清单（`AttributeDataGrid.tsx`）复用 `fieldFor`（按 `derived`、`service-value`、`service-id`、`service-time`、`caller` 归类，在 `participant` 只读属性上显示“领域只读”）与 `buildKeyDataLedger`（经 `KeyDataProvenanceView` 展示提供方与待确认提醒），不另建静态副本；模型关键字段可直接唤醒 `FieldSourceEditor` 绑定来源。

在工程透视下，`EntityInspectorPane` 同时计算并传入两类视图给 `EntityRoutesSection`：

1. **路由连通性与静态/动态接口链**：若选中实体处于故事放映某一步，`resolveEntityApiView` 与 `FlowChainTable` 将该步写入接口渲染为「① 前置读取 → ② 核心提交 → ③ 结果回查」（仅当路径参数、派生引用或因果依赖实际使用某领域种子时才列入前置读取）。成功创建普通或补偿履约请求时，请求回查与 JSON 示例均显示 `"requestState": "open"`；提交履约确认时，服务端加工区仅列出匹配该确认与请求的 `on_emit` 完成/违约规则，展示 `open → completed` / `open → breached` 状态跃迁。开启连通性明细后可折叠查看每条路由的网络状态、Overlay 断链警示与诊断摘要。
2. **每条 POST 路由的负向防御检查**：通过 `routeNegativeCasesOf` 汇总模型中已编写的业务反例及后端自动派生的防御规则（`negativeDefenses`），在检查器底部折叠为「接口异常校验（业务反例 · 自动派生）」并通过 `RouteNegativeChecks` 展示明细。

## 验证入口

`fulfillmentLayout.spec.ts`、`libavoidRouter.spec.ts`、`layoutTreeToGraph.spec.ts` 验证布局几何、配对角色对齐与折线映射；`AttributeDataGrid.spec.tsx`、`EntityRoutesSection.spec.tsx`、`resolveEntityApiView.spec.ts` 与 `EditorPlayback.integration.spec.tsx` 守护字段来源、三段式 I/O 链、`requestState: "open"` 示例与状态跃迁规则展示。

## 相关页面

- [渲染会话、布局与实时同步](./renderer-state.md)
- [工作区、台账与交付](./workspace-surfaces.md)
- [关键数据、派生与来源追溯](../language/key-data-and-provenance.md)
- [交付路由、快照与契约差异](../contracts/delivery-routes-and-diff.md)
