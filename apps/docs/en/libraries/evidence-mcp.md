---
title: evidence-mcp Library
description: Projects the running Evidence desktop workbench as a stdio MCP server with permission-scoped local IPC bridging, unified tool registry (TOOL_NAMES), and structured error codes.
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

`@evidence-poc/evidence-mcp` is the MCP (Model Context Protocol) server and desktop local IPC bridge library of Evidence Framework (`layer:orchestration`, `platform:node`, `scope:mcp`). It projects the active desktop workbench as a standard MCP tool surface so **embedded Pi, ACP CLI agents, and external clients such as Cursor and Claude Desktop can inspect canvas state and submit controlled model patches**.

- **Runtime Boundary & Entrypoints**: The root `@evidence-poc/evidence-mcp` entrypoint exports the local bridge server/client, tool registry, and `McpServer` factory; `@evidence-poc/evidence-mcp/cli` provides the headless `--mcp-stdio` runner `runEvidenceMcpStdio` (depends on `node:net`, `node:fs`, and `process.stdin`).
- **Source**: [`libs/evidence-mcp`](https://github.com/JayClock/Evidence/tree/main/libs/evidence-mcp) · public entrypoints live at `.` and `./cli`.

### Explicit Non-Goals

To keep a single authoritative model revision and review stack inside the desktop host, this package **deliberately excludes**:

- **Domain computation, operator implementations, and disk persistence**: Delegated entirely to `evidence-model-core`, `evidence-api`, `evidence-ingestion`, and `evidence-tools`; this package handles schema validation and protocol forwarding only.
- **Direct Electron renderer DOM manipulation**: Zero browser or React dependencies; the desktop main process handles `EvidenceMcpAppRequest` over the local socket or named pipe.
- **Public network exposure or unauthenticated sockets**: Bridge endpoints are strictly user-scoped local Unix sockets (`0600`) or Windows named pipes.

## 1. Minimal Runnable Loop

The self-contained Node example below derives a user-scoped endpoint with `getEvidenceMcpBridgeEndpoint`, starts `createEvidenceMcpBridgeServer`, and connects `createEvidenceMcpBridgeClient` + `createEvidenceMcpServer` with `TOOL_NAMES`:

```ts
import { tmpdir } from 'node:os';
import path from 'node:path';
import { EvidenceMcpError, MCP_SESSION_TOKEN_ENV, TOOL_NAMES, createEvidenceMcpBridgeClient, createEvidenceMcpBridgeServer, createEvidenceMcpServer, createEvidenceTools, type EvidenceMcpAppResult, getEvidenceMcpBridgeEndpoint } from '@evidence-poc/evidence-mcp';

async function startLocalBridgeDemo() {
  // 1) Derive a short per-user local endpoint (.sock on POSIX, named pipe on Windows)
  const endpoint = getEvidenceMcpBridgeEndpoint({
    platform: process.platform,
    userDataPath: path.join(tmpdir(), 'evidence-mcp-demo-user'),
  });
  const expectedToken = 'demo-session-token';

  // 2) Expose the permission-scoped & token-guarded bridge in the host process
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
    // 3) Create bridge client, tool handlers, and McpServer (reused by --mcp-stdio)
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

> **Honest Offline State**: When the desktop app is not listening, `appClient.getAppState()` returns `{ isRunning: false, activeProject: null, ... }` rather than pretending an empty project is open; every other request throws `EvidenceMcpError('APP_NOT_RUNNING', ...)`.

## 2. Common Pitfalls (Do / Don't)

| Topic                           | Do                                                                                                                       | Don't                                                                              | Guard / Risk                                     |
| :------------------------------ | :----------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------- | :----------------------------------------------- |
| **Local socket & token auth**   | Pass local endpoints and credentials via `getEvidenceMcpBridgeEndpoint`, `MCP_ENDPOINT_ENV`, and `MCP_SESSION_TOKEN_ENV` | Expose the bridge on `0.0.0.0` TCP ports or share one socket across OS accounts    | POSIX `0600` socket permissions & user isolation |
| **Single tool source of truth** | Register tools from `TOOL_NAMES` / `createEvidenceTools` and prefer typed model operators                                | Hardcode unvalidated JSON patches to alter entity `id`/`key`, rules, or attributes | `PATCH_REJECTED` / Zod schema rejection          |
| **Transaction & retry safety**  | After a write timeout, call `get_domain_model` to inspect live state before deciding whether to retry                    | Blindly retry write tools marked `destructiveHint: true`                           | Duplicate writes or overwritten staged changes   |
| **Inject client in tests**      | Pass an in-memory `EvidenceMcpAppClient` into `createEvidenceTools` or `createEvidenceMcpServer`                         | Launch a full Electron window just to unit-test MCP tool handlers                  | Slow, brittle GUI-coupled unit tests             |
| **Separate stdio entrypoint**   | Connect external stdio hosts only via `@evidence-poc/evidence-mcp/cli` (`runEvidenceMcpStdio`)                           | Call `runEvidenceMcpStdio` inside the desktop main or renderer process             | Conflicting `process.stdin` ownership            |

## 3. Core API Quick Reference

### 3.1 MCP Server & Unified Toolset (`@evidence-poc/evidence-mcp`)

- **`createEvidenceMcpServer(input)`**: Instantiates an `McpServer` (`MCP_SERVER_NAME = 'evidence-desktop'`) from `{ appClient }` or `{ tools }`, applies modeling server instructions, and normalizes thrown errors into MCP `isError: true` tool results.
- **`createEvidenceTools(client)` & `TOOL_NAMES`**: Aggregates read-only state queries (`get_app_state`, `get_domain_model`, `get_selected_entity`, `get_key_data_audit`, `get_canvas_screenshot`, `get_canvas_focus_context`), diagnostic/projection previews (`run_stage_gate`, `run_sensors`, `get_api_diff`, `sync_api_projection`, `read_context_topology`, `get_api_network_next_hops`, `export_openapi_contract`), ingestion parsers (`annotate_contract_clauses`, `parse_service_blueprint`), and all controlled write operators from `@evidence-poc/evidence-tools` (`MODEL_TOOL_NAMES`).

### 3.2 Local IPC Bridge (`@evidence-poc/evidence-mcp`)

- **`getEvidenceMcpBridgeEndpoint({ platform, userDataPath })`**: Derives a short SHA-1 user-isolated endpoint (`tmpdir()/evidence-mcp-<hash>.sock` on POSIX, `\\.\pipe\evidence-mcp-<hash>` on Windows).
- **`createEvidenceMcpBridgeServer({ endpoint, handleRequest, onConnectionChange? })`**: Line-delimited JSON local socket server enforcing `chmod 0600` on POSIX and a `64 MiB` frame limit.
- **`createEvidenceMcpBridgeClient({ endpoint, sessionToken?, timeoutMs?, createId? })`**: Implements `EvidenceMcpAppClient` (`10s` default timeout without token; `90s` with session token), closing the socket immediately per request.

### 3.3 Stdio CLI & Env Constants (`.` & `@evidence-poc/evidence-mcp/cli`)

- **`runEvidenceMcpStdio({ endpoint })`**: Bridges `StdioServerTransport` in a `--mcp-stdio` child process to `createEvidenceMcpBridgeClient({ endpoint, sessionToken: process.env[MCP_SESSION_TOKEN_ENV] })` until `stdin` closes.
- **Env Constants**: `MCP_ENDPOINT_ENV` (`'EVIDENCE_MCP_ENDPOINT'`), `MCP_SESSION_TOKEN_ENV` (`'EVIDENCE_MCP_SESSION_TOKEN'`).

### 3.4 Errors & Protocol Types (`@evidence-poc/evidence-mcp`)

- **Error Class**: `EvidenceMcpError` (with `EvidenceMcpErrorCode`).
- **Types**: `EvidenceMcpAppClient`, `EvidenceMcpAppRequest`, `EvidenceMcpAppResult`, `McpAppState`, `McpBridgeContext`, `McpContextTopology`, `McpOpenApiContract`, `McpKeyDataAudit`, `McpPatchInput`, `McpPatchResult`, `McpScreenshot`, `McpStageGateResult`.

## 4. `EvidenceMcpErrorCode` Troubleshooting

| `EvidenceMcpErrorCode`            | Typical Cause                                                                                  | How to Fix                                                                   |
| :-------------------------------- | :--------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------- |
| `APP_NOT_RUNNING`                 | Local socket connection failed, desktop app is closed, or session token failed verification    | Launch Evidence desktop and verify `EVIDENCE_MCP_ENDPOINT` and session token |
| `RENDERER_UNAVAILABLE`            | Main host received the call while renderer window is closed/unready, or call hit `timeoutMs`   | Ensure the desktop workbench window is open and allow sufficient `timeoutMs` |
| `NO_ACTIVE_PROJECT`               | Desktop app is running without an active `.evidence` workspace loaded                          | Open a workspace directory in the desktop app before calling project tools   |
| `NO_SELECTION` / `NODE_NOT_FOUND` | `get_selected_entity` invoked with empty selection, or entity UUID does not exist in the model | Query valid UUIDs via `get_domain_model` or select a node on the canvas      |
| `PATCH_REJECTED`                  | `apply_model_patch` or typed operator violated schema, revision checks, or protected fields    | Reload current model & `documentRevision` and use typed operators            |
| `SCREENSHOT_FAILED`               | Canvas PNG capture timed out or target node could not be rendered                              | Check that the desktop window is active and `targetNodeId` exists            |
| `INTERNAL_ERROR`                  | Message exceeded `64 MiB`, invalid newline-delimited JSON, or unhandled host error             | Check payload size and single-line JSON framing; inspect host logs           |

## 5. Development & Verification Commands

```sh
pnpm nx build evidence-mcp
pnpm nx test evidence-mcp
pnpm nx typecheck evidence-mcp
pnpm nx lint evidence-mcp
```

## Related Reading

- [MCP Tools & Boundaries](/en/reference/mcp-tools) — full catalog of read queries, write operators, and `apply_model_patch` restrictions.
- [Configure AI & MCP](/en/how-to/ai-and-mcp) — connecting Cursor, Claude Desktop, ACP agents, and embedded Pi.
- [System Overview (C4 Model)](/en/architecture/) — `agent-mcp` component boundaries across MCP Bridge, desktop host, and renderer.
