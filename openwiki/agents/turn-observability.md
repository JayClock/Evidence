---
type: architecture
title: 建模轮次、工具分组与反馈归属
description: 从画布会话的一轮建模跟踪内置 Pi 的 MCP 调用、token 用量、内容采集边界和审阅后的反馈。
tags: [agent, telemetry, otlp, langfuse, chat]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-04T09:55:34.768Z
sources:
  - id: openwiki-source-55138c775f581f8c989ca7dc
    resource: repo://apps/desktop/src/main/agentRuntime.ts
  - id: openwiki-source-868f3a421e979f40ec307d55
    resource: repo://docs/observability-langfuse.md
  - id: openwiki-source-3772d0f2c2c465ad02fb6758
    resource: repo://libs/desktop/ui-chat/src/assistant-ui/README.md
  - id: openwiki-source-5ce264a3905b459e8a569db1
    resource: repo://libs/evidence-agent/src/telemetry/otlpTelemetry.ts
  - id: openwiki-source-3bb9b1c891930b5707f802f3
    resource: repo://libs/evidence-agent/src/telemetry/redactTraceText.ts
generated: { by: "codex", at: "2026-12-04T09:55:34.768Z" }
---

# 建模轮次、工具分组与反馈归属

在画布旁展开一组工具可以看见本轮怎样读模型、写补丁、再做体检。UI 将命名工具卡纳入同一组，运行中自动展开，结束后可以折叠；需要人处理的结果由 `toolResultNeedsAttention` 提示。工具卡和轮末的补丁审阅承担不同职责，后者决定是否保留模型变更。

内置 Pi 的 `session/prompt` 是一次 `invoke_agent evidence-pi`，每次 MCP 调用在其下面产生一个 `execute_tool` span。根 span 记录会话、轮次、模型、系统提示散列、结束原因和累计 token，输入用量含缓存读写。工具 span 记录调用 ID、耗时和错误。相邻体检重复出现相同阻塞码时，可以沿 `evidence.sensor_loop` 检查本轮是否一直尝试同一种修复。

追踪默认关闭。配置 OTLP traces 端点或 Langfuse 项目密钥后，默认只发元数据；显式开启内容采集后，每段输入、回复或工具内容会遮盖常见凭据并截断至 2,048 字符。自由文本仍可能含有业务信息。外部 ACP CLI 使用自己的观测配置。

桌面主进程为每个编辑器保留最近 100 个被追踪轮次的上下文。审阅撤回、撤销已保留写入、手动覆盖同字段或重新提交历史轮次时，用原 trace context 写 `evidence.feedback`。撤销和覆盖有 60 秒窗口，每轮每类去重。分数为零并加 `eval-candidate` 标签，供评测导入时筛选。一条反馈可能源于业务人员改变主意，转成用例前仍须重建期望结果。

[进入 Promptfoo 评测与轨迹回流](../testing/agent-evaluations.md) · [内置 Pi 会话](pi-harness.md)
