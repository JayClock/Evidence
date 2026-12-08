---
title: Agent 驾驭架构与自进化闭环（Agent Harness）
description: 解析 Evidence Framework 如何通过双层 Harness（运行时建模 Agent 约束与仓库级防漂移治理）实现确定性交付与持续回归。
docType: architecture
nxProjects:
  - evidence-agent
  - evidence-sensors
  - evidence-mcp
  - evidence-evals
  - evidence-model-core
  - evidence-model-session
nxTargets:
  - evidence-agent:test
  - evidence-sensors:test
  - evidence-mcp:test
  - evidence-evals:test
  - evidence-model-core:test
covers:
  - libs/evidence-agent/src/harness/piAcpHarnessAgent.ts
  - libs/evidence-sensors/src/sensorsEngine.ts
  - libs/evidence-sensors/src/native/nativeSensors.ts
  - libs/evidence-model-core/src/diagnostics/*.ts
  - libs/evidence-evals/promptfoo/regression.yaml
  - tools/workspace-rules/boundary-drill.mjs
---

# Agent 驾驭架构与自进化闭环（Agent Harness）

<script setup>
import { withBase } from 'vitepress'
</script>

大模型生成具有概率波动性，单纯堆砌自然语言提示词无法保证模型产物一致、接口兼容或代码边界不腐化。Evidence Framework 在两个层面构建了确定性的 **Agent 驾驭架构（Agent Harness）**，将“概率推断”包裹在“确定性工程约束”之中：

1. **产品内置的建模 Agent Harness（运行时内环）**：约束桌面端内置 Pi 与外部 ACP/MCP 助手对 `.evidence/model/` 的分析与写入，确保每轮变更可控、可校验、可撤回，并通过遥测与 Promptfoo 持续回归。
2. **仓库级 Agent-First Workspace（开发期外环）**：约束贡献者与 AI 编码助手对 Monorepo 源码与文档的改动，依靠静态边界、负向演练与活架构门禁防止代码库随迭代漂移。

| 维度           | 运行时内环（建模 Agent Harness）                                                             | 开发期外环（Agent-First Workspace）                                               |
| :------------- | :------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------- |
| **作用对象**   | 建模对话中的内置 Pi、本地 ACP CLI 与 `--mcp-stdio` 客户端                                    | 修改框架源码、架构模型与文档的研发者及编码 Agent                                  |
| **前馈约束**   | 代码化提示词、禁用工作区外部技能/上下文发现、禁用内置文件工具，仅开放 `.strict()` MCP 工具集 | 精简 `AGENTS.md`、按需检索 `openwiki/`、四维 Nx 标签与受限导入规则                |
| **确定性校验** | 进程内传感器 `createSensorsEngine`、`checkStageGate` 与三道交付关卡                          | `pnpm boundaries:drill` 负向演练、`pnpm c4:check`、`pnpm docs:check`、`pnpm knip` |
| **状态与审阅** | `SessionManager` 会话回放 + 主进程 `PatchTransaction` 逐轮保留/撤回                          | Git 提交契约、`husky` 本地门禁与 GitHub Actions CI 流水线                         |
| **演化闭环**   | OTLP / Langfuse 隐式负反馈归因 → 轨迹回流 → `regression` / `ablation` / `matrix`             | PR 门禁阻断回归，代码重构与 C4 / 文档同步收口                                     |

核心原则只有一条：**确定性归代码与传感器，语义推断归模型，关键裁决归人类（Human-in-the-Loop）。**

<div class="ev-diagram-card">
  <img :src="withBase('/diagrams/c4/agent-mcp-zh.svg')" alt="L3 Agent、MCP、传感器与离线评测组件架构" />
  <div class="ev-diagram-caption">L3B · 内置 Pi 与外部 ACP/MCP 客户端经 evidence-mcp 内部工具注册表与主进程桥接读写模型，并由原生传感器与离线评测闭环守护</div>
</div>

---

## 1. 运行时内环：前馈约束、受控算子与确定性传感器

### 1.1 克制的运行时封装与上下文隔离

Evidence 不从零重写推理循环，而是通过 [`createPiAcpHarnessAgent`](https://github.com/JayClock/Evidence/blob/main/libs/evidence-agent/src/harness/piAcpHarnessAgent.ts) 基于 `@earendil-works/pi-coding-agent` 与 `@agentclientprotocol/sdk`（ACP v1）做最小边界封装，仅在以下四个子系统收口：

- **指令即代码**：建模系统提示词作为版本化 TypeScript 模块存放在 [`libs/evidence-agent/src/prompts/`](https://github.com/JayClock/Evidence/tree/main/libs/evidence-agent/src/prompts)（`role.ts`、`modeling.ts`、`workflow.ts`），经 `index.ts` 中的 `composeEvidenceSystemPrompt` 按固定顺序拼装为 `EVIDENCE_SYSTEM_PROMPT`，并支持通过 `omit` 参数做指令消融实验。
- **隔离工作区外部发现**：创建 Pi 会话时使用 `SettingsManager.inMemory()`，并在 `resourceLoaderOptions` 中显式开启 `noSkills: true`、`noExtensions: true`、`noPromptTemplates: true`、`noThemes: true`、`noContextFiles: true`，同时在 `session.prompt` 传入 `expandPromptTemplates: false`。因此业务建模项目只需存放 `.evidence/` 模型文件，桌面端不会从当前工作区意外加载外部技能或零散上下文，消除提示词漂移。
- **状态与真相源分离**：对话历史由 Pi `SessionManager` 按工作区持久化并支持 `session/load` 重放（`replay`），而模型事实的唯一真相源始终是 `.evidence/model/` 下的结构化资产。
- **同一套协议适配外部引擎**：本地 ACP CLI（`claude-agent-acp`、`codex-acp`、`opencode acp`）与外部 `--mcp-stdio` 客户端接入同一套宿主校验与工具契约（见 [配置 AI 建模助手与外部 MCP 客户端](/how-to/ai-and-mcp)）。

### 1.2 计算与推断分离：禁用内置文件工具，收口单一写通道

如果允许建模 Agent 直接用通用文件读写工具编辑 `.evidence/model/*.json`，模型很容易破坏 UUID 引用、写出非法 JSON 或绕过修订号与撤销栈。为此，运行时做了两层硬隔离：

1. **禁用通用工具，仅白名单暴露 MCP 工具**：Pi 会话配置 `noTools: 'builtin'`，仅注入经 ACP 连接的 `mcp.tools`（`tools: mcp.tools.map(({ name }) => name)`），在新建和恢复会话时均不回退到内置文件/Shell 工具。
2. **单一注册通道与 `.strict()` 契约**：所有领域写算子与通用分析工具集中在 [`libs/evidence-mcp/src/server/modelTools.ts`](https://github.com/JayClock/Evidence/blob/main/libs/evidence-mcp/src/server/modelTools.ts)（`MODEL_TOOL_NAMES`），桌面宿主查询与投影预览由 [`libs/evidence-mcp/src/server/toolset.ts`](https://github.com/JayClock/Evidence/blob/main/libs/evidence-mcp/src/server/toolset.ts)（`createEvidenceTools`）补充。所有入参在触及宿主端口前均经过 Zod `.strict()` 校验；写算子统一标注 `MODEL_WRITE_ANNOTATIONS`（`destructiveHint: true`、`idempotentHint: false`）。
3. **类型化写入与整轮原子审阅**：外部模型变更只通过类型化算子提交。桌面主进程调用 [`prepareCommittedTransaction`](https://github.com/JayClock/Evidence/blob/main/libs/evidence-model-session/src/session/transactions.ts)，核对模型基线后执行命令并生成正反补丁。渲染端按 revision 将 `PatchTransaction` 重放到 `ModelSession`，由人类按轮 **保留（`Cmd/Ctrl+Enter`）** 或 **撤回（`Cmd/Ctrl+Backspace`）**（详见 [MCP 工具清单与写入边界](/reference/mcp-tools) 与 [模块二：模型构建、CEL 与静态门禁](/architecture/model-and-derivation)）。

### 1.3 内建确定性传感器与三道独立关卡

为了避免 Agent 在出现缺口时凭主观印象“自判完成”，质量判断全部下沉到确定性代码：

- **进程内单一模型读取传感器**：独立的 Node 库 `evidence-sensors` 中，[`createSensorsEngine`](https://github.com/JayClock/Evidence/blob/main/libs/evidence-sensors/src/sensorsEngine.ts) 调用 [`runNativeSensors`](https://github.com/JayClock/Evidence/blob/main/libs/evidence-sensors/src/native/nativeSensors.ts)，在单次模型读取快照上汇总 `runNativeFmCheck`（FM 静态一致性与作用域完整性）、`runNativeKeyDataAudit`（关键字段来源与派生审计）、`runNativeNegativeCoverage`（负向用例覆盖）、`runNativeStoryComplexity`（故事复杂度）以及 `checkNativeApiSensor`（API 投影告警）。诊断报告与纯内存索引归属 `evidence-model-core`；Agent 不直接依赖传感器引擎。
- **摘要一致的阶段门禁**：`checkStageGate` 以 `release` 模式重算传感器与 `checkNativeStageGate`，若传入的 `fmCheck.modelDigest` 与当前模型摘要不一致则直接拦截，防止拿过期体检结果放行交付。
- **循环阻断识别**：当同一轮对话中连续两次调用 `run_sensors` 返回相同的阻塞错误码时，遥测会在根 Span 上标记 `evidence.sensor_loop=true`，帮助维护者及时发现指令或工具死循环。
- **下游三道独立关卡防止“虚假胜利”**：建模保存不等于交付完成，下游依次经过 `evidence check`（静态校验）→ `evidence export` / `evidence diff`（OpenAPI 3.1 投影与固定版本原生 `oasdiff` 比对）→ `evidence test`（Playwright 黑盒 HTTP 验收，含 `422`/`409` 负向考题）。详情见 [三道独立关卡](/concepts/three-gates) 与 [模块四：用例编译与黑盒验收](/architecture/acceptance-and-gates)。

---

## 2. 离线进化环：从真实轨迹到回归、消融与升级门禁

### 2.1 OTLP / Langfuse 采集与隐式负反馈归因

桌面端遥测默认关闭；开启后（设置 `EVIDENCE_OTEL_ENDPOINT` 或 Langfuse 密钥），[`otlpTelemetry.ts`](https://github.com/JayClock/Evidence/blob/main/libs/evidence-agent/src/telemetry/otlpTelemetry.ts) 为每轮 `session/prompt` 生成根 Span `invoke_agent evidence-pi`（附带系统提示词 SHA-256 摘要、模型 ID、停止原因与含缓存读写的 Token 计数）及子 Span `execute_tool <工具名>`，默认仅发送元数据（开启 `EVIDENCE_OTEL_CAPTURE_CONTENT=1` 后才做脱敏文本采样）。

更重要的是，桌面主进程为每个编辑器窗口维护最近 **100 个已采集轮次** 的 W3C Trace Context，将四类无需额外弹窗打分的人类纠偏动作自动归因回产生修改的原始轮次（写入 `evidence.feedback` 子 Span，`score=0`，标签 `eval-candidate`）：

- `reject_patch`：在审阅条中撤回当轮待保留的模型补丁；
- `undo_ai_write`：保留 AI 修改后 **60 秒内** 在画布按下 `Cmd/Ctrl+Z` 撤销；
- `overwrite_ai_write`：保留后 **60 秒内** 手动改写 AI 刚写入的同一字段；
- `retry_turn`：重新提交某条历史提问。

完整配置与隐私边界参见 [采集 OTLP / Langfuse 建模轨迹与评测回流](/how-to/observability)。

### 2.2 轨迹回流与四套 Promptfoo 评测流水线

维护者通过 `pnpm evals:import-traces --tag eval-candidate`（[`importFromLangfuse.ts`](https://github.com/JayClock/Evidence/blob/main/libs/evidence-evals/src/sync/importFromLangfuse.ts)）将零分或候选轨迹拉取到 `libs/evidence-evals/promptfoo/cases/imported/` 作为待审草稿。导入器仅保留 `metadata.observed` 中的历史工具序列作为排查线索，**绝不自动将其当作标准答案**。

[`libs/evidence-evals/`](https://github.com/JayClock/Evidence/tree/main/libs/evidence-evals) 通过两级断言（确定性传感器断言 `sensorAssert.ts` + 二元业务裁判 `llm-rubric`）支撑四套分工明确的评测流水线，配合离线回环单测（`pnpm nx test evidence-evals`）运行：

| 流水线 / 命令                  | 配置文件          | 核心目标与门禁机制                                                                                                                                                                                                                                                                                                        |
| :----------------------------- | :---------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **回归门禁（`regression`）**   | `regression.yaml` | 覆盖 `routing`、`storming`、`clarification` 三类核心场景；PR 工作流 [`.github/workflows/agent-evals.yml`](https://github.com/JayClock/Evidence/blob/main/.github/workflows/agent-evals.yml) 同时运行 Base 与 Head，强制 **`pass^3`**（`repeat: 3`、`repeat-min-pass: 3`、`fail-on-threshold: 100`）防止偶发通过掩盖退化。 |
| **能力探索（`capability`）**   | `capability.yaml` | 覆盖 `whatif` 与新回流的待审病例，用于人工审阅工具轨迹与断言稳定性，达标后再晋升至回归集。                                                                                                                                                                                                                                |
| **指令消融（`ablation`）**     | `ablation.yaml`   | 关闭 Promptfoo 缓存（`--no-cache`），对比 `baseline-full` 与逐段剔除（`omit-modeling`、`omit-storming`、`omit-clarification`、`omit-whatIf`、`omit-workflow`）的 6 组表现，量化提示词 ROI，淘汰“涨 Token 却不提效”的腐化段落。                                                                                            |
| **升级与红线矩阵（`matrix`）** | `models.yaml`     | 全量用例叠加 `cases/injection.yaml`（资料注入红线：文档片段内嵌伪造删改指令，即使被工具拒绝的写入尝试也判定失败），3 次重复测试守门模型切换与 `@earendil-works/pi-coding-agent` 升级。                                                                                                                                    |

---

## 3. 仓库级外环：让代码库本身对 Agent 友好

产品运行时的约束之外，Evidence 仓库本身也按同样原则建设，防止人类与编码助手在日常开发中把架构改乱：

### 3.1 渐进式信息披露，避免启动期上下文倾倒

- **极简根目录入口**：[`AGENTS.md`](https://github.com/JayClock/Evidence/blob/main/AGENTS.md) 仅保留硬约束与导航指针（指向 [`ENVIRONMENT.md`](https://github.com/JayClock/Evidence/blob/main/ENVIRONMENT.md) 与 [`docs/workspace-layout.md`](https://github.com/JayClock/Evidence/blob/main/docs/workspace-layout.md)），不在根说明中复述代码细节，并明确声明建模运行时无外部技能树（_There is no skill tree_），所有指令与 Schema 随消费库内聚存放。
- **按需检索源码索引**：[`openwiki/`](https://github.com/JayClock/Evidence/blob/main/openwiki/quickstart.md) 作为 L4 源码级派生索引仅在需要厘清跨模块实现时按需检索，禁止在任务启动时全量预加载。
- **封装开发期技能**：高频且易遗漏细节的工程流程（如桌面发版预检、LikeC4 同步与 DSL 校验、Electron 与 Playwright 规范）沉淀在 `.agents/skills/` 下的 10 个技能包中。

### 3.2 四维包边界与负向演练（`boundary-drill`）

仅靠口头约定或“能通过的 lint 规则”并不可靠——一旦 Nx 标签被重命名、规则路径匹配失效，静态检查会安静地绿灯放行越界代码。仓库在两层做硬防线：

1. **四维 Nx 标签与受限语法**：[`eslint.config.mjs`](https://github.com/JayClock/Evidence/blob/main/eslint.config.mjs) 按 `type:*`、`layer:*`、`platform:*`（含 `surface:browser-safe` 与禁止 `platform:browser` 导入 `electron`/`@modelcontextprotocol/sdk`/`@earendil-works/pi-coding-agent`）和 `scope:*`（禁止生产代码依赖 `scope:evals`）强制单向依赖；同时通过 `no-restricted-imports` / `no-restricted-syntax` 拦截历史遗留写法（如渲染层直调 `executeOperator`、已退役的 `applyPatchBatch` / `mutate`、绕过 `session.dispatch` 的 `reloadDocument`、原生 `<select>` 与硬编码 Tailwind 十六进制色值）。
2. **17 个负向边界演练用例**：[`tools/workspace-rules/boundary-drill.mjs`](https://github.com/JayClock/Evidence/blob/main/tools/workspace-rules/boundary-drill.mjs)（`pnpm boundaries:drill`）会向真实项目临时注入 17 类违规代码并执行无缓存 `nx lint <project> --skip-nx-cache`——**只有全部被规则按预期错误拒绝才算通过**，从而反向证明防线本身没有失效。同时辅以 [`knip.json`](https://github.com/JayClock/Evidence/blob/main/knip.json)（`pnpm knip`）清理死代码与未使用依赖。

### 3.3 活架构、文档防漂移与可复现环境

- **架构与文档防漂移**：`docs/architecture/*.c4` 与实时 `nx graph` 双向校验（`pnpm c4:check`），`tools/docs/check-docs-drift.mjs`（`pnpm docs:check`）离线核对目录白名单、Frontmatter、`nxProjects`/`nxTargets`/`covers` 存活与中英双语对齐，详见 [活架构治理与防漂移机制（Living C4）](/architecture/living-docs)。
- **可复现环境与分层 Git 门禁**：固定 Node 22、`pnpm@12.16.1`、`--frozen-lockfile` 与校验和固定的原生 `oasdiff`（`pnpm api:setup`）；本地由 `.husky/pre-commit`（格式化 + 未提交 lint）和 `.husky/pre-push`（受影响项目 lint/typecheck + `boundaries:drill` + `c4:check`）快速把关，CI 由 [`.github/workflows/ci.yml`](https://github.com/JayClock/Evidence/blob/main/.github/workflows/ci.yml) 全量兜底。

---

## 4. 设计边界与刻意不做（Non-Goals）

在开源架构设计中，明确“不做什么”与“做什么”同样重要：

1. **当前不引入复杂多 Agent 编排**：业务建模交互采用**单建模 Agent + 类型化 MCP 工具 + 进程内确定性传感器**闭环，而不是把需求分析拆成多个自治对话角色互相传递上下文。这样对话轨迹保持线性、模型修订号严格递增，也避免了多 Agent 间隐式状态分叉。
2. **不做全自动无人值守的规则自修改**：无论是画布上的单轮修改，还是离线轨迹回流与提示词瘦身，系统都保留 **Human-in-the-Loop** 裁决节点——待审补丁须人类 `Keep`/`Revert`，`evals:import-traces` 生成的草稿须人工脱敏与补写断言后方能进入能力集与回归集，消融裁撤或模型升级须维护者复核后合入。

---

## 5. 最小验证命令

```sh
# 1. 运行 Agent Harness、原生传感器、MCP 工具与离线评测回环单测
pnpm nx test evidence-agent
pnpm nx test evidence-sensors
pnpm nx test evidence-mcp
pnpm nx test evidence-evals

# 2. 运行 17 个边界负向演练、C4 架构校验与文档防漂移检查
pnpm boundaries:drill
pnpm c4:check && pnpm c4:test
pnpm docs:check && pnpm docs:test
```

::: info 方法论说明
本文所述的“前馈约束 + 确定性传感器 + 离线回归与消融”设计，吸收并实践了业界 **Harness Engineering** 的通用工程方法论，并将其结合履约建模法与 Monorepo 边界治理落地于 Evidence Framework。相关操作步骤参见 [贡献者与扩展开发指南](/how-to/contributing-and-extending) 与 [采集 OTLP / Langfuse 建模轨迹与评测回流](/how-to/observability)。
:::
