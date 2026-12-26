# @evidence/model-session

类型化算子、不可变编辑会话、正反补丁事务与选区适配。依赖只读领域内核，并在实体改键时复用履约寻址。

Agent 与 MCP 从 `@evidence/model-session/tool-recovery` 导入 `ToolFailureSchema`、`ToolFailure` 和 `ToolFailureTarget`。该入口只加载 Zod，用于解析操作失败的位置和恢复建议。

文档：[中文](../../apps/docs/libraries/evidence-model-session.md) · [English](../../apps/docs/en/libraries/evidence-model-session.md)
