---
type: architecture
title: 系统架构与依赖边界
description: 三个应用宿主与二十六个共享库（共 29 个 Nx 项目）如何围绕 FM 文档协作、模块分层与平台依赖边界，以及基于 LikeC4 单模型源的 C4 架构图谱与 Nx 漂移门禁。
tags: [architecture, workspace, dependencies, nx, likec4, c4, data-flow, monorepo]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-06T09:02:30.306Z
sources:
  - id: openwiki-source-8037e2358a2c4f9b2c722a11
    resource: repo://AGENTS.md
  - id: openwiki-source-19442573d926816973f7a35a
    resource: repo://apps/cli/src/commands/diff.ts
  - id: openwiki-source-fbc96cb4b0e8dd1af286891a
    resource: repo://apps/cli/src/commands/story.ts
  - id: openwiki-source-e294dea08271a01c5abf94b7
    resource: repo://apps/cli/src/model.ts
  - id: openwiki-source-69d58f985d20203ea0c2f899
    resource: repo://apps/cli/src/router.ts
  - id: openwiki-source-de5c5760d707be19e09eb7e3
    resource: repo://apps/desktop/project.json
  - id: openwiki-source-55138c775f581f8c989ca7dc
    resource: repo://apps/desktop/src/main/agentRuntime.ts
  - id: openwiki-source-8a985fe113b4313884662500
    resource: repo://apps/desktop/src/main/artifactPipeline.ts
  - id: openwiki-source-fc371e1f84c3b5d478075b07
    resource: repo://apps/desktop/src/main/deliveryProjection.ts
  - id: openwiki-source-bb96f2b9f3f707720d566e02
    resource: repo://apps/desktop/src/main/headless.ts
  - id: openwiki-source-5d33672c45ec58cd29dce507
    resource: repo://apps/desktop/src/main/main.ts
  - id: openwiki-source-e9f3db93565f2ef43eb5bb8c
    resource: repo://apps/desktop/src/main/storyIpc.ts
  - id: openwiki-source-f0f06a0981a7ca97c510b44d
    resource: repo://apps/desktop/src/renderer/state/useEditorSession.ts
  - id: openwiki-source-b5ea8c8713a5b04ee1c21d2d
    resource: repo://apps/desktop/vite.main.config.mjs
  - id: openwiki-source-15aba07b973e26bd886a7db3
    resource: repo://apps/desktop/vitest.config.mts
  - id: openwiki-source-aafff9fe243cf0493decb40e
    resource: repo://docs/architecture/likec4.config.json
  - id: openwiki-source-4c31fda47d32f9d781dfb650
    resource: repo://docs/architecture/views.c4
  - id: openwiki-source-18fab4844d8695b257bd644b
    resource: repo://docs/workspace-layout.md
  - id: openwiki-source-0c1cc5dc86ad401eb9678504
    resource: repo://ENVIRONMENT.md
  - id: openwiki-source-2fda883e9b76745f69f487f7
    resource: repo://eslint.config.mjs
  - id: openwiki-source-0c662531e68a2db936eccc7f
    resource: repo://libs/desktop/feature-agent/src/state/usePatchReview.ts
  - id: openwiki-source-3487fdf20c88f517d0a744eb
    resource: repo://libs/evidence-acceptance/package.json
  - id: openwiki-source-1f91a0904801fda4a6bbc7e4
    resource: repo://libs/evidence-agent-sensors/src/sensors/native/nativeStageGate.ts
  - id: openwiki-source-6f04de9cd5b37856e059a081
    resource: repo://libs/evidence-agent-sensors/src/sensors/sensorsEngine.ts
  - id: openwiki-source-9d54a30ae7fe8603951dd3dd
    resource: repo://libs/evidence-agent/src/browser.ts
  - id: openwiki-source-1c67fed1db077d0e39bb80ad
    resource: repo://libs/evidence-agent/src/index.ts
  - id: openwiki-source-ece7f3389ee03e6d65881863
    resource: repo://libs/evidence-agent/src/story/flowStoryProjector.ts
  - id: openwiki-source-6aa1e4535d59378eac1400e6
    resource: repo://libs/evidence-api/src/model/modelIndex.ts
  - id: openwiki-source-c5b5eb647891c695a7ba9bed
    resource: repo://libs/evidence-api/src/projection/projector.ts
  - id: openwiki-source-66c9e1fc070aed34ca49ed14
    resource: repo://libs/evidence-canvas-interaction/src/engine/fulfillmentLayout.ts
  - id: openwiki-source-065718490e2f843a8295e5de
    resource: repo://libs/evidence-canvas-interaction/src/engine/libavoidRouter.ts
  - id: openwiki-source-cb1945d6c831d6c6dd88fe51
    resource: repo://libs/evidence-cel/package.json
  - id: openwiki-source-7c4f607b2d42287b8ffedc0c
    resource: repo://libs/evidence-model-core/package.json
  - id: openwiki-source-2c4cbeffd18cdc1b75d15ef4
    resource: repo://libs/evidence-model-io/src/adapters/diskAdapter.ts
  - id: openwiki-source-4fa503355d9f3a8084bea718
    resource: repo://libs/evidence-model-io/src/adapters/modelRoot.ts
  - id: openwiki-source-21b499e8212285cd43a44d96
    resource: repo://libs/evidence-model-io/src/index.ts
  - id: openwiki-source-e399a918ad3d695b7f506627
    resource: repo://libs/evidence-model-io/src/workspace.ts
  - id: openwiki-source-dd948eb74e58734da3b37ea9
    resource: repo://libs/evidence-schema/package.json
  - id: openwiki-source-ebae7169c4c86b4368b9d4c7
    resource: repo://libs/evidence-schema/src/model/document.ts
  - id: openwiki-source-3a801269d4e9a920c1e0021d
    resource: repo://libs/evidence-schema/src/validation/strictValidate.ts
  - id: openwiki-source-2d798afa87a0b2d7dccd51cb
    resource: repo://libs/evidence-tools/package.json
  - id: openwiki-source-5b54a58d1b51cd490b0e7162
    resource: repo://package.json
  - id: openwiki-source-4f038bcb011ca31e113f59e3
    resource: repo://tools/architecture/check-c4-drift.mjs
  - id: openwiki-source-da160bc746274a42e9362b92
    resource: repo://tools/architecture/sync-architecture.mjs
  - id: openwiki-source-d8dbf281c85f8a886745ac24
    resource: repo://tools/workspace-rules/boundary-drill.mjs
  - id: openwiki-source-df1e4d0dc0a35c64fd0e652b
    resource: repo://tsconfig.base.json
  - id: openwiki-source-98d5ddb014a0fd4d678f6f2a
    resource: repo://tsconfig.json
generated: { by: "pi", at: "2026-12-06T09:02:30.306Z" }
---

# 系统架构与依赖边界

Evidence 的真相源是 `DomainModelDocument`：manifest、entities、relationships、rules、stories。桌面实时编辑与磁盘模型是同一契约的不同时间快照，而不是两套领域语言。当前 workspace 共 **29 个 Nx 项目**：**`apps/desktop`、`apps/cli` 与 `apps/docs` 三个应用**，以及 **26 个共享库**（13 个 `evidence-*` 库与 13 个 `desktop-*` 库）。权威的 C4 分层元素、跨项目关系、双语图谱与 CI 防漂移校验统一收敛在 `docs/architecture/` 的 LikeC4 单一模型源。

## 责任与依赖方向

| 层 / 作用域 | 所有者及关键机制 |
| --- | --- |
| `layer:schema` / `universal` | `evidence-schema`：Zod FM v10 AST（含 `stories`、`capabilities` 与来源规则）、严格语法/语义校验、工具入参 schema 与 canonical JSON，不依赖上层 |
| `layer:domain` / `universal` | `evidence-model-core`：图结构、guarded draft mutations、Immer 会话与撤销历史、RFC 6902、经 `evidence-cel` 调用 `cel-js`、追溯、静态 FM 检查与 `@noble/hashes` 同步 SHA-256 |
| `layer:domain` / `universal` | `evidence-canvas-interaction`：无 DOM 的业务泳道布局、模型适配、可序列化几何和作用域，连线交由 `libavoid` 而非持有 React Flow 视口 |
| `layer:domain` / `universal` | `evidence-ingestion`：非结构化业务资料解析、服务蓝图识别与领域草案编译 |
| `layer:domain` / `universal` | `evidence-tools`：独立承载暴露给内置 Pi 与外部 ACP Agent 的 guarded patch 与共享算子注册表，不绑定具体 SDK |
| `layer:io` / `node` | `evidence-model-io`：工作区发现、`.evidence/model` 与工作区配置读写及字节摘要 |
| `layer:projection` | `evidence-api`：经 `modelIndex` 与 `projector` 从模型及可选 overlay 投影业务路由、API 路由网、HAL/HAL-FORMS 与 OpenAPI 3.1，不依赖 `acceptance` |
| `layer:projection` / `node` | `evidence-acceptance`：单向消费 `evidence-api`、编译分阶段/分层 HTTP 验收套件、生成 Bruno 集合与 GitHub 工作流，运行原生 Node HTTP 测试与固定原生 `oasdiff` |
| `layer:orchestration` / `node` | `evidence-agent`：ACP 客户端、内置 Pi Harness、建模提示词与确定性故事投影；`browser` 子入口提供浏览器可用合同 |
| `layer:orchestration` / `node` | `evidence-agent-sensors`：原生传感器（FM 检查、关键数据审计、API 投影与负向覆盖）、`SensorReport` 折叠与 v6 阶段门禁；API gate 另校验 fresh 投影与摘要匹配 |
| `layer:orchestration` / `node` | `evidence-mcp`：外部 MCP 工具集与本地 socket 桥，不依赖 `agent` 或可视化 feature，二者在桌面宿主汇合 |
| `scope:evals` / `node` | `evidence-evals`：基于 Promptfoo 与 `InMemoryMcpClient` 的离线 Agent 能力、回归、消融与多模型矩阵评测，单向依赖 `shared/model/api/agent/mcp` 而反向受禁 |
| `layer:service` & `contract` / `ui` / `feature` | `desktop-contracts`、`desktop-services`（主进程 IPC/MCP/交付/传感器桥）、`desktop-ui-kit`、`desktop-ui-chat`、`desktop-testing` 与 8 个 `desktop-feature-*`（`agent`/`canvas`/`delivery`/`diagnostics`/`ingestion`/`inspector`/`ledger`/`story`） |
| `type:app` | `desktop`（Electron 主/渲染进程与 Forge 打包）、`cli`（基于 `cac` 组合共享库的 `evidence` 统一入口，支持 `--workspace` 或目录发现，`diff` 接收双工作区位置参数）、`docs`（VitePress 中英双语文档站） |

库不能反向依赖应用；`acceptance` 单向消费 `api`；`scope:evals` 可引用核心/Agent/MCP 库，任何其他 `scope:*` 均不得反向依赖 `scope:evals`。

## 构建与依赖合同

运行时依赖必须声明在实际 importer 的 `package.json` 中，工作区依赖固定使用 `workspace:*`，根 `package.json` 只放开发工具。`eslint.config.mjs` 的 `@nx/enforce-module-boundaries` 按 `type:*`、`layer:*`、`platform:*`、`scope:*` 四维约束依赖边，同时禁止 UI 直接导入 `evidence-model-core` 私有写算子或直接写入方法；`tools/workspace-rules/boundary-drill.mjs` 专门演练并验证违规边必被 lint 拦下。

库导出映射以 `@evidence-poc/source` 为首条件指向 `./src`，`tsconfig.base.json` 设置相同 `customConditions`，各 Vite 与 Vitest 配置必须在 `resolve.conditions` 重复该条件，否则会回退到未构建的 `dist` 而报缺模块错误。根 `tsconfig.json` 引用全部 26 个共享库及 `cli`；`desktop` 由独立 `typecheck` 与 Forge target 检查，`apps/docs` 由 VitePress 独立构建（无须 Go 或 Docker）。

## 单源 C4 架构图谱与 Nx 漂移门禁

`docs/architecture/` 保存单一权威架构模型（`likec4.config.json`、`specification.c4`、`model-context.c4`、`model-core-libs.c4`、`model-desktop-libs.c4`、`views.c4`），并配套中文局部本地化词典 `i18n.zh-CN.json` 与紧凑机器快照 `c4-snapshot.json`。模型覆盖全部 29 个 Nx 项目（通过 `metadata.nxProject` 与真实 manifest 一一映射）及 **7 张核心视图**：L1 上下文（`index`）、L2 运行时容器（`containers`）、3 张 L3 组件视图（`core-pipeline`、`agent-mcp`、`desktop-workbench`）与 2 张动态顺序视图（`flow-schema-to-acceptance`、`flow-desktop-mcp-write`）。

- `pnpm c4:sync`（`tools/architecture/sync-architecture.mjs`）：严格校验 `.c4` 源码（`likec4 validate --max-warnings 0`），调用 LikeC4 WASM Graphviz 布局导出 JSON，渲染 **14 张中英双语 SVG**（7 张视图 × `-en.svg` / `-zh.svg`）到 `apps/docs/public/diagrams/c4/` 供 VitePress 双语文档（`apps/docs/architecture/` 与 `apps/docs/en/architecture/`）嵌入，并更新 `c4-snapshot.json`。
- `pnpm c4:check`（`tools/architecture/check-c4-drift.mjs`）：对比真实 `nx graph` 与 `apps/`、`libs/` manifest，强制核验 `.c4`/配置/词典与 SVG 的 SHA-256 摘要一致、`i18n.zh-CN.json` 翻译完整、29 个 Nx 项目的 `layer`/`platform`/`scope`/`surface` 标签零漂移，以及跨项目依赖边与 C4 模型关系完全一致。

## 从建模到交付

1. `evidence-model-io` 发现并加载 `.evidence/model/`，与 `evidence-model-core` 协同解析为 `DomainModelDocument`。
2. 渲染端 `useEditorSession` 通过 `ModelSession.dispatch` 执行已注册算子并维护选择与撤销历史；桌面主进程在 `main.ts` 组合项目、AI、统一设置（`settingsIpc`）、故事、交付与 Agent IPC（无头 `--mcp-stdio` / `--acp-builtin` 由 `headless.ts` 承担），MCP 写入在主进程镜像校验后原子提交并向 renderer 广播 `PatchTransaction` 重放。
3. 故事投影 `flowStoryProjector` 优先读取步骤上的 `narration`，缺省时根据模型事实与 `basedOn` 前置步骤生成中文文案，桌面放映与 CLI 共享同一投影逻辑。
4. 磁盘交付流水线 `artifactPipeline` 以已保存修订为输入触发持久化后检查与产物生成，区别于以编辑器实时修订为输入的实时预览（`deliveryProjection`）。
5. CLI 与桌面交付经 `evidence-api` 生成 OpenAPI 3.1、API 路由网与 HAL 拓扑，经 `evidence-acceptance` 编译并执行 Node HTTP 验收及契约兼容/fuzz 门禁。

## 相关页面

- [快速开始与任务导航](../quickstart.md)
- [FM v10 语言与严格契约](../language/fm-dsl.md)
- [桌面宿主与项目生命周期](../desktop/app-shell.md)
- [统一 CLI 与分层验收工作流](../workflows/cli-governance.md)
- [构建、打包与维护](../operations/build-and-package.md)
