---
type: frontend
title: 业务泳道画布与属性检查器
description: 业务泳道的上下文几何和 libavoid 路由、React Flow 视口、签约角色对齐、诊断和检查器。
tags: [canvas, layout, swimlane, react-flow, inspector, cel, renderer]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-05T08:16:24.879Z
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
  - id: openwiki-source-3b8cee887561dc24e2e125cf
    resource: repo://libs/evidence-canvas-interaction/src/ruler/math.ts
  - id: openwiki-source-8d0ffb3d7528805a524ee47f
    resource: repo://libs/evidence-canvas-interaction/src/selection/contextScope.ts
  - id: openwiki-source-40ed2cf21089af3de30a0699
    resource: repo://libs/evidence-canvas-interaction/src/selection/hoverHighlight.ts
generated: { by: "pi", at: "2026-12-05T08:16:24.879Z" }
---

# 业务泳道画布与属性检查器

职责分四层：canvas-interaction 负责无 DOM/React 的 业务泳道布局与几何；desktop feature-canvas 渲染 React Flow；feature-inspector 负责模型编辑与字段元数据；feature-inspector/inspector 注册字段与参考约束。app 组合它们，不直接进口 React Flow/CodeMirror。

## 业务泳道布局

`computeFulfillmentLayout` 用上下文业务带放置结构节点，将履约请求与结果分组，再用 libavoid 的一个路由事务选择折线。签约角色与其扮演者对齐；画布的流程、耦合等视图是几何上的投影。布局不依赖 DOM，`useGraphLayout` 按模型、显示模式和占位符计算。

适配器把每个 Context 作为布局根的直接子节点，按 `contextRef` 归入卡片，保留空 Context 和未归属的卡片。布局对象保留本地坐标和世界坐标，折线在展平时累加容器偏移；布局树中的边缺路线会报错。

跨 Context 或 plays_role 用虚线，plays_role 有箭头。责任线来自显式 roleRefs 和 responsibleRoleRef。`toSerializableLayout` 提供不携领域对象与 Map 的几何表示。

## React Flow 只管理视口

适配器先列 Context，再通过 `parentId` 把归属卡片的本地坐标交给 React Flow；未归属卡片使用根坐标。显式初始尺寸与连接点让首次测量前边就能渲染。关系和履约配对保留布局提供的世界坐标折线。

CanvasViewport 用 React Flow 管理平移、捏合缩放与视口适配，不允许通过 React Flow 拖拽或连线。滚轮缩放关闭，缩放范围 0.1–2；点击空白或 Context 底纸清除选择。

fit 使用布局或 scope 的 bounds；切换 scope 时重新取景，同 scope 布局更新尽可能保留视口语境，评审新增节点可另行请求取景。HUD render prop 暴露缩放、适配、网格和小地图操作，app 在浮动 HUD 上追加工程透视和清选区。

scope 是既有布局上的遮罩：保留所选 Context、归属对象、一跳邻居、必要边框及相关边，据此计算 bounds，不重新布局。`computeHighlight` 除邻接对象和责任角色外，也沿履约结果与凭证角色引用追踪局部链；未知 ID 不压暗画布。

## 节点、边、补丁与诊断

NodeCard 通过时段、时点或普通卡片形状展示对象：带 `occurrence` 时间角色的凭证是时点，其余凭证是时段，非凭证使用普通卡片。卡片显示参与方、责任或 API 状态；过期 API 预览不伪装成当前覆盖。

FulfillmentEdge 绘制布局提供的折线，并叠加诊断、基数标签和故事播放样式。`plays_role` 边带箭头；履约配对的细虚线表示已有履约声明，不对应凭空新增的模型关系。ChangeRing 只标当前模型新增/删除/修改，不改对象颜色。

DiagnosticIndex 只用已知 target（#前实体/关系）或真实 Context fallback，不解析消息猜引用；按 issueId 去重、保留最高 severity。Markers 画 outline/count，忽略 out-of-scope，点击把原 issues 交 app 定位。报告过期时 app 丢弃整个 index，见[renderer 状态](./renderer-state.md)。

## 声明式 Inspector 与事务

右侧检查器根据选区显示对象、关系、全局概览或多选。工程透视允许展示对象的接口投影。履约区展示模型声明的确认凭证与凭证角色；需要讨论的派生规则可通过 AI 意图进入评审，重命名等保留的快捷变更走类型化会话命令。

字段清单用同一模型的字段分类及关键数据台账条目显示 API 来源与提供方，而不是维护另一份字段归属。CEL 查看器使用模型候选对象运行原生分析，并将诊断与表达式一并展示。

### 故事步骤的履约 I/O

当前步骤的写入接口以「前置读取 → 核心提交 → 结果回查」展示。除超媒体入口外，领域种子只在本步的路径参数、派生规则引用或直接因果依赖用到该实体时才列为前置读取；故事里存在该种子不代表每一步都读取它。

成功创建履约请求（包括补偿请求）时，提交响应和规范详情回查的结构与 JSON 示例都显示 `requestState: "open"`。成功提交确认时，服务端加工区列出对相应请求生效的 `on_emit` 完成与违约规则，分别显示条件跃迁 `open → completed` 或 `open → breached`。这是规则展示，不是客户端执行或判定结果。

## 相关页面

- [渲染会话、布局与实时同步](./renderer-state.md)
- [工作区、台账与交付](./workspace-surfaces.md)
- [关键数据、派生与来源追溯](../language/key-data-and-provenance.md)
