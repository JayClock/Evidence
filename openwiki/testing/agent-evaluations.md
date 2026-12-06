---
type: guide
title: Promptfoo 评测与轨迹回流
description: 说明 libs/evidence-evals 基于 InMemory MCP 的内置 Pi 评测环境、四类评测套件（21+4+25+28）、pass@3/pass^3 指标汇总以及从 Langfuse 失败轨迹回流草稿的过程。
tags: [promptfoo, evaluation, regression, ablation, matrix, langfuse]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-06T09:02:30.306Z
sources:
  - id: openwiki-source-18fab4844d8695b257bd644b
    resource: repo://docs/workspace-layout.md
  - id: openwiki-source-b9a2c86ee4dff211e4e82aa1
    resource: repo://libs/evidence-evals/promptfoo/ablation.yaml
  - id: openwiki-source-c1694c348daa9121691ff217
    resource: repo://libs/evidence-evals/promptfoo/capability.yaml
  - id: openwiki-source-dc38755f6ab4dccb6ba6701c
    resource: repo://libs/evidence-evals/promptfoo/defaults.yaml
  - id: openwiki-source-f96768cfc22de0aed9c2d60e
    resource: repo://libs/evidence-evals/promptfoo/models.yaml
  - id: openwiki-source-d3f9d10cf1ab8d884cf84ad4
    resource: repo://libs/evidence-evals/promptfoo/regression.yaml
  - id: openwiki-source-2e7b52356935ce5513aea5ed
    resource: repo://libs/evidence-evals/README.md
  - id: openwiki-source-47715d761aac3b9db7fd48bf
    resource: repo://libs/evidence-evals/src/harness/inMemoryMcpClient.ts
  - id: openwiki-source-0a586e260354c3327ce2ffd4
    resource: repo://libs/evidence-evals/src/promptfoo/matrixReport.ts
  - id: openwiki-source-c835c1394c40ab91d982be4f
    resource: repo://libs/evidence-evals/src/sync/importFromLangfuse.ts
generated: { by: "pi", at: "2026-12-06T09:02:30.306Z" }
---

# Promptfoo 评测与轨迹回流

`libs/evidence-evals` 使用内置 Pi 会话与 `createInMemoryMcpClient`（内存 MCP 客户端，连接同源建模工具、`buildDelivery` 与原生传感器引擎）执行离线 Agent 评测。每轮运行同时检验确定性规则（`sensorAssert.js`：工具调用顺序/红线、身份与补丁安全、原生传感器与 token/调用预算）以及独立 `llm-rubric` 裁判对业务回答的打分，并在结束时经共享钩子 `matrixReport.js:afterAll` 汇总指标与 Top 10 失败原因。执行 `pnpm evals:view` 可逐轮回看原始 ACP `tool_call` 事件、轮次边界（`turnEnds`）、模型前后快照及传感器报告。

---

## 1. 四类评测套件与读数方式

| 命令 | 覆盖范围与配置文件 | 衡量目标与核心指标 |
| --- | --- | --- |
| `pnpm evals:regression` | `regression.yaml`：**21 个**案例（`routing`、`storming`、`clarification`）× **3 轮** | 衡量已确认建模能力的回归稳定性，逐轮通过确定性断言与业务裁判方计通过 |
| `pnpm evals:capability` | `capability.yaml`：**4 个**探索案例（`whatif.yaml`） | 衡量探索中能力（如 What-If 分支推演）失败在哪个具体步骤（信息性门禁） |
| `pnpm evals:ablation` | `ablation.yaml`：**25 个**案例（上述 4 组）× 6 变体（`baseline-full` 与 5 个 `omit-*`：`modeling`、`storming`、`clarification`、`whatIf`、`workflow`） | 对照删去指定提示段落后通过率、token 成本及未授权写入行为变化（辅助精简或重写提示） |
| `pnpm evals:matrix` | `models.yaml`：**25 个**建模案例 + **3 个**资料注入对照（`injection.yaml`）× **3 轮 / 模型** | 评估更换默认模型或升级 Pi 运行时风险：`pass@3` 统计至少通过一次比例，`pass^3` 统计三轮全过比例；执行异常（`errors`）与裁判异常（`graderErrors`）独立计数并拉低通过率 |

- **本地模型与 CI 对比**：通过 `EVIDENCE_PI_AGENT_DIR`、`EVIDENCE_EVAL_PROVIDER`/`MODEL`/`CANDIDATE_*` 可将基准列与候选列指向本地 OpenAI 兼容端点或新版本 Pi；PR 工作流同步运行基线与候选版本并归档 JSON/HTML/CSV 报告与 `*-models-summary.json`。

---

## 2. 从 Langfuse 失败轨迹回流新用例

`pnpm evals:import-traces --tag eval-candidate`（`libs/evidence-evals/src/sync/importFromLangfuse.ts`）从 Langfuse 拉取带指定标签的 `invoke_agent evidence-pi` 轨迹，经 `redactTraceText` 与模板语法脱敏后提取用户请求、调用过的已知 MCP 工具、`evidence.feedback` 信号（`undo_ai_write`、`reject_patch`、`retry_turn`、`overwrite_ai_write`）与 `sensor.block_codes`，并以硬链接防覆盖方式在 `promptfoo/cases/imported/<hash>.yaml` 创建草稿文件（保留已有同名文件，权限 `0o600`）。

维护者需人工补写脱敏业务请求、独立成功判据（`criterion`）、初始模型与 `checks` 断言后合入 `capability.yaml` 观测；经基准模型三轮验证稳定后，再晋升至 `regression.yaml` 防止误调用变成错误参考答案。

---

## 3. 相关页面

- [Pi 运行时绑定、提示词与交互会话](../agents/pi-harness.md)
- [建模轮次、OpenTelemetry 与反馈归属](../agents/turn-observability.md)
- [MCP 工具接口集成](../agents/mcp-integration.md)
- [测试边界与验证策略](./verification-strategy.md)
