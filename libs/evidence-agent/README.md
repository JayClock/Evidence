# evidence-agent

- `client/` 通过官方 ACP v1 SDK 管理 stdio Agent，协商会话创建或恢复、传输取消，并把 `session/update` 聚合为渲染器的 `AgentStreamEvent`。
- `harness/` 把 Pi 的 `AgentSessionRuntime` 和 `SessionManager` 暴露为 ACP v1 Agent。Pi 继续管理上下文压缩、重试和历史，领域工具由宿主注入的 MCP 服务提供。
- `completion/` 为叙事和文档摄入提供单次补全。桌面端注入其隔离模型配置，独立调用使用提供商环境变量，也可用 `EVIDENCE_PI_AGENT_DIR` 指定模型配置目录。

`./browser` 只提供安全的渲染器数据类型 `AgentStreamEvent`。MCP 工具定义位于 `evidence-mcp`；独立的 Node 传感器与阶段门禁引擎位于 `evidence-sensors`，诊断契约与索引位于 `evidence-model-core`。

```bash
pnpm exec nx test evidence-agent
```

测试使用本地模型和 MCP 服务验证 MCP 工具调用、取消和历史重放。
