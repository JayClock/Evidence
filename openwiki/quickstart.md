---
type: guide
title: 快速开始与任务导航
description: 安装 Evidence 桌面与 CLI，用商品询价示例检查履约模型、查看 Story、验证 OpenAPI 和 HTTP 产物，并按任务定位文档。
tags: [quickstart, onboarding, navigation, commands]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-04T10:30:36.189Z
sources:
  - id: openwiki-source-5466111549d3bdae4dce66a7
    resource: repo://apps/cli/package.json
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
  - id: openwiki-source-cfb863e81258afec257b30c8
    resource: repo://libs/evidence-acceptance/src/runner/acceptanceRunner.ts
  - id: openwiki-source-be4ecf29feda5ec973d60afb
    resource: repo://libs/evidence-agent/src/prompts/index.ts
  - id: openwiki-source-ece7f3389ee03e6d65881863
    resource: repo://libs/evidence-agent/src/story/flowStoryProjector.ts
  - id: openwiki-source-cd086b179a9af7a48561ba25
    resource: repo://libs/evidence-api/src/delivery/routes.ts
  - id: openwiki-source-db628d3d14b8f1801370c287
    resource: repo://libs/evidence-api/src/delivery/topology.ts
  - id: openwiki-source-38e18c58a2be3089edddbc1a
    resource: repo://libs/evidence-model-core/src/adapters/modelSourceFiles.ts
  - id: openwiki-source-b4abb2821db0f045818014a1
    resource: repo://libs/evidence-model-core/src/session/createModelSession.ts
  - id: openwiki-source-9008514a60858ff717f539ab
    resource: repo://libs/evidence-model-core/src/validation/fmCheck.ts
  - id: openwiki-source-52858d6130375e8776a048e7
    resource: repo://libs/evidence-schema/src/ast/document.ts
  - id: openwiki-source-c265f00105116b029505cbda
    resource: repo://libs/evidence-schema/src/ast/entity.ts
  - id: openwiki-source-e32f800f7852b379dbe14855
    resource: repo://libs/evidence-schema/src/ast/rule.ts
  - id: openwiki-source-5b54a58d1b51cd490b0e7162
    resource: repo://package.json
  - id: openwiki-source-98d5ddb014a0fd4d678f6f2a
    resource: repo://tsconfig.json
generated: { by: "codex", at: "2026-12-04T10:30:36.189Z" }
---

# 快速开始与任务导航

Evidence 工作台采用履约建模法。先描述权责、请求时段、确认时刻和派生规则，再投影接口与验收。画布、CLI、传感器和生成器共享一个领域模型，生成契约不是实现后端。

## 从干净环境启动

桌面与 CLI 共用建模和投影库，使用 Node.js 22、pnpm 12.16.1 与 Nx。验收使用 Node HTTP；API 比较另外准备固定原生 oasdiff，不需要 Go 或 Docker。

```bash
pnpm install
pnpm api:setup                 # API 比较及相应测试需要
pnpm exec nx build cli
pnpm evidence --help
pnpm desktop                   # 启动 Electron 工作台
```

工作区包通过 @evidence-poc/source 读取源文件；遗漏该解析条件可能回退到 dist。删除 node_modules 后需要重装依赖与 oasdiff。根目录的 build/test/lint 交由 Nx 分发，evidence 调用 apps/cli/dist 的入口，也有 inspect/export/diff 的根脚本。

## 用商品询价案例走通 CLI

在已有目录可运行 `pnpm evidence init --workspace /path/to/project --name '履约模型'`，不会覆盖既有 .evidence。履约模型保存在 `.evidence/model/` 下的 model.json、entities、relationships、rules、stories。没有额外的项目指令树；桌面使用随包 schema 和提示。

```bash
pnpm evidence inspect --workspace examples/commodity-rfp --json
pnpm evidence check --workspace examples/commodity-rfp --scope c4ba2d7b-cf05-58b9-95e4-d24365c36c34 --json
pnpm evidence story --workspace examples/commodity-rfp --flow order-from-quotation
pnpm evidence export --workspace examples/commodity-rfp --verify
```

`evidence story` 离线读取故事步骤中保存的 `narration`，缺省时使用模型事实生成的文案。

实际导出写聚合和分服务 OpenAPI 到 `.evidence/delivery/release`，将 Story 流程编译为 `.evidence/acceptance` 的 HTTP manifest，可附 Bruno 调试集合。默认 HAL，选择 HAL-FORMS 时验证须用同一格式。客户端跟随 Location 或 HAL self 到主 GET；Context 和精确 routes 指明逻辑服务归属。要验收后端，先启动实现契约的测试服务，再对它运行：

```bash
pnpm evidence test --workspace examples/commodity-rfp --target "$TEST_URL" --json
```

## 开始桌面工作

打开已有工作区或选模板；从资料导入会建立空白工作区，再把原文交给画布 AI 起草。AI 设置可选内置 Pi 或外部 ACP CLI。画布确定性布局。Cmd/Ctrl+1 打开总台账，Cmd/Ctrl+2 打开体检，Cmd/Ctrl+3 播放业务流。Alt+D 打开交付中心，Shift+D 切换工程透视，Cmd/Ctrl+, 配置模型。Cmd/Ctrl+Enter 保留 AI 修改，Cmd/Ctrl+Backspace 撤回。

内置与外部 ACP 使用本地 MCP 工具；外部通用 MCP 客户端也可启动 --mcp-stdio 代理。写入在主进程按 revision 提交，并在画布对话内保留或撤回；待审事务不会当成已保存修订。已保留或直接修改的模型自动保存，产物基于确认的磁盘版本更新；外部改写冲突需要显式重载。

## 先分清几个门槛

- **静态一致性不等于 scope 完整，不等于 HTTP 验收，更不等于业务批准。** 静态报告的 testExampleCount 计声明的故事步骤；不会执行后端。
- **草稿不是发布。** 交付要处理范围完整性、API 覆盖和破坏性变化。CI 的 export --verify 只比字节，不改输出。
- **双验收 gate 按基线选场景。** Regression 跑基线流程；DoD 跑新增或变化的流程。Pending 表示未通过，不当成执行成功。
- **故事与推演不是 HTTP 验收。** 前者可离线呈现或求值，只有 evidence test 对实际测试后端执行请求。

## 按任务找文档

| 任务/问题 | 页面 |
| --- | --- |
| CLI导出、真实验收、regression/DoD、pending、CI baseline | [统一CLI与双门禁](./workflows/cli-governance.md) |
| 包依赖、应用、universal/Node/browser边界 | [系统架构](./architecture/overview.md) |
| 履约建模法的 DSL 能表达什么，Zod 如何校验责任与引用 | [模型语言](./language/fm-dsl.md) |
| 金额/截止时间谁提供、native CEL属性lineage、文本来源 | [关键数据与来源](./language/key-data-and-provenance.md) |
| 工作区、源文件、摘要与写入冲突 | [源格式](./model/source-formats.md) |
| Immer recipes、RFC6902安全、原子历史和选择 | [模型变更与会话](./model/commands-and-session.md) |
| 静态检查证明什么、scope、CEL精确整数/样例oracle | [检查与样例求值](./model/checks-and-simulation.md) |
| sensor severity、版本化stage gate、治理策略 | [传感器](./agents/sensor-orchestration.md) |
| ACP/Pi 会话、随包指令、镜像与补丁 | [内置Agent](./agents/pi-harness.md) |
| 外部 Cursor/Claude、socket、超时和工具 | [MCP](./agents/mcp-integration.md) |
| 模型→OpenAPI、overlay、Story 与超媒体投影 | [API契约](./contracts/api-projection.md) |
| 服务/路由、字段来源、oasdiff、草稿与验收 | [交付差异](./contracts/delivery-routes-and-diff.md) |
| Electron/main/preload、项目存储、Chokidar监控 | [桌面宿主](./desktop/app-shell.md) |
| 编辑会话、修订与界面定位 | [renderer状态](./desktop/renderer-state.md) |
| 对象目录、实体表、画布 AI、交付 Hub 与快捷键 | [工作区界面](./desktop/workspace-surfaces.md) |
| 业务泳道、React Flow 和检查器 | [画布与检查器](./desktop/canvas-and-inspector.md) |
| 文本导入、对话内复核、Agent补丁审查 | [摄取与审查](./desktop/ingestion-and-patch-review.md) |
| setup、Nx/Forge、边界lint、CI/OpenWiki维护 | [构建与维护](./operations/build-and-package.md) |
| 选最窄测试、fixtures、注入/真实socket/SUT/browser验证 | [验证策略](./testing/verification-strategy.md) |
| 聊天工具分组、OTLP 用量、操作反馈归属 | [建模轮次与反馈](./agents/turn-observability.md) |
| Promptfoo 回归、能力、指令消融与模型矩阵 | [Agent 评测](./testing/agent-evaluations.md) |
