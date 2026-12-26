---
title: evidence-mcp Library
description: Streamable HTTP, the shared MCP tool registry, and desktop modeling sessions.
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

# `evidence-mcp` Library

`@evidence/mcp` exposes one tool registry to built-in Pi and external MCP clients. The MCP SDK owns transport; `evidence-model-core` owns graph queries and `evidence-model-session` owns typed writes; desktop services own authorization, Electron IPC, and canvas capture.

## Connect a client

Every desktop launch allocates a new port on `127.0.0.1` and a fresh 256-bit bearer token. Read the current URL and Authorization header from the registered client configuration. Do not put the token in a repository, logs, or screenshots. The server requires the matching loopback Host and rejects browser Origin headers.

Clients that support Streamable HTTP can connect directly. In this example, `endpoint` and `token` come from the registration for the current launch:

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

Stdio-only clients run `evidence mcp --stdio --bridge` with `EVIDENCE_MCP_HTTP_URL` and `EVIDENCE_MCP_BEARER_TOKEN` to reach the same HTTP server. Pi uses the bridge with a separate credential scoped to its own editor and cannot fall back to the foreground window if that credential is no longer valid. After restarting Evidence, confirm external client registration again and reload the client.

## Public entry points

- `startEvidenceMcpHttp({ handleRequest, ownsSessionToken? })` returns a loopback endpoint, bearer token, and close method.
- `createEvidenceMcpServer`, `createEvidenceTools`, and `TOOL_NAMES` define the same tools in desktop and in-process tests.
- `createInProcessMcpSession` shares model snapshots, revisions, transactions, sensors, and delivery reads without owning persistence.
- `@evidence/mcp/cli` provides `runEvidenceMcpStdio({ endpoint, token })` for stdio forwarding.

After a write timeout, check `get_domain_model` for the committed revision before retrying. See [MCP Tools & Boundaries](../reference/mcp-tools) and run `pnpm exec nx test evidence-mcp` to verify protocol and tool behavior.
