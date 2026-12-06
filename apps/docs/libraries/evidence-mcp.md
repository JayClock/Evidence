---
title: evidence-mcp 桌面桥接与 MCP 服务库
description: 将运行中的 Evidence 桌面工作台投影为 stdio MCP 服务，提供受权限保护的本地 IPC 桥接、统一工具注册表（TOOL_NAMES）与结构化错误码。
docType: library
nxProjects:
  - evidence-mcp
nxTargets:
  - evidence-mcp:build
  - evidence-mcp:test
  - evidence-mcp:typecheck
  - evidence-mcp:lint
covers:
  - libs/evidence-mcp/src/index.ts
  - libs/evidence-mcp/src/cli.ts
---

# `evidence-mcp` 桌面桥接与 MCP 服务库

`@evidence-poc/evidence-mcp` 是 Evidence Framework 的 MCP（Model Context Protocol）服务端与桌面端本地 IPC 桥接库（`layer:orchestration`、`platform:node`、`scope:mcp`），负责把正在运行的桌面工作台投影为标准 MCP 工具表面，供**内置 Pi、ACP CLI 助手以及 Cursor / Claude Desktop 等外部智能体读取当前画布状态并提交受控模型补丁**。

- **运行环境与子路径**：根入口 `@evidence-poc/evidence-mcp` 暴露本地 Bridge 服务端/客户端、工具注册表与 `McpServer` 工厂；`@evidence-poc/evidence-mcp/cli` 提供无窗口 `--mcp-stdio` 入口 `runEvidenceMcpStdio`（强依赖 `node:net`、`node:fs` 与 `process.stdin`）。
- **源码位置**：[`libs/evidence-mcp`](https://github.com/JayClock/Evidence/tree/main/libs/evidence-mcp) · 公开导出路径为 `.` 与 `./cli`。

### 明确非目标（Non-Goals）

为确保桌面宿主拥有唯一模型状态与审阅权，本包**刻意不包含**以下能力：

- **领域模型计算、算子实现与磁盘读写**：全部委托给 `evidence-model-core`、`evidence-api`、`evidence-ingestion` 与 `evidence-tools`；MCP 端只做参数校验与协议转发。
- **直接操作 Electron 渲染进程 DOM**：不引入浏览器或 React 依赖；主进程通过受权限保护的本地套接字/命名管道处理 `EvidenceMcpAppRequest`。
- **公网监听或无鉴权端口暴露**：Bridge 仅监听按当前用户隔离的本地 Unix Socket（权限 `0600`）或 Windows 命名管道。

## 1. 最小可运行闭环

下面的自包含 Node 示例展示了如何用 `getEvidenceMcpBridgeEndpoint` 生成隔离本地端点、启动 `createEvidenceMcpBridgeServer`，并通过 `createEvidenceMcpBridgeClient` 与 `createEvidenceMcpServer` 暴露 `TOOL_NAMES` 供 MCP 客户端调用：

```ts
import { tmpdir } from 'node:os';
import path from 'node:path';
import { EvidenceMcpError, MCP_SESSION_TOKEN_ENV, TOOL_NAMES, createEvidenceMcpBridgeClient, createEvidenceMcpBridgeServer, createEvidenceMcpServer, createEvidenceTools, type EvidenceMcpAppResult, getEvidenceMcpBridgeEndpoint } from '@evidence-poc/evidence-mcp';

async function startLocalBridgeDemo() {
  // 1) 为当前用户数据目录派生短本地端点（macOS/Linux 为 .sock，Windows 为命名管道）
  const endpoint = getEvidenceMcpBridgeEndpoint({
    platform: process.platform,
    userDataPath: path.join(tmpdir(), 'evidence-mcp-demo-user'),
  });
  const expectedToken = 'demo-session-token';

  // 2) 在宿主进程启动受权限与会话令牌保护的本地 Bridge
  const bridge = await createEvidenceMcpBridgeServer({
    endpoint,
    handleRequest: async (request, context): Promise<EvidenceMcpAppResult> => {
      if (context.sessionToken !== expectedToken) {
        throw new EvidenceMcpError('APP_NOT_RUNNING', 'Missing or invalid session token.');
      }
      if (request.method === 'get_app_state') {
        return {
          isRunning: true,
          activeProject: null,
          selection: null,
          sensorsSummary: null,
          mcp: { connections: 1, calls: 1 },
        };
      }
      throw new EvidenceMcpError('NO_ACTIVE_PROJECT', 'No workspace loaded.');
    },
  });

  try {
    // 3) 构造桥接客户端、本地工具集与 McpServer（headless --mcp-stdio 复用同一模式）
    process.env[MCP_SESSION_TOKEN_ENV] = expectedToken;
    const appClient = createEvidenceMcpBridgeClient({
      endpoint,
      sessionToken: process.env[MCP_SESSION_TOKEN_ENV],
    });
    const tools = createEvidenceTools(appClient);
    const mcpServer = createEvidenceMcpServer({ appClient });
    console.log('Registered tools:', tools.length, 'AppState tool:', TOOL_NAMES.appState, 'Server ready:', Boolean(mcpServer));

    const state = await appClient.getAppState();
    console.log('Bridge running:', state.isRunning); // => true
  } finally {
    delete process.env[MCP_SESSION_TOKEN_ENV];
    await bridge.close();
  }
}

void startLocalBridgeDemo();
```

> **离线诚实应答原则**：当桌面端未运行时，Bridge 客户端调用 `get_app_state` 会返回 `{ isRunning: false, activeProject: null, ... }` 而不是假装空项目；其余方法均显式抛出 `EvidenceMcpError('APP_NOT_RUNNING', ...)`。

## 2. 常见误用对比（Do / Don't）

| 主题                       | 推荐写法（Do）                                                                                        | 避免写法（Don't）                                                              | 对应守卫 / 风险                    |
| :------------------------- | :---------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------- | :--------------------------------- |
| **本地套接字与令牌传递**   | 通过 `getEvidenceMcpBridgeEndpoint`、`MCP_ENDPOINT_ENV` 与 `MCP_SESSION_TOKEN_ENV` 传递本地端点与令牌 | 把桥接暴露到 TCP `0.0.0.0` 公网接口，或在不同系统账号间共用同一套接字文件      | Unix `0600` 权限隔离、防越权读模型 |
| **以 `TOOL_NAMES` 为真源** | 从 `TOOL_NAMES` / `createEvidenceTools` 获取全部工具名与 Zod Schema，优先使用类型化模型算子           | 在外部硬编码非标准工具名，或试图用 `apply_model_patch` 增删实体或修改规则/属性 | `PATCH_REJECTED` / Zod 参数拒绝    |
| **事务边界与超时排查**     | 写工具超时或中断后先调用 `get_domain_model` 读取画布现状，再决定是否补发                              | 对带 `destructiveHint` 的写工具盲目重试，导致重复创建或误覆盖待审阅变更        | 破坏桌面端审阅/撤回事务一致性      |
| **测试时注入 AppClient**   | 单测直接构造内存 `EvidenceMcpAppClient` 传给 `createEvidenceTools` 或 `createEvidenceMcpServer`       | 在纯库单测中启动完整 Electron 窗口或依赖图形界面才能测试 MCP 工具行为          | 测试脆弱且无法离线运行             |
| **按用途区分 stdio 入口**  | 无窗口外部进程通过 `@evidence-poc/evidence-mcp/cli`（`runEvidenceMcpStdio`）接入 stdio 管道           | 在主进程或渲染进程直接调用 `runEvidenceMcpStdio` 抢占 `process.stdin`          | 进程输入流冲突                     |

## 3. 核心 API 速查

### 3.1 MCP 服务端与统一工具集（`@evidence-poc/evidence-mcp`）

- **`createEvidenceMcpServer(input)`**：基于 `{ appClient }` 或 `{ tools }` 创建 `McpServer`（`MCP_SERVER_NAME = 'evidence-desktop'`），注入系统级建模指令与全部工具注册，并把运行异常规范化为 MCP `isError: true` 载荷。
- **`createEvidenceTools(client)` & `TOOL_NAMES`**：聚合只读查询（`get_app_state`、`get_domain_model`、`get_selected_entity`、`get_key_data_audit`、`get_canvas_screenshot`、`get_canvas_focus_context`）、诊断与交付预览（`run_stage_gate`、`run_sensors`、`get_api_diff`、`sync_api_projection`、`read_context_topology`、`get_api_network_next_hops`、`export_openapi_contract`）、资料解析（`annotate_contract_clauses`、`parse_service_blueprint`）与来自 `@evidence-poc/evidence-tools` 的全部 `MODEL_TOOL_NAMES` 受控写入算子。

### 3.2 本地 IPC Bridge（`@evidence-poc/evidence-mcp`）

- **`getEvidenceMcpBridgeEndpoint({ platform, userDataPath })`**：基于 `userDataPath` 的 SHA-1 前缀生成短路径（macOS/Linux 为 `tmpdir()/evidence-mcp-<hash>.sock`，Windows 为 `\\.\pipe\evidence-mcp-<hash>`）。
- **`createEvidenceMcpBridgeServer({ endpoint, handleRequest, onConnectionChange? })`**：创建换行分隔 JSON 本地套接字服务端，在 POSIX 上强制 `chmod 0600`，单请求大小上限 `64 MiB`。
- **`createEvidenceMcpBridgeClient({ endpoint, sessionToken?, timeoutMs?, createId? })`**：实现完整 `EvidenceMcpAppClient` 接口（无令牌默认超时 `10s`，带会话令牌默认 `90s`），请求完成后立即释放连接句柄。

### 3.3 Stdio 入口与环境变量（`.` & `@evidence-poc/evidence-mcp/cli`）

- **`runEvidenceMcpStdio({ endpoint })`**：在独立 `--mcp-stdio` 进程中创建 `createEvidenceMcpBridgeClient({ endpoint, sessionToken: process.env[MCP_SESSION_TOKEN_ENV] })` 并连接 `StdioServerTransport`，直到客户端关闭 `stdin`。
- **环境变量常量**：`MCP_ENDPOINT_ENV`（`'EVIDENCE_MCP_ENDPOINT'`）、`MCP_SESSION_TOKEN_ENV`（`'EVIDENCE_MCP_SESSION_TOKEN'`）。

### 3.4 错误类与强类型契约（`@evidence-poc/evidence-mcp`）

- **错误类**：`EvidenceMcpError`（含稳定 `EvidenceMcpErrorCode`）。
- **核心类型**：`EvidenceMcpAppClient`、`EvidenceMcpAppRequest`、`EvidenceMcpAppResult`、`McpAppState`、`McpBridgeContext`、`McpContextTopology`、`McpOpenApiContract`、`McpKeyDataAudit`、`McpPatchInput`、`McpPatchResult`、`McpScreenshot`、`McpStageGateResult`。

## 4. 常见错误（`EvidenceMcpErrorCode`）排查表

| `EvidenceMcpErrorCode`            | 典型触发原因                                                                | 修复方向                                                                        |
| :-------------------------------- | :-------------------------------------------------------------------------- | :------------------------------------------------------------------------------ |
| `APP_NOT_RUNNING`                 | Bridge 本地套接字连接失败、桌面应用未启动，或会话令牌未通过校验             | 启动 Evidence 桌面端并确认客户端配置中的 `EVIDENCE_MCP_ENDPOINT` 与令牌有效     |
| `RENDERER_UNAVAILABLE`            | 桌面主进程收到请求但渲染窗口已关闭/未就绪，或等待响应超过 `timeoutMs`       | 确认桌面工作台窗口处于打开状态；长耗时建模操作传入合适 `timeoutMs` 或带会话令牌 |
| `NO_ACTIVE_PROJECT`               | 桌面应用正在运行，但当前尚未打开任何 `.evidence` 项目工作区                 | 在桌面端打开目标项目目录后重新调用工具                                          |
| `NO_SELECTION` / `NODE_NOT_FOUND` | 调用 `get_selected_entity` 时画布无选区，或传入的对象 UUID 在模型中不存在   | 先通过 `get_domain_model` 查询真实实体 UUID 或在画布中选中目标节点              |
| `PATCH_REJECTED`                  | 提交的 `apply_model_patch` 或类型化算子违反 Schema、revision 过期或保护边界 | 先重读最新模型与 `documentRevision`，改用类型化算子提交合规变更                 |
| `SCREENSHOT_FAILED`               | 画布截图渲染超时或目标节点在视图中不可渲染                                  | 检查桌面窗口是否最小化/被销毁，或确认 `targetNodeId` 存在                       |
| `INTERNAL_ERROR`                  | 本地桥接消息超过 `64 MiB`、JSON 帧格式错误或宿主抛出未分类异常              | 检查请求体体积与单行 JSON 协议格式，查看宿主进程日志定位原始异常                |

## 5. 开发与验证命令

```sh
pnpm nx build evidence-mcp
pnpm nx test evidence-mcp
pnpm nx typecheck evidence-mcp
pnpm nx lint evidence-mcp
```

## 延伸阅读

- [MCP 工具清单与写入边界](/reference/mcp-tools) — 查看全部只读工具、写入算子与 `apply_model_patch` 的严格约束。
- [配置 AI 建模助手与外部 MCP 客户端](/how-to/ai-and-mcp) — 在 Cursor、Claude Desktop 与内置 Pi 中配置连接。
- [系统架构总览（C4 Model）](/architecture/) — 查看 `agent-mcp` 视图中 MCP Bridge 与桌面主进程/渲染器的通信边界。
