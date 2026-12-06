---
type: architecture
title: 桌面宿主与项目生命周期
description: Electron 窗口管理、preload 七大 typed API 命名空间、项目持久化与冲突检测、统一工作区设置 IPC、本地交付流水线及无头子进程边界。
tags: [desktop, electron, ipc, preload, settings, project-store, windows]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-06T09:02:30.306Z
sources:
  - id: openwiki-source-f85ce0e3a462797434d822a8
    resource: repo://apps/desktop/src/main/agentIpcHandlers.ts
  - id: openwiki-source-55138c775f581f8c989ca7dc
    resource: repo://apps/desktop/src/main/agentRuntime.ts
  - id: openwiki-source-db59d33fa24fde2a30d85df7
    resource: repo://apps/desktop/src/main/ai/aiConfigIpc.ts
  - id: openwiki-source-bac6e4737fa193d3a8a82a82
    resource: repo://apps/desktop/src/main/ai/aiConfigService.ts
  - id: openwiki-source-ee9493763161e9c7bd4710a4
    resource: repo://apps/desktop/src/main/appPreferences.ts
  - id: openwiki-source-8a985fe113b4313884662500
    resource: repo://apps/desktop/src/main/artifactPipeline.ts
  - id: openwiki-source-c8d6c908e749a45544b1e625
    resource: repo://apps/desktop/src/main/deliveryIpc.ts
  - id: openwiki-source-bb96f2b9f3f707720d566e02
    resource: repo://apps/desktop/src/main/headless.ts
  - id: openwiki-source-116417bc4058f5af8fe23abc
    resource: repo://apps/desktop/src/main/livePersistence.ts
  - id: openwiki-source-5d33672c45ec58cd29dce507
    resource: repo://apps/desktop/src/main/main.ts
  - id: openwiki-source-934367cee5dc2ef07c9fb835
    resource: repo://apps/desktop/src/main/modelWatcher.ts
  - id: openwiki-source-1ea7682f1abe09b6e2edbf92
    resource: repo://apps/desktop/src/main/projectIpc.spec.ts
  - id: openwiki-source-7bb156d03ddba2cff4399f8b
    resource: repo://apps/desktop/src/main/projectIpc.ts
  - id: openwiki-source-7d6301f8bedb09df7ce20329
    resource: repo://apps/desktop/src/main/projectStore.ts
  - id: openwiki-source-c61f941f447e2e736df88948
    resource: repo://apps/desktop/src/main/settingsIpc.ts
  - id: openwiki-source-96631daa0b2c8e332a97ecb3
    resource: repo://apps/desktop/src/main/windows.ts
  - id: openwiki-source-e7883d7e0923e51ae8b6bf50
    resource: repo://apps/desktop/src/preload/index.ts
  - id: openwiki-source-6651f1ec072a303df17f1059
    resource: repo://apps/desktop/src/renderer/App.spec.tsx
  - id: openwiki-source-11fabacb6c2c8bcce85a2dd4
    resource: repo://apps/desktop/src/renderer/App.tsx
  - id: openwiki-source-8cf0a9a71aa931358b6f4ffc
    resource: repo://apps/desktop/src/renderer/components/dashboard/CreateProjectModal.tsx
  - id: openwiki-source-22956292b0951fa33ef92a77
    resource: repo://apps/desktop/src/renderer/screens/DashboardScreen.tsx
  - id: openwiki-source-f0f06a0981a7ca97c510b44d
    resource: repo://apps/desktop/src/renderer/state/useEditorSession.ts
  - id: openwiki-source-87e5669496e1e215691f3e0c
    resource: repo://apps/desktop/src/renderer/state/useLiveModelBridge.ts
  - id: openwiki-source-4118fb8b792cfa64e27f061d
    resource: repo://libs/desktop/feature-ingestion/src/IngestDraftModal.tsx
  - id: openwiki-source-582687140a7ffcc45796a4a5
    resource: repo://libs/desktop/services/src/mcpBridgeRuntime.ts
  - id: openwiki-source-697d89ca37efe8b1eaf6801e
    resource: repo://libs/desktop/services/src/mcpIpcHandlers.ts
  - id: openwiki-source-26d2bfdeaab3b9cf414f5bfe
    resource: repo://libs/desktop/services/src/modelSource.ts
  - id: openwiki-source-2c4cbeffd18cdc1b75d15ef4
    resource: repo://libs/evidence-model-io/src/adapters/diskAdapter.ts
  - id: openwiki-source-e399a918ad3d695b7f506627
    resource: repo://libs/evidence-model-io/src/workspace.ts
generated: { by: "pi", at: "2026-12-06T09:02:30.306Z" }
---

# 桌面宿主与项目生命周期

`apps/desktop` 是 Electron 可视化宿主（`apps/cli` 与 `apps/docs` 为同仓库独立应用）。主进程管理文件系统、子进程与原生工具，渲染进程持有 `ModelSession`；窗口启用 `contextIsolation: true`、`nodeIntegration: false`，`preload/index.ts` 仅经 `contextBridge` 暴露 `window.evidenceAPI` 而不泄露 `fs` 或 `ipcRenderer`。

## 启动、无头子进程与窗口路由

`main.ts` 就绪后创建 `recent-projects.json` 存储、`appPreferences` 与 `AiConfigService`，按序注册 `agent`、`project`、`story`、`aiConfig`、`delivery` 与 `settings` IPC；随后同步 Cursor/Claude Desktop 的 MCP 客户端配置并启动本地 socket 桥（配置失败降级为空列表，桥失败写入 stderr 但不阻塞窗口打开），最后打开 Dashboard。应用 `will-quit` 时清理 AI 配置、Story、Agent 与 MCP 桥；`before-quit` 会等待 `livePersistence` 与 `artifactPipeline` 排空。

无头模式逻辑已收敛至独立入口 `apps/desktop/src/main/headless.ts`：当桌面二进制以 `ELECTRON_RUN_AS_NODE=1` 拉起并传入 `[headlessEntry, '--mcp-stdio']` 或 `[headlessEntry, '--acp-builtin']` 时，仅连接本地 MCP socket 桥或启动内置 Pi ACP 子进程，不打开 Electron 窗口、不读取项目存储，也不注册 MCP 客户端。

窗口策略：Dashboard 默认 `1024×680`（最小 `900×600`），Editor 默认 `1440×900`（最小 `1180×760`），采用无框隐藏标题栏。`windows.ts` 以 `realpath` 解析后的 `rootPath` 为键去重编辑窗口，重复打开时聚焦原窗口，并在导入场景下通过 `WeakMap` 为新窗口保留一次性 `initialPrompt`；无令牌 MCP 请求使用 `listEditorWindows()` 首个窗口。Hash 路由支持开发服务与打包协议 `evidence://app/index.html#/editor?rootPath=...`。

## Preload 合同（7 个命名空间）

`window.evidenceAPI` 按 `desktop-contracts` 划分为 `aiConfig`、`settings`、`projects`、`story`、`agent`、`mcp`、`system` 七组（`apps/desktop/src/preload/index.ts`）：

- `settings` 统一提供工作区配置（`.evidence/config.json`）、可选 `deployment.overlay.json` 读写与本机应用偏好（`canvasLens`、`autoUpdate`、`theme`）及变更订阅。
- `projects` 包含工作区目录/模板读取与创建、防抖持久化队列与产物流水线状态订阅，以及只读交付预览（`deliveryLivePreview` / `updateDeliverySelection`）。
- `agent`、`story`、`aiConfig`、`mcp` 分别承担 ACP 会话、Story 投影加载、模型配置及本地桥状态。

调用均通过 `ipcRenderer.invoke` 或返回取消函数的事件监听；`mcp.respond` 使用单向 `send` 回复主进程请求。特性模块通过窄接口接收端口，仅 App Shell 直接读取 `window.evidenceAPI`。

## 工作区持久化、设置事务与外部冲突

`ProjectStore` 打开工作区时每次从磁盘读取 `.evidence/model/` 而不缓存模型文档；创建工作区时以独占方式写入 `.evidence/` 与托管工作流，拒绝覆盖既有入口。最近项目列表单独保存在 `userData`，最多保留 20 条并以临时文件原子替换。

编辑变更由 `livePersistence` 在主进程按工作区所有者与 `persistenceId` 接收，经 400ms 防抖后串行写入磁盘（等待期间最多保留一份最新待写快照）；`ProjectStore.write` 在写前比对源摘要、跳过无变化的字节并将写后摘要发回确认，关闭窗口时 `before-quit` 等待待写队列排空。Chokidar 通过 `watchModelSource` 监控真实模型树与清单，主进程重新计算 `fingerprint` 以忽略自身写入；若发现磁盘已被外部编辑修改，则标记外部冲突并阻止覆盖待审改动，直到用户显式重新加载。

`settingsIpc`（`apps/desktop/src/main/settingsIpc.ts`）对同一个工作区根路径串行执行设置更新：通过 `ownsProject` 校验窗口权限，先校验 `expectedRevision` 防并发覆盖，若启用部署单元切分则同时验证 `deploymentOverlay`；写入 `config.json` 失败时会自动回滚此前新建或修改的 `deployment.overlay.json`，成功后再触发 `artifactPipeline` 重新投影；本机 `appPreferences` 则按序列写入 `userData/preferences.json` 并广播 `appPreferencesChanged` 到所有窗口。

## 主进程服务边界

- **AI 配置**：`AiConfigService` 在主进程保管凭据、内置 Pi 模型配置与外部 ACP CLI 启动参数；配置变更会触发 `agentIpc.resetModels()` 重置活跃会话。
- **实时预览与产物流水线**：`deliveryIpc` 对编辑会话执行只读即时预览；`artifactPipeline` 仅基于通过源摘要复核的最新已保存磁盘修订按工作区单泳道异步生成草稿、发布切片（受配置控制）、Acceptance 与 `SensorReport`，旧任务结果过期不覆盖新提交。
- **资料导入与 MCP**：资料导入先经 `projects.create` 建立空白工作区，再把原文作为一次性 `initialPrompt` 随新编辑窗口打开后交由画布 Agent 草拟；`agentIpcHandlers` 按规范化 `rootPath` 绑定唯一编辑窗口，MCP 写入直接在主进程校验并广播 `PatchTransaction` 给 renderer 重放。

## 验证入口

`projectStore.spec.ts`、`projectIpc.spec.ts`、`modelWatcher.spec.ts`、`livePersistence.spec.ts`、`artifactPipeline.spec.ts` 分别守护工作区创建、磁盘冲突、防抖串行持久化与产物流水线；`App.spec.tsx` 与各类 IPC specs（含 `appPreferences.spec.ts`）验证 Hash 路由、生命周期与并发守卫。

## 相关页面

- [系统架构与依赖边界](../architecture/overview.md)
- [渲染会话、布局与实时同步](./renderer-state.md)
- [工作区、台账与交付](./workspace-surfaces.md)
- [ACP Agent 与 Pi Harness](../agents/pi-harness.md)
- [MCP 工具与桌面桥](../agents/mcp-integration.md)
