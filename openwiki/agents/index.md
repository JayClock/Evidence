# 文件

- [MCP 工具与桌面桥](mcp-integration.md) - 外部 IDE 和 CLI Agent 如何通过无头 stdio 入口与本地 socket 访问桌面实时模型、查询上下文焦点与角色作用域 API 路由网、提交受控补丁，以及读取传感器与交付结果。
- [ACP Agent 与 Pi Harness](pi-harness.md) - 桌面如何启动 ACP 客户端、选择内置 Pi（--acp-builtin）或外部 CLI、经 MCP 授权并提交画布补丁、路由 What-If 负向场景，以及如何恢复会话。
- [原生传感器与阶段门禁](sensor-orchestration.md) - 共享 SensorReport 如何承载 FM 静态检查、关键数据、API 投影与负向覆盖审计五类传感器的诊断，以及阶段门禁和 ProblemsPanel 如何消费这些结论。
- [建模轮次、工具分组与反馈归属](turn-observability.md) - 从画布会话的一轮建模跟踪内置 Pi 的 MCP 调用、token 用量、内容采集边界和审阅后的反馈。
