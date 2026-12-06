---
type: integration
title: MCP 工具与桌面桥
description: 外部 IDE 和 CLI Agent 如何通过无头 stdio 入口与本地 socket 访问桌面实时模型、查询上下文焦点与角色作用域 API 路由网、提交受控补丁，以及读取传感器与交付结果。
tags: [mcp, desktop, bridge, ipc, agent, security]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-06T09:02:30.306Z
sources:
  - id: openwiki-source-97029bfc63aaa8f0d97e713c
    resource: repo://apps/cli/src/commands/test.ts
  - id: openwiki-source-55138c775f581f8c989ca7dc
    resource: repo://apps/desktop/src/main/agentRuntime.ts
  - id: openwiki-source-bb96f2b9f3f707720d566e02
    resource: repo://apps/desktop/src/main/headless.ts
  - id: openwiki-source-5d33672c45ec58cd29dce507
    resource: repo://apps/desktop/src/main/main.ts
  - id: openwiki-source-96631daa0b2c8e332a97ecb3
    resource: repo://apps/desktop/src/main/windows.ts
  - id: openwiki-source-10c205a4e921b18ced6f317e
    resource: repo://apps/desktop/src/renderer/components/McpStatusPill.spec.tsx
  - id: openwiki-source-ad7f21c3693ad8e219a30a50
    resource: repo://apps/desktop/src/renderer/components/McpStatusPill.tsx
  - id: openwiki-source-034a304691f6c1f77f682d25
    resource: repo://apps/desktop/src/renderer/state/useMcpBridge.ts
  - id: openwiki-source-c1447b0a1d84b7b06f5158c2
    resource: repo://libs/desktop/contracts/src/mcpIpc.ts
  - id: openwiki-source-29c934d66a454faa733f4e69
    resource: repo://libs/desktop/services/src/mcpBridgeRuntime.spec.ts
  - id: openwiki-source-582687140a7ffcc45796a4a5
    resource: repo://libs/desktop/services/src/mcpBridgeRuntime.ts
  - id: openwiki-source-af9e9eedd01c7380100306d9
    resource: repo://libs/desktop/services/src/mcpCapture.ts
  - id: openwiki-source-a7a3bb5b442026b5d45d6078
    resource: repo://libs/desktop/services/src/mcpDeliveryService.spec.ts
  - id: openwiki-source-da7d9ed7229ea1d3aab94a15
    resource: repo://libs/desktop/services/src/mcpDeliveryService.ts
  - id: openwiki-source-697d89ca37efe8b1eaf6801e
    resource: repo://libs/desktop/services/src/mcpIpcHandlers.ts
  - id: openwiki-source-8c2a2a57a7a95b5a677ada16
    resource: repo://libs/desktop/services/src/mcpRegistration.ts
  - id: openwiki-source-fa5e7270b08943dd81045610
    resource: repo://libs/desktop/services/src/mcpRequestHandler.spec.ts
  - id: openwiki-source-f914c929c674a53cdbb8b53c
    resource: repo://libs/desktop/services/src/mcpRequestHandler.ts
  - id: openwiki-source-2cf337f57f4002cc74947da4
    resource: repo://libs/desktop/services/src/mcpSensorService.ts
  - id: openwiki-source-57110244e247dc01b14ea0b1
    resource: repo://libs/desktop/services/src/readDelivery.ts
  - id: openwiki-source-1d03de27b22f1e35cff14582
    resource: repo://libs/evidence-acceptance/src/runner/index.ts
  - id: openwiki-source-2da2689c8b8685a06790cacd
    resource: repo://libs/evidence-agent-sensors/src/sensors/sensorReport.ts
  - id: openwiki-source-617c6b5d2754474ac93fee84
    resource: repo://libs/evidence-api/src/hypermedia/networkQuery.ts
  - id: openwiki-source-761175c9daae6ba4b731889e
    resource: repo://libs/evidence-mcp/src/bridge/bridge.spec.ts
  - id: openwiki-source-12552feb7d841ed4485ce9a4
    resource: repo://libs/evidence-mcp/src/bridge/client.ts
  - id: openwiki-source-549dec29444534dfdadbe736
    resource: repo://libs/evidence-mcp/src/bridge/endpoint.ts
  - id: openwiki-source-84e6441315cee138958f6890
    resource: repo://libs/evidence-mcp/src/bridge/server.ts
  - id: openwiki-source-77f78c07571bd5f81a39b9b1
    resource: repo://libs/evidence-mcp/src/server/toolset.spec.ts
  - id: openwiki-source-aac6631a251b846350b2d550
    resource: repo://libs/evidence-mcp/src/server/toolset.ts
  - id: openwiki-source-f3dd6cff8734842de5630223
    resource: repo://libs/evidence-tools/src/index.ts
generated: { by: "pi", at: "2026-12-06T09:02:30.306Z" }
---

# MCP 工具与桌面桥

`evidence-mcp` 把协议工具与传输分开：无头 stdio 入口定义可调用的工具面，桌面主进程与 `libs/desktop/services` 负责路由与服务，渲染进程持有 `ModelSession`；主进程维护实时文档镜像并受控提交 MCP 补丁。交付与路由网查询基于已保存的 `.evidence/model`；不要以已保存交付结果证明未保存编辑已通过检查。

## 启动与工具面

外部客户端与内置 ACP 运行时都通过桌面内置的无头入口 `apps/desktop/src/main/headless.ts` 启动 MCP 服务：以 `ELECTRON_RUN_AS_NODE=1` 运行桌面可执行文件，传入 `[headlessEntry, '--mcp-stdio']` 与环境变量 `EVIDENCE_MCP_ENDPOINT`，只建立连接本地桥的 stdio 服务，不打开窗口、不读取项目存储，也不触发客户端注册；它依赖另一个运行中的桌面宿主。启动失败向 stderr 报错并设置退出码 1。

服务端注册只读查询及共享模型工具；测试约束只有写工具（`apply_model_patch` 与 `MODEL_OPERATORS`）将 `readOnlyHint` 设为 `false`（并标为 `destructiveHint: true`、`idempotentHint: false`）。

| 所有者 | 工具 |
| --- | --- |
| 渲染会话 / 主进程镜像 | `get_app_state`、`get_domain_model`、`get_selected_entity`（带 `sessionToken` 的 ACP 调用优先命中主进程镜像，否则转发 renderer） |
| 主进程实时诊断 | `run_sensors`、`get_api_diff`、`sync_api_projection` |
| 主进程写事务 | `apply_model_patch` 与共享领域写算子（`MODEL_OPERATORS`） |
| 只读分析与导入辅助 | `get_canvas_focus_context`、`annotate_contract_clauses`、`parse_service_blueprint`、`inspect_context_map_topology`、`inspect_fulfillment_request`、`scan_model_health` |
| 主进程/services 传感器 | `get_key_data_audit`、`run_stage_gate` |
| 主进程/services 交付服务 | `read_context_topology`、`get_api_network_next_hops`、`export_openapi_contract` |
| 截图协作 | `get_canvas_screenshot` |

通用补丁工具与共享领域算子由 `evidence-tools` 统一提供，Pi 与外部 MCP 共用同一 Zod schema、注解与执行路径。所有工具在进入桥请求前即严格校验输入，未知方法返回 `UNSUPPORTED_METHOD`。

- `get_canvas_focus_context` 组合实时 `get_app_state` 与 `get_domain_model`，按当前选区、`nodeRefs` 或 `edgeRef` 返回业务上下文、边界能力与候选算子（What-If 推演本身不改模型）。
- `get_api_network_next_hops` 必填 `roleRef`（可选 `routeId`），经 `queryApiNetwork` 查询已保存交付包中的 `DeliveryBundle.network`，按业务角色返回可访问的入口、读取链接或 HAL-FORMS 动作模板，自动过滤被剪枝或无权路由。

`SERVER_INSTRUCTIONS` 要求优先使用 `get_canvas_focus_context` 读取当前选区、`scan_model_health` 运行体检；按规范创建实体并在重命名概念时使用 `rename_entity`；记录 What-If 确认为拒签时通过 `fork_story` 建立 `kind: "negative"` 分支；其余修改用 RFC 6902 `apply_model_patch` 并以 `test` 操作保护数组位置。HTTP 验收仍由 CLI 读取领域 Story 编译产物后对真实后端执行（`evidence test`），MCP 不直接回放验收。

证据入口：`libs/evidence-mcp/src/server/toolset.ts`、`server/mcpServer.ts`、`apps/desktop/src/main/headless.ts`。

## 单一事务写通道

共享 registry 通过宿主端口先 `getDomainModel({ includeRules: true })`，在本地运行 guarded draft mutator 生成标准 JSON Patch 后再调用 `applyModelPatch`；算子拒绝时不会发送任何写入。

主进程在批准后以镜像 `revision` 为前置条件，准备并提交整个补丁；过期、取消、只读探问或补丁校验失败均不提交。有效变更递增 `revision` 并生成 `PatchTransaction` 广播给 renderer 纳入撤销历史。严格 FM 诊断会随结果返回，但不会回滚已提交事务。ACP 写调用消费与工具名及会话令牌匹配的运行时授权；外部 MCP 客户端写入经由 ticket 交由当前编辑器窗口确认。

参见 `apps/desktop/src/renderer/state/useMcpBridge.ts` 与[模型会话](../model/commands-and-session.md)。

## 本地传输与信任边界

端点由 Electron `userData` 路径短哈希派生：Unix 临时目录中的 `evidence-mcp-<digest>.sock`，Windows 为命名管道；隔离边界以 `userData` 为准。

Unix 监听前清理残留 socket，绑定后将权限收紧到 `0600`，关闭时移除；命名管道跳过文件权限处理。每条连接采用换行分隔 JSON（单次问答）、请求 ID 关联且上限 64 MiB，不监听 TCP 端口。普通外部 MCP 客户端无需会话令牌；ACP 携带的 `sessionToken` 严格绑定创建它的编辑窗口与进行中轮次，过期、中止或目标窗口失效时直接拒绝，不会回落到其他窗口。

客户端每次调用新建短连接：普通调用默认 10 秒超时，带 `sessionToken` 的 ACP 调用默认 90 秒超时，以留出工具批准时间；主进程到 renderer 的 IPC 请求另有 15 秒超时与 UUID 关联。

## 路由与已保存结果

`startMcpBridgeRuntime` 在调用 `createMcpRequestHandler`（位于 `libs/desktop/services`）前先尝试 `agentIpc.handleMcpRead`：实时传感器（`run_sensors`）、API 差异（`get_api_diff` / `sync_api_projection`）以及带 `sessionToken` 的 `get_app_state` / `get_selected_entity` 由主进程直接处理；未命中的实时读与补丁授权由 `createMcpRequestHandler` 转给 renderer 或主进程写入端口，独立传感器（`get_key_data_audit`、`run_stage_gate`）和交付服务先向 renderer 查询活动项目根路径，若无活动项目则抛出 `NO_ACTIVE_PROJECT`。无会话令牌请求选择 `listEditorWindows()` 的第一个窗口。

- 传感器服务按项目根目录缓存引擎实例；模型无法读取时台账返回 `producedBy: "unavailable"`，阶段门禁返回 `passed: false` 与退出码 1。MCP 台账中的 `derived` 字段目前固定返回空数组（即使 `KeyDataAuditReport` 支持列出派生读取依赖）。
- 交付服务复用 `readDelivery`（`loadModel` + `buildProjection`），提供 `read_context_topology`、`get_api_network_next_hops` 与 `export_openapi_contract`，返回 `routePrefixes`、精确 `routes`、`routeCount`、角色作用域下一跳与 OpenAPI 3.1 / `pathCount` / `limitations`；读取或投影失败直接传播错误。

## 截图、注册与状态

renderer 计算可见画布或目标节点裁剪矩形；若无可用画布或节点在屏幕外则返回 `null`，handler 抛出 `SCREENSHOT_FAILED`。截图期间切换 capture-mode 隐藏辅助控件并调用 `capturePage(rect)` 编码 PNG。

桌面启动时自动同步 Cursor 与 macOS/Windows 版 Claude Desktop 配置：仅当客户端自身配置目录已存在时才幂等合并 `evidence-desktop` 项（命令指向当前可执行文件、参数 `[headlessEntry, '--mcp-stdio']`、环境含 `ELECTRON_RUN_AS_NODE=1` 与 `EVIDENCE_MCP_ENDPOINT`），保留其余键与其他服务器；损坏的配置文件仅记录失败而不覆盖，Linux 不猜测 Claude 路径。

`McpStatus` 包含 `listening`、`endpoint`、`connections`、`calls`、`registeredClients` 与 `error`，在连接数变化或每次调用后向全部窗口推送并支持主动拉取。顶栏 `McpStatusPill` 将其渲染为“MCP 未启动 / MCP 待命 / MCP 已连接（客户端）”并在 tooltip 中展示 socket 路径与调用计数；其中 `connections` 仅在短连接请求进行期间非零，`registeredClients` 仅收录配置同步成功的客户端，而 `get_app_state` 返回的 `mcp: { connections: 1, calls: 0 }` 是 renderer 静态占位而非桥接实时计数。

## 失败与测试

| 情况 | 对外行为 |
| --- | --- |
| 桌面未运行 | `APP_NOT_RUNNING`；仅 `get_app_state` 降级返回 `isRunning: false` |
| 桌面运行但无编辑窗口 | 首个需要 renderer 的请求失败并序列化为 `INTERNAL_ERROR`，不降级为离线 |
| 无选中实体 | `NO_SELECTION` |
| 桥接启动失败 | 记录 stderr，桌面应用照常启动但不提供 MCP |
| 模型或门禁不可用 | 返回 `unavailable` 或明确工具错误 |

`libs/evidence-mcp/src/bridge/bridge.spec.ts` 覆盖真实 Unix socket 往返、`0600` 权限、超时与端点复用；`toolset.spec.ts` 覆盖 Zod 输入拒绝、共享模型工具、`read_context_topology`/`get_api_network_next_hops`/`export_openapi_contract`、只读与 destructive 标记及 PNG 截图。`libs/desktop/services` 下的 `mcpBridgeRuntime.spec.ts` 与 `mcpRequestHandler.spec.ts` 分别覆盖 ACP 会话隔离、调用计数、空截图错误、未支持方法与 `NO_ACTIVE_PROJECT`。

## 相关页面

- [ACP Agent 与 Pi Harness](./pi-harness.md)
- [原生传感器与阶段门禁](./sensor-orchestration.md)
- [渲染会话、布局与实时同步](../desktop/renderer-state.md)
- [API 聚合根契约与 HAL 投影](../contracts/api-projection.md)
