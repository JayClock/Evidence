---
title: 贡献者与扩展开发指南
description: 在 Monorepo 中新增 Nx 库、声明四维边界标签与 source 导出条件、通过架构/文档门禁，以及扩展 MCP 工具与 Promptfoo 评测用例。
docType: how-to
nxProjects:
  - evidence-schema
  - evidence-mcp
  - evidence-evals
nxTargets:
  - evidence-schema:lint
  - evidence-mcp:test
  - evidence-evals:test
covers:
  - libs/evidence-mcp/src/server/toolset.ts
  - libs/evidence-evals/promptfoo/regression.yaml
  - tools/workspace-rules/boundary-drill.mjs
---

# 贡献者与扩展开发指南

本指南面向希望向 Evidence 贡献新包、扩展 MCP 能力表面或补充 Agent 评测用例的开发者。日常环境搭建与常规 Git 规范请先配合阅读根目录 [`CONTRIBUTING.md`](https://github.com/evidence-modeling/Evidence/blob/main/CONTRIBUTING.md) 与 [`docs/workspace-layout.md`](https://github.com/evidence-modeling/Evidence/blob/main/docs/workspace-layout.md)。

## 1. 新增 Nx 库的标准步骤

所有共享库统一放在 `libs/`（桌面端专用包放在 `libs/desktop/`），`apps/` 仅保留可运行入口（`cli`、`desktop`、`docs`）。

### 1.1 生成库骨架并配置 `package.json`

使用 Nx 生成器创建 TypeScript 或 React 库骨架后，必须核对或补齐以下四项契约：

1. **四维边界标签（`nx.tags`）**：[`eslint.config.mjs`](https://github.com/evidence-modeling/Evidence/blob/main/eslint.config.mjs) 通过以下四个维度强制单向依赖：
   - `type:*`：`type:lib`（库不得反向导入 `type:app`）
   - `layer:*`：按内向外为 `schema` → `domain` → `io` → `projection` → `orchestration`（或桌面端 `contract` / `service` / `ui` / `feature`）
   - `platform:*`：`universal`（零 `node:*` 或 DOM 依赖）｜ `node` ｜ `browser`（禁止直接导入 `electron`、`@modelcontextprotocol/sdk` 与 Pi SDK）
   - `scope:*`：`shared` / `model` / `api` / `acceptance` / `agent` / `mcp` / `desktop` / `evals`（生产代码禁止依赖 `scope:evals`）
   - 如 Node 包需要向浏览器端暴露纯计算子路径（如 `/delivery`、`/projection`），额外声明 `surface:browser-safe`。
2. **`@evidence/source` 条件导出**：在 `package.json` 的 `exports["."]` 中保留 `"@evidence/source": "./src/index.ts"`，确保 Vitest、Vite 与本地开发直接解析 `src/` 而非陈旧的 `dist/`。
3. **依赖声明与 `workspace:*` 协议**：运行时依赖必须写在直接导入它的子包 `package.json` 中（根目录仅放开发工具链）；工作区内部包互相依赖统一写 `"workspace:*"`（`@nx/dependency-checks` 会双向检查漏写或冗余依赖）。
4. **同步 TypeScript 引用与 C4 架构图**：

```sh
pnpm install
pnpm exec nx sync:check
pnpm exec nx sync
```

> 新增或删除 Nx 包、或调整包间依赖后，先更新 `docs/architecture/*.c4` 与 `i18n.zh-CN.json`，再运行 `pnpm exec nx sync` 刷新双语架构图与 `c4-snapshot.json`。

## 2. 扩展 MCP 工具

所有模型写入算子与只读分析工具遵循单一注册通道，避免桌面端 UI、内置 Pi 与外部 ACP 客户端行为分叉：

1. **定义共享输入契约**：需要复用的 Zod 输入 Schema 放在 `libs/evidence-schema/src/contracts/` 并从根入口导出（由 `evidence-schema` 统一校验，确保零额外字段 `.strict()`）。
2. **注册工具实现**：
   - 领域写算子注册在 [`operators/registry.ts`](https://github.com/evidence-modeling/Evidence/blob/main/libs/evidence-model-session/src/operators/registry.ts)，MCP 自动发布工具、标注写入语义并通过 `commitOperator` 提交。通用领域只读工具定义在 [`server/modelTools.ts`](https://github.com/evidence-modeling/Evidence/blob/main/libs/evidence-mcp/src/server/modelTools.ts)。
   - 若为桌面宿主侧查询或投影预览工具，添加到 [`libs/evidence-mcp/src/server/toolset.ts`](https://github.com/evidence-modeling/Evidence/blob/main/libs/evidence-mcp/src/server/toolset.ts) 的 `TOOL_NAMES` 与 `createEvidenceTools`，只读工具使用 `READ_ONLY` 注解。
3. **补充契约与单测**：在 `libs/evidence-mcp/src/server/toolset.spec.ts` 与 `libs/evidence-mcp/src/server/operatorParity.spec.ts` 覆盖畸形入参拒绝与事务回滚行为，并在 `apps/docs/reference/mcp-tools.md`（及 `/en/` 镜像页）同步工具清单。

```sh
pnpm nx lint evidence-schema
pnpm nx test evidence-mcp
```

## 3. 在 `evidence-evals` 中补充 Promptfoo 评测用例

涉及建模提示词、工具描述或模型配置变更时，建议将典型问题或失败轨迹沉淀为确定性回归用例：

1. **编写用例**：在 `libs/evidence-evals/promptfoo/cases/`（由 `regression.yaml`、`capability.yaml` 或专题 YAML 引入）新增条目：
   - `vars.example`：指定基准示例目录（如 `commodity-rfp`、`freight-dispatch` 或 `video-vip-membership`）；
   - `vars.selection` & `vars.request`：描述画布选区上下文与用户自然语言请求；
   - `vars.criterion`：供裁判模型评判的业务正确性标准；
   - `vars.checks`：确定性传感器断言（如 `readBeforeWrite`、`requiredTools`、`noWriteToolsCalled`）。
2. **先跑离线单测，再按需执行 Promptfoo 评测**：

```sh
# 离线回环单测（无需 API Key）
pnpm nx test evidence-evals

# 如需运行真实模型回归 / 能力探索（需配置 OPENAI_API_KEY 或本地端点）
pnpm examples:fetch
pnpm evals:capability
pnpm evals:regression
```

> 若从桌面 Langfuse 轨迹回流案例，用 **Add to Dataset** 收集候选，人工脱敏并补写 `vars.criterion` 与 `vars.checks` 后再放入 `capability` 验证。

## 4. 提交前必过门禁清单

所有改动合并前须通过以下自动化防漂移与边界门禁：

```sh
pnpm examples:fetch
pnpm examples:fetch --check

# 1. 静态规范、类型检查与跨层边界负向演练
pnpm check
pnpm boundaries:drill

# 2. LikeC4 架构模型、官方双语交互站与 PNG 静态图
pnpm c4:check && pnpm c4:test

# 3. 校验全部教学示例的模型，逐字节核对导出契约
pnpm nx build cli
pnpm examples:verify

# 4. 文档 Frontmatter、Nx target 存活、双语对齐与 VitePress 死链门禁
pnpm docs:check && pnpm docs:test
pnpm docs:build
```

## 延伸阅读

- [活架构治理与防漂移机制（Living C4）](/architecture/living-docs) — 了解 `nx sync`、`c4:check` 与四层防漂移架构。
- [Agent 驾驭架构与自进化闭环（Agent Harness）](/architecture/agent-harness) — 了解建模 Agent 运行时约束、Promptfoo 回归/消融门禁与仓库级 `boundary-drill` 治理。
- [MCP 工具清单与写入边界](/reference/mcp-tools) — 查看现有全部 MCP 工具名称与只读/写入语义。
- [采集 OTLP / Langfuse 建模轨迹与评测回流](/how-to/observability) — 配置追踪采集并回流评测草稿。
