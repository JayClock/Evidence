# evidence-mcp

把正在运行的 Evidence 桌面端投影成 MCP（Model Context Protocol）服务，供外部智能体
（Claude Code、Cursor、终端 Pi CLI 等）读取当前领域模型并提交补丁。

## 桌面与 Agent

内置 Pi 和 ACP 外部 Agent 通过 Host 提供的 `evidence-mcp` stdio 服务读取画布与提交模型补丁。stdio 服务通过 Unix Socket 或 Named Pipe 把工具调用转发给 Electron 主进程。独立客户端也可以启动 `--mcp-stdio` 来访问当前编辑器。

## 工具

| 工具                    | 读/写 | 用途                                     |
| ----------------------- | ----- | ---------------------------------------- |
| `get_app_state`         | 只读  | 当前项目、选区、传感器门禁、连接数       |
| `get_domain_model`      | 只读  | 领域模型 AST，可按上下文过滤             |
| `get_selected_entity`   | 只读  | 选中对象的定义、关系、派生规则与成对履约 |
| `get_key_data_audit`    | 只读  | 关键数据台账（谁提供、是否待决）         |
| `get_canvas_screenshot` | 只读  | 无编辑器辅助线的 PNG 快照                |
| `apply_model_patch`     | 写入  | 提交模型补丁，用户可撤销                 |
| `run_stage_gate`        | 只读  | 下游 API 契约交付门禁（`target: api`）   |

所有写工具最终提交同一种模型补丁。ACP 会话携带仅在本机进程之间传递的会话标识，读取启动该会话的画布。会话写入暂存在画布上，整轮复核后才可保存；只读轮次和已取消的轮次不能提交。独立客户端通过当前编辑器取得写入票据，提交时校验版本。

## 本地套接字安全

`getEvidenceMcpBridgeEndpoint` 按 `userData` 派生短路径。macOS 和 Linux 使用模式 `0600` 的本地套接字，Windows 使用命名管道。

## 开发

```bash
nx test evidence-mcp
nx build evidence-mcp
```
