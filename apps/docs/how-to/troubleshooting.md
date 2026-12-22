---
title: 常见问题与排错（FAQ）
description: 排查 Evidence CLI 构建、oasdiff 配置、export --verify 一致性、本地 Ollama/MCP 连接以及 HTTP 黑盒验收常见故障。
docType: how-to
nxProjects:
  - cli
nxTargets:
  - cli:build
covers:
  - apps/cli/src/router.ts
---

# 常见问题与排错（FAQ）

本页汇总使用 Evidence CLI、桌面工作台、AI/MCP 连接与黑盒 HTTP 验收时最常见的问题和排查方式。

## 安装与构建问题

### 1. 运行 `pnpm evidence ...` 报错找不到入口或提示不是最新代码

`pnpm evidence` 直接执行构建产物 `apps/cli/dist/cli.js`。初次克隆或拉取 CLI/库源码变更后，先重新构建一次：

```sh
pnpm nx build cli
```

### 2. 运行 `evidence diff` 或全量测试报错找不到 `oasdiff`

`oasdiff` 不会随 `pnpm install` 自动安装，删除 `node_modules` 也会一并清除 `node_modules/.cache` 中的二进制缓存。运行以下命令重新下载并校验：

```sh
pnpm api:setup
```

如果环境已自行安装兼容版本的 `oasdiff`，也可通过环境变量 `EVIDENCE_OASDIFF_BIN=/path/to/oasdiff` 显式指定。

### 3. 自定义测试或打包工具加载了旧的 `dist/` 而不是 `src/`

工作区库通过 `@evidence/source` 条件导出直接解析 TypeScript 源码。如果自定义 Vitest/Vite 配置遗漏了 `resolve.conditions` 中的 `@evidence/source`，会静默回退到 `dist/`。请确保保留该条件导出。

---

### 找不到示例工作区或版本不匹配

刚克隆的 Evidence 仓库用 `examples.lock.json` 记录示例版本。在根目录运行 `pnpm examples:fetch` 获取示例，再用 `pnpm examples:fetch --check` 检查本地改动和提交版本。只有工作区干净且 HEAD 处于分离状态的仓库才会切换提交。若已手动检出分支，先在示例仓库的分支上保存改动，再切换到分离 HEAD 状态并重新获取。

## 模型检查、导出与故事报告

### 4. `evidence export --verify` 返回产物不一致

常见原因有三种：

1. **修改了模型却未重新导出**：运行 `pnpm evidence export --workspace <dir>` 刷新 `.evidence/delivery/` 与 `.evidence/acceptance/` 并检查 Git 差异。
2. **超媒体契约不一致**：重新运行 `evidence export` 刷新交付与验收文件，确认后端成功响应使用 `application/hal+json`，动作由 `_links` 和 OpenAPI 操作描述。
3. **受管工作流未同步**。核对 `delivery.githubWorkflows` 并在校验时沿用导出范围。只有 YAML 过期时，运行 `evidence export --github-only`。遇到 `WORKFLOW_NOT_MANAGED` 时先备份并移开改动过的工作流，再重新生成。详见 [CI 工作流升级](./ci-gates)。

### 5. `pnpm examples:verify` 提示 `Stale story report`

模型或故事描述更新后，`.evidence/stories/story.md` 未同步刷新。执行：

```sh
pnpm evidence story --workspace examples/<案例目录> --export
```

### 6. 画布可以保存模型，但无法通过 API 阶段门禁

检查 **交付前检查（`Cmd/Ctrl+E`）** 与 **业务概念词典（`Cmd/Ctrl+1`）** 中是否存在 `decision owed`（来源尚未明确的关键字段），或是否存在未配对的 `fulfillment_request` / 缺失的 `responsibleRoleRef`。虽然工作区允许先保存不完整的模型草稿，但阶段门禁会保持关闭直到阻断项与字段来源补齐。

---

## AI 助手与 MCP 连接

### 7. 画布提示「请先保留或撤回当前修改」，无法编辑或打开概念词典

AI 正在写入时，模型编辑暂时锁定。轮次结束后即可继续编辑，或通过 Checkpoint 恢复之前的版本。

### 8. 配置本地 Ollama 后建模失败或工具未触发

- 确认拉取的模型支持 **Function Calling / Tool Calling**；
- 协议必须选择 `openai-completions`，地址一般为 `http://127.0.0.1:11434/v1`；
- 先在配置弹窗点击 **「测试连接」** 确认流式工具调用测试通过，再点击「保存并应用」。

### 9. Cursor 或 Claude Desktop 看不到 `evidence-desktop` 工具

1. 确保至少启动过一次目标客户端，使 `~/.cursor/` 或 Claude 配置目录已经存在；
2. 保持项目编辑窗口打开。
3. 重启后选择 **文件 → 注册或更新 MCP 客户端…**，确认更新地址和令牌。自定义启动脚本请按 [MCP 配置](./ai-and-mcp) 迁移。
4. 在客户端重载 MCP 后先调用 `get_app_state` 确认连通。

---

## HTTP 黑盒验收

### 10. 同一工作区连续跑两条故事时出现状态冲突或重复键错误

主流程与分支故事（例如 `on-time-settlement` 与 `late-settlement`）通常会共用前置单据编号（`id`）。使用 `--filter` 单独重放并对比分支结果时，**每次运行前请重置测试服务的数据账本**。

### 11. `evidence test` 在负向步骤失败（例如返回 200 而不是 422）

检查后端是否直接把整个 JSON 请求体透传写入数据库，从而允许调用方传入 `total_amount_minor` 等服务端派生字段。按照 [锁定 CEL 服务端派生值与能力输出](./cel-derivation)，服务端按契约拒绝客户端提交的派生字段，并在反例中返回预期状态码和问题类型。排查对应症状时查看 `.evidence/delivery/implementation/triage.json`。

### 12. `evidence test` 提示 `Missing primary/foreign auth profile for role ...`

当工作区启用了 Bearer/API Key 认证或严格归属权校验（`acceptance.ownership.mode: "strict"`）时，必须配置测试主体凭据。设置环境变量 `EVIDENCE_ACCEPTANCE_AUTH_PROFILES` 或传入 `--auth-profiles /path/to/local.json`；如果是运行 `examples/commodity-rfp`，可直接从 `reference-server/server.mjs` 导出本地测试主体 `fixtureProfiles()`。

### 13. `evidence export --watch` 或桌面自动同步提示外部修改保护

审阅冲突文件和重新发布的步骤见[工作区迁移](../reference/workspace-layout#迁移已有工作区)。HTTP 检查失败时，先按流程和调用实例定位卡片，再查 `.evidence/delivery/implementation/triage.json`。
