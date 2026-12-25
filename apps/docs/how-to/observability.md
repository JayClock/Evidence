---
title: 采集 OTLP / Langfuse 建模轨迹与评测回流
description: 按需开启 OTLP / Langfuse 轨迹采集，查看逐次模型生成与 MCP 工具调用，并将零分反馈轨迹回流至 Promptfoo 评测套件。
docType: how-to
nxProjects:
  - evidence-agent
  - evidence-evals
nxTargets:
  - evidence-agent:test
  - evidence-evals:test
covers:
  - libs/evidence-agent/src/telemetry/otlpTelemetry.ts
  - libs/evidence-evals/src/promptfoo/langfuseReporter.ts
---

# 采集 OTLP / Langfuse 建模轨迹与评测回流

桌面端内置 Pi 运行时的遥测默认**完全关闭**。当你需要排查提示词耗时、工具调用循环或把不满意的建模轮次沉淀为评测案例时，可以通过环境变量显式启用 OTLP/HTTP 链路追踪。外部 ACP CLI 助手使用其自身的观测配置。

## 第一步：选择上报目标并启动桌面端

在启动 Evidence 桌面端（或运行 `pnpm desktop`）的**同一个终端会话**中配置以下任意一种导出目标：

### 方案 A：本地 OTLP/HTTP Collector（推荐本地调试）

```sh
export EVIDENCE_OTEL_ENDPOINT=http://127.0.0.1:4318/v1/traces
pnpm desktop
```

（可选）如需附带自定义认证请求头，设置 `EVIDENCE_OTEL_HEADERS`（多个头以逗号分隔，值中的逗号或百分号需百分号编码）。

### 方案 B：Langfuse（云端或自托管）

```sh
export LANGFUSE_PUBLIC_KEY=pk-lf-...
export LANGFUSE_SECRET_KEY=sk-lf-...
export LANGFUSE_BASE_URL=https://cloud.langfuse.com   # 自托管实例替换为实际根地址
export LANGFUSE_TRACING_ENVIRONMENT=development
pnpm desktop
```

应用通过 Langfuse SDK 向 `${LANGFUSE_BASE_URL}/api/public/otel/v1/traces` 发送 OTLP/HTTP 数据。请使用对应区域的项目密钥和地址，自托管实例需支持 Langfuse v4 写入。`LANGFUSE_TRACING_ENVIRONMENT` 可用于区分开发与生产。显式配置 `EVIDENCE_OTEL_ENDPOINT` 时，应用选用该端点。

## 第二步：解读 Trace 层级与关键属性

在 Langfuse 的 Sessions 中可以查看整场建模访谈。OTLP collector 可按 `gen_ai.conversation.id` 聚合会话。按 `evidence.turn.id` 定位单轮对话。

- `invoke_agent evidence-pi` 是每轮的 agent 根节点，记录系统提示的 SHA-256 和轮次结束原因。
- `generate-model-response` 是每次模型请求的 generation 节点，记录模型、提供商、耗时、结束原因和 token 用量，按可用数据区分缓存和推理。
- `execute_tool <工具名>` 是与 generation 并列的工具节点，记录 MCP 调用 ID、耗时与错误状态。同一轮连续两次 `run_sensors` 返回相同的阻塞码时，根节点会标记 `evidence.sensor_loop=true`。

## 第三步：隐私与内容采集边界

::: warning 默认只发元数据
追踪默认只发送元数据。需要在观测平台查看业务文本时，显式启用内容采集。

```sh
export EVIDENCE_OTEL_CAPTURE_CONTENT=1
```

开启后会记录截断并脱敏的用户输入、助手回复、最近的模型上下文、可见推理和工具数据。每段原文最多 `2,048` 个字符，自动屏蔽常见密钥、邮箱与长数字串。合同正文仍可能保留业务术语、单据名称或人名。
:::

## 第四步：反馈归属与评测回流

桌面主进程为每个编辑器窗口缓存最近 **100 个已采集轮次** 的 W3C Trace Context。以下操作会在原轮次下记录 `evidence.feedback` 子节点。直连 Langfuse 时，还会按信号名写入数值 `0` 的 trace score。同轮每类仅记一次。

| 人类操作             | 信号名               | 触发窗口与条件                                                 |
| -------------------- | -------------------- | -------------------------------------------------------------- |
| 审阅条撤回待审补丁   | `reject_patch`       | 撤回当前尚未保留的模型修改。                                   |
| 撤销已保留的 AI 写入 | `undo_ai_write`      | 自该轮最后一次实际落盘起 **60 秒内** 在画布按下 `Cmd/Ctrl+Z`。 |
| 手动覆盖同一字段     | `overwrite_ai_write` | 保留修改后 **60 秒内** 手动改写了 AI 刚写入的同一个字段。      |
| 重试历史轮次         | `retry_turn`         | 重新提交某条历史提问时，反馈记在被重试的原轮次上。             |

### 在 Langfuse 收集并评审候选

在 Langfuse 按零分或 `eval-candidate` 筛选轨迹，打开相关 observation，选择 **Add to → Dataset**，例如加入 `eval-candidates`。复核并脱敏输入，独立编写预期结果；历史输出和工具顺序只是排查线索。要纳入仓库门禁，手写 Promptfoo 用例，写明 `vars.criterion` 与 `vars.checks`，先跑 `pnpm evals:capability`，稳定后再纳入 `regression`。

### 查看评测运行

在评测终端配置两项 Langfuse 密钥并使用 `--no-cache`。Promptfoo 会打印 Experiment 链接，展开单条 trial 可查看各轮、模型调用和工具节点。默认仅发送元数据和断言分数。设置 `EVIDENCE_OTEL_CAPTURE_CONTENT=1` 后才附带脱敏的输入、输出、工具内容和断言原因。没有密钥时，用 `pnpm evals:view` 在本地查看。

按 `evidence.task.id` 汇总同一任务的轮次，按 `evidence.operation.id` 关联写入和单笔查证。`evidence.tool.attempt` 是同轮同操作下该工具的尝试序号。工具执行成功仍需核对写入目标和业务结果。用 `pnpm nx run evidence-evals:eval-modeling-local` 可离线重放八组建模任务，详见[评测说明](https://github.com/evidence-modeling/Evidence/blob/main/libs/evidence-evals/README.md)。
