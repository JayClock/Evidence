---
title: evidence-mcp 桌面桥接与 MCP 服务库
description: 标准 Streamable HTTP、统一工具注册表与桌面模型会话。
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

`@evidence-poc/evidence-mcp` 为内置 Pi、ACP 助手和外部客户端提供同一套模型工具。协议由 MCP SDK 承载；图谱查询交给 `evidence-model-core`，类型化写入交给 `evidence-model-session`，桌面授权、Electron IPC 和截图由桌面服务负责。

## 接入方式

桌面每次启动在 `127.0.0.1` 上分配新端口，生成新的 256 位 Bearer 令牌。客户端可从 Evidence 写入的注册配置取得当前 `url` 和 `Authorization`。不要把令牌写入仓库、日志或截图。服务仅接收匹配的本机 Host，拒绝带 Origin 的浏览器请求。

支持 Streamable HTTP 的客户端可以直接连接。下面的 `endpoint` 和 `token` 取自当前启动实例的注册配置：

```ts
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

const client = new Client({ name: 'editor', version: '1.0.0' });
const transport = new StreamableHTTPClientTransport(new URL(endpoint), {
  requestInit: { headers: { Authorization: `Bearer ${token}` } },
});
try {
  await client.connect(transport);
  const state = await client.callTool({ name: 'get_app_state' });
} finally {
  await client.close();
}
```

仅支持 stdio 的客户端使用 `headless.js --mcp-stdio`，通过 `EVIDENCE_MCP_HTTP_URL` 和 `EVIDENCE_MCP_BEARER_TOKEN` 接入同一个 HTTP 服务。ACP 会话获得独立令牌，只能访问所属编辑窗口，失效后不会回退到前台窗口。应用重启后需要重载客户端配置。

## 公开入口

- `startEvidenceMcpHttp({ handleRequest, ownsSessionToken? })`：返回回环端点、令牌和关闭方法。
- `createEvidenceMcpServer`、`createEvidenceTools`、`TOOL_NAMES`：注册相同的工具，在内存测试和桌面共享行为。
- `createInProcessMcpSession`：共享模型快照、修订版本、事务、传感器与交付查询；不负责持久化。
- `@evidence-poc/evidence-mcp/cli`：stdio 转发器 `runEvidenceMcpStdio({ endpoint, token })`。

模型写入超时后，先用 `get_domain_model` 检查新修订是否已经提交，不要盲目重试。参见 [MCP 工具清单与边界](../reference/mcp-tools)；运行 `pnpm exec nx test evidence-mcp` 验证协议与工具。
