---
type: guide
title: 快速开始与任务导航
description: 从干净环境安装 Evidence 框架（含 api:setup、fuzz:setup、c4:check），并用 commodity-rfp 跑通桌面工作台、FM v10 检查、Acceptance v14 导出、HTTP 验收与 Schemathesis fuzz。
tags: [quickstart, onboarding, navigation, commands, commodity-rfp]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-06T09:02:30.306Z
sources:
  - id: openwiki-source-5466111549d3bdae4dce66a7
    resource: repo://apps/cli/package.json
  - id: openwiki-source-b0f3bd7883adc4051b167434
    resource: repo://apps/cli/src/commands/fuzz.ts
  - id: openwiki-source-fbc96cb4b0e8dd1af286891a
    resource: repo://apps/cli/src/commands/story.ts
  - id: openwiki-source-69d58f985d20203ea0c2f899
    resource: repo://apps/cli/src/router.ts
  - id: openwiki-source-50653d85dd136bcea03c759a
    resource: repo://apps/desktop/README.md
  - id: openwiki-source-55138c775f581f8c989ca7dc
    resource: repo://apps/desktop/src/main/agentRuntime.ts
  - id: openwiki-source-8a985fe113b4313884662500
    resource: repo://apps/desktop/src/main/artifactPipeline.ts
  - id: openwiki-source-116417bc4058f5af8fe23abc
    resource: repo://apps/desktop/src/main/livePersistence.ts
  - id: openwiki-source-5d33672c45ec58cd29dce507
    resource: repo://apps/desktop/src/main/main.ts
  - id: openwiki-source-87e5669496e1e215691f3e0c
    resource: repo://apps/desktop/src/renderer/state/useLiveModelBridge.ts
  - id: openwiki-source-eb64da3d440064cfd8e29c7a
    resource: repo://docs/api-projection-v6.md
  - id: openwiki-source-0c1cc5dc86ad401eb9678504
    resource: repo://ENVIRONMENT.md
  - id: openwiki-source-b3d72f991963ce59e3fd552c
    resource: repo://examples/commodity-rfp/README.md
  - id: openwiki-source-c8b39dcd2a245cd9301a976a
    resource: repo://examples/README.md
  - id: openwiki-source-1d03de27b22f1e35cff14582
    resource: repo://libs/evidence-acceptance/src/runner/index.ts
  - id: openwiki-source-be4ecf29feda5ec973d60afb
    resource: repo://libs/evidence-agent/src/prompts/index.ts
  - id: openwiki-source-ece7f3389ee03e6d65881863
    resource: repo://libs/evidence-agent/src/story/flowStoryProjector.ts
  - id: openwiki-source-c2661f92a019ff62d0f18c05
    resource: repo://libs/evidence-api/src/projection/routes.ts
  - id: openwiki-source-f99a8ad205e191b6e17d7c5b
    resource: repo://libs/evidence-api/src/projection/topology.ts
  - id: openwiki-source-38e18c58a2be3089edddbc1a
    resource: repo://libs/evidence-model-core/src/adapters/modelSourceFiles.ts
  - id: openwiki-source-b4abb2821db0f045818014a1
    resource: repo://libs/evidence-model-core/src/session/createModelSession.ts
  - id: openwiki-source-9008514a60858ff717f539ab
    resource: repo://libs/evidence-model-core/src/validation/fmCheck.ts
  - id: openwiki-source-ebae7169c4c86b4368b9d4c7
    resource: repo://libs/evidence-schema/src/model/document.ts
  - id: openwiki-source-8b53e11e448e84683dfc92bb
    resource: repo://libs/evidence-schema/src/model/entity.ts
  - id: openwiki-source-c9abc882639915c77dd64531
    resource: repo://libs/evidence-schema/src/model/rule.ts
  - id: openwiki-source-5b54a58d1b51cd490b0e7162
    resource: repo://package.json
  - id: openwiki-source-98d5ddb014a0fd4d678f6f2a
    resource: repo://tsconfig.json
generated: { by: "pi", at: "2026-12-06T09:02:30.306Z" }
---

# 快速开始与任务导航

Evidence 工作台采用**履约建模法（FM v10）**：先使用与后端语言/框架无关的领域 DSL 描述权责主体、边界 Context、请求时段与确认时刻、Role 能力边界以及 CEL 派生与判定规则，再投影出 OpenAPI 3.1、API Network 与 HTTP Acceptance v14 验收套件。桌面画布、CLI、原生传感器与生成器共用同一模型真相，静态检查与导出契约永远不等于后端已完成实现。

---

## 1. 从干净环境启动

仓库基于 **Node.js 22**、**pnpm 12.16.1** 与 **Nx 23.2.0** 构建：

```bash
pnpm install
pnpm api:setup                 # 安装固定原生 oasdiff 1.38.0（契约 Diff 与验收测试需要）
pnpm fuzz:setup                # 可选：安装固定 Schemathesis CLI（运行 evidence fuzz / examples:fuzz 需要）
pnpm exec nx build cli
pnpm evidence --help
pnpm desktop                   # 启动 Electron 桌面工作台
```

- **解析与构建体系**：工作区包通过 `@evidence-poc/source` 条件优先解析 `src/`；根 `build`/`test`/`lint` 由 Nx 分发，内置根脚本快捷提供 `pnpm evidence`、`pnpm evidence:inspect`、`pnpm evidence:export`、`pnpm evidence:diff`、`pnpm examples:verify`、`pnpm examples:fuzz`、`pnpm c4:check` 与 `pnpm docs:build`。删除 `node_modules` 后须重新执行 `pnpm install` 及所需原生工具准备脚本。

---

## 2. 用商品询价案例（`commodity-rfp`）走通 CLI 全流程

可在空目录运行 `pnpm evidence init --workspace /path/to/project --name '履约模型'` 创建新工作区（遇到已有 `.evidence` 入口不会覆盖）；模型持久化在 `.evidence/model/`（`model.json` + 四类源树），Schema 与 Prompt 均随包发布而非从用户工作区发现。

```bash
# 1) 模型盘点、作用域静态检查与离线故事放映
pnpm evidence inspect --workspace examples/commodity-rfp --json
pnpm evidence check --workspace examples/commodity-rfp --scope c4ba2d7b-cf05-58b9-95e4-d24365c36c34 --json
pnpm evidence story --workspace examples/commodity-rfp --flow order-from-quotation

# 2) 验证已提交产物与模型逐字节一致
pnpm evidence export --workspace examples/commodity-rfp --verify

# 3) 对真实本地后端执行黑盒 HTTP 验收（commodity-rfp 自带零依赖参考服务）
pnpm example:commodity-rfp:accept
# 或分两终端手工运行：
# 终端 A: pnpm example:commodity-rfp:server
# 终端 B: pnpm evidence test --workspace examples/commodity-rfp --target http://127.0.0.1:8080 --verbose

# 4) 执行 OpenAPI 契约 Fuzz（需先完成 pnpm fuzz:setup）
pnpm examples:fuzz --example commodity-rfp

# 5) 检验所有 7 个教学样例 & Living C4 架构未发生漂移
pnpm examples:verify
pnpm c4:check && pnpm c4:test
```

- **产物与超媒体**：`evidence export` 输出聚合与上下文 OpenAPI 3.1 到 `.evidence/delivery/release/`，编译 **v14 分层验收套件**（`smoke`/`happy`/`authored_negative`/`derived_negative` 及可选 Bruno 调试文件）到 `.evidence/acceptance/`，并同步 `.github/workflows/`；默认采用 `hal`，指定 `hal-forms` 时 `--verify` 须一致。
- **离线故事放映**：`evidence story` 优先读取步骤中的 `narration`，缺省时由 `flowStoryProjector` 基于模型事实自动生成文案，不访问后端。

---

## 3. 开始桌面端工作

在 Electron 桌面工作台中打开已有工作区、选择模板或“从资料导入”由画布 AI 起草：

- **快捷切换与编辑**：`Cmd/Ctrl+1` 打开**总台账**（支持关键数据提供方、待决策筛选与 CSV 导出）；`Cmd/Ctrl+2` 打开**体检 / 诊断面板**；`Cmd/Ctrl+3` 播放**业务流**并在“如果不按约定发生？”面板做只读 What-If 推演或联动 AI 续写分叉（`Cmd/Ctrl+Enter` 保留整轮修改，`Cmd/Ctrl+Backspace` 撤回）；`Alt+D` 打开**交付中心**；`Shift+D` 切换**工程透视**；`Cmd/Ctrl+,` 打开**设置**（同步编辑 `.evidence/config.json` 与本机应用偏好）。
- **AI 与外部 MCP 协同**：内置 Pi（`--acp-builtin`）与外部 ACP CLI（`claude-agent-acp`/`codex-acp`/`opencode acp`）通过桌面本地 MCP 提交经受控算子校验的变更（通用 MCP 客户端也可连接 `--mcp-stdio` 代理）；变更仅通过主进程落盘，确认写盘后触发 `artifactPipeline` 自动更新交付产物与传感器报告，外部磁盘编辑则提示显式重载。

---

## 4. 先分清几个关键门槛

1. **静态一致性不等于 Scope 完备，更不等于 HTTP 验收或业务批准**：`check` 输出中的 `testExampleCount` 仅统计声明的故事步骤数，不执行后端代码。
2. **草稿同步不等于发布**：正式发布须解决 Scope 责任闭环、关键数据未决项与契约破坏性变更；`export --verify` 仅做只读字节对比。
3. **分层验收与双门禁**：`evidence test` 默认按 `smoke -> happy -> authored_negative -> derived_negative` 执行；`--gate regression | dod` 按基线筛选流程，`pending` 永不等同于执行成功。
4. **本地故事播放与 What-If 仅属推演**：只有 `evidence test` 与 `evidence fuzz` 才向真实 HTTP 服务发包校验响应码、超媒体链接与 Schema。

---

## 5. 按任务定位文档

| 任务 / 关注方向 | 对应 Wiki 页面 |
| --- | --- |
| 包边界、29 个 Nx 项目、Living C4 模型与 14 张双语图谱 | [系统架构与依赖边界](./architecture/overview.md) |
| FM v10 DSL 语法、Participant 归属、Role 能力边界、规则与故事 | [FM DSL（FM v10）与静态校验体系](./language/fm-dsl.md) |
| 十类关键数据来源（含 `capability-output`）、Native CEL 血缘与 `sourceSnippet` | [关键数据、派生与来源追溯](./language/key-data-and-provenance.md) |
| `.evidence/` 工作区结构、配置、`modelDigestOf` 与外部变更锁 | [模型工作区与源文件](./model/source-formats.md) |
| 受控算子注册表、Immer `ModelSession`、RFC 6902 安全补丁与撤销历史 | [受控模型变更、会话与历史](./model/commands-and-session.md) |
| `FM Check v6`、原生 CEL 64 位整数边界、What-If 与 Story Drift | [静态门禁、CEL 与样例求值](./model/checks-and-simulation.md) |
| CLI 导出、Acceptance v14 Tier 屏障、Schemathesis Fuzz 与生成式 CI | [统一 CLI 与分层验收工作流](./workflows/cli-governance.md) |
| OpenAPI 3.1、API Network、模型索引与超媒体编织 | [API 投影与 OpenAPI 契约](./contracts/api-projection.md) |
| 路由定址、`fieldFor`、Deployment Overlay 与 `oasdiff` | [交付路由、超媒体与契约差异](./contracts/delivery-routes-and-diff.md) |
| 原生传感器集合（含负向覆盖审计）与 `isStageGateReady` 门禁 | [原生传感器与阶段门禁](./agents/sensor-orchestration.md) |
| 内置 Pi / ACP 接入、`fork_story` 与提示词注入 | [Pi 运行时绑定、提示词与交互会话](./agents/pi-harness.md) |
| MCP Server 工具全集、`api_network` 查询与令牌路由 | [MCP 工具接口集成](./agents/mcp-integration.md) |
| 建模轮次、OpenTelemetry 指标与反馈信号归属 | [建模轮次与反馈归属](./agents/turn-observability.md) |
| Electron 主进程、`preload` 命名空间、设置与 `headless` 服务 | [桌面宿主与项目生命周期](./desktop/app-shell.md) |
| 渲染会话、`placeGraph` 泳道几何与实时双向桥接 | [渲染会话、布局与实时同步](./desktop/renderer-state.md) |
| 两页签导航栏、总台账、交付中心与设置弹窗 | [工作区界面与导航面板](./desktop/workspace-surfaces.md) |
| 泳道画布、API 网络视图与检查器联动 | [业务泳道画布与属性检查器](./desktop/canvas-and-inspector.md) |
| 蓝图/文档导入、条款审阅与差分审核 | [资料导入与 AI 补丁审阅](./desktop/ingestion-and-patch-review.md) |
| `evidence-evals` Promptfoo 评测套件与 Langfuse 轨迹回流 | [Promptfoo 评测与轨迹回流](./testing/agent-evaluations.md) |
| 按边界分层的测试地图、派生负向流、Fuzz 与 C4 漂移测试 | [测试边界与验证策略](./testing/verification-strategy.md) |
| 构建工具链、Forge 打包与跨平台发布 / 文档 CI | [构建、打包与维护](./operations/build-and-package.md) |
