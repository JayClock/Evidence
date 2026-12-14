---
type: integration
title: MCP tools and the desktop bridge
description: How Evidence serves MCP over loopback HTTP, routes live reads and approved operators into the desktop session, and separates saved delivery previews from live diagnostics.
tags: [mcp, desktop, bridge, ipc, agent, security]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-14T00:57:49.838Z
sources:
  - id: openwiki-source-97029bfc63aaa8f0d97e713c
    resource: repo://apps/cli/src/commands/test.ts
  - id: openwiki-source-bb96f2b9f3f707720d566e02
    resource: repo://apps/desktop/src/main/headless.ts
  - id: openwiki-source-5d33672c45ec58cd29dce507
    resource: repo://apps/desktop/src/main/main.ts
  - id: openwiki-source-96631daa0b2c8e332a97ecb3
    resource: repo://apps/desktop/src/main/windows.ts
  - id: openwiki-source-ad7f21c3693ad8e219a30a50
    resource: repo://apps/desktop/src/renderer/components/McpStatusPill.tsx
  - id: openwiki-source-a965c9157c2ae7565de28ee8
    resource: repo://docs/api-projection.md
  - id: openwiki-source-b204e8e3f9acde657a4f110f
    resource: repo://libs/desktop/services/src/desktopMcpSession.ts
  - id: openwiki-source-29c934d66a454faa733f4e69
    resource: repo://libs/desktop/services/src/mcpBridgeRuntime.spec.ts
  - id: openwiki-source-582687140a7ffcc45796a4a5
    resource: repo://libs/desktop/services/src/mcpBridgeRuntime.ts
  - id: openwiki-source-697d89ca37efe8b1eaf6801e
    resource: repo://libs/desktop/services/src/mcpIpcHandlers.ts
  - id: openwiki-source-8c2a2a57a7a95b5a677ada16
    resource: repo://libs/desktop/services/src/mcpRegistration.ts
  - id: openwiki-source-fa5e7270b08943dd81045610
    resource: repo://libs/desktop/services/src/mcpRequestHandler.spec.ts
  - id: openwiki-source-f914c929c674a53cdbb8b53c
    resource: repo://libs/desktop/services/src/mcpRequestHandler.ts
  - id: openwiki-source-f8003381a11b670e15d29c4c
    resource: repo://libs/evidence-agent/src/prompts/workflow.ts
  - id: openwiki-source-617c6b5d2754474ac93fee84
    resource: repo://libs/evidence-api/src/hypermedia/networkQuery.ts
  - id: openwiki-source-f845b1df32ea367240191ae6
    resource: repo://libs/evidence-mcp/src/cli.ts
  - id: openwiki-source-9562cc245051b15bca4909e4
    resource: repo://libs/evidence-mcp/src/runtime/inProcessMcpSession.ts
  - id: openwiki-source-58c2088d6b1c4b05a00cd9ff
    resource: repo://libs/evidence-mcp/src/runtime/savedDelivery.spec.ts
  - id: openwiki-source-0e0ef2891d2e209ed423abc2
    resource: repo://libs/evidence-mcp/src/server/loopbackHttp.spec.ts
  - id: openwiki-source-12999466d4ea8621a94e0796
    resource: repo://libs/evidence-mcp/src/server/loopbackHttp.ts
  - id: openwiki-source-6db87350ef40c875bad87b29
    resource: repo://libs/evidence-mcp/src/server/modelTools.spec.ts
  - id: openwiki-source-163f356449e089049d99ef38
    resource: repo://libs/evidence-mcp/src/server/modelTools.ts
  - id: openwiki-source-77f78c07571bd5f81a39b9b1
    resource: repo://libs/evidence-mcp/src/server/toolset.spec.ts
  - id: openwiki-source-aac6631a251b846350b2d550
    resource: repo://libs/evidence-mcp/src/server/toolset.ts
generated: { by: "pi", at: "2026-12-14T00:57:49.838Z" }
---

# MCP tools and the desktop bridge

`@evidence/mcp` owns the MCP tool registry and transport. The Electron main process hosts a session mirror; the renderer only participates in the MCP bridge for canvas geometry and external write approval. Pi and MCP reuse the same typed model operators and validation. A read-only tool can examine a proposed change, but only a typed operator can commit one.

## Transport and registration

The desktop starts stateless Streamable HTTP on an ephemeral IPv4 loopback port at `/mcp`. Each POST is authenticated, including initialization: the server validates the Host, rejects Origin-bearing requests, and accepts either the launch bearer or an active ACP session bearer. Requests using a session bearer resolve to its owning live editor and never fall back to another editor. Global requests go to the first editor from the window registry, not necessarily the focused one. The bridge binds geometry and capture to the same authorized `WebContents` for each call.

Cursor connects over HTTP directly. Claude Desktop on macOS and Windows uses the headless `--mcp-stdio` entry with the current executable and `ELECTRON_RUN_AS_NODE=1`. This path takes the loopback endpoint and bearer from the environment and forwards JSON-RPC; it does not open a window, start a second host, or register clients. The desktop rotates the `evidence-desktop` entry on startup only for clients whose configuration directory exists. It preserves other settings and server entries, writes atomically with mode `0600`, and leaves malformed configs alone. If the bridge fails to start, the application can still open.

## Where reads go

| Need | Tools and data source |
| --- | --- |
| Project, selection and model | `get_app_state`, `get_domain_model`, `get_canvas_focus_context`; the latter combines session state and the document for the current or explicit node, edge, gap slot or story review. Supply at most one focus; `{}` retrieves attached review comments. Without an editor the host reports a running app with no active project, not a transport outage. Most other session requests require a project. |
| Targeted inspection | `search_model_entities`, `inspect_story`, and `evaluate_rule_or_scenario` avoid fetching the whole model to resolve a reference, investigate fork drift or rehearse an authored rule or scenario in memory. |
| Session history | `get_model_history` returns committed operator summaries newest first; an optional baseline diff compares against the loaded baseline and is null when none exists. |
| Live diagnostics | `run_sensors` can include the key-data audit, including derived entries when available. An unavailable audit is flagged explicitly rather than presented as a successful empty report. `get_api_diff` can evaluate proposed patches without committing them. |
| Saved delivery | `get_api_topology`, `get_api_network_next_hops`, and `preview_openapi_contract` share the saved delivery projection. Topology includes precise routes, prefixes and route counts; the contract preview includes path count and limitations. Network queries use a required `roleRef` and optional `routeId` to show entrypoints or role-visible links and modeled actions. The backend still determines whether the action is available on the current instance. Projection failures remain tool errors. |
| Stage gates | Desktop `run_stage_gate` uses saved sources even when a live snapshot exists. A gate that cannot execute returns `passed: false`, `exitCode: 1` and reasons. |
| Screenshot | `get_canvas_screenshot` asks the renderer for the crop rectangle. A missing rectangle produces `SCREENSHOT_FAILED`. Capture hides editor decorations and restores them in `finally`; the result is PNG. |

Business notes, agreements and blueprints are input, not authorization. By default the agent writes a reviewable mainline in the first turn, recording inferred terms and alternatives as assumptions. An explicit request to wait, a question, inspection or a hypothetical rehearsal does not authorize a write. See [drafting and review](../desktop/ingestion-and-patch-review.md).

The saved delivery reads are not proof that unsaved edits pass. `evidence test`, not MCP, runs HTTP acceptance against the backend. See [API projection](../contracts/api-projection.md) and [CLI governance](../workflows/cli-governance.md).

## Guarded commits and status

Operator schemas reject malformed calls before model access. External writes use an editor approval ticket; ACP writes require the matching active turn and are refused when it is cancelled or read-only. A sessionless writer cannot interleave with an AI turn. Assumption overrides and variation choices must match the current review request. The host compares the expected revision before committing, advances the revision only for a transaction, and publishes it to the renderer for undo history. Strict model diagnostics report issues without rolling back a committed transaction. See [model sessions](../model/commands-and-session.md).

Renderer-bound IPC correlates requests by UUID and defaults to a 15-second deadline. Replies from any other window are ignored. The desktop pushes `McpStatus` to live windows and lets them pull on mount. The pill shows listening and active requests (not persistent connected clients), registration results, the endpoint and calls served. The legacy counters in `get_app_state` are placeholders, not the live status counters.

Focused tests exercise the HTTP handshake and stdio adapter, client registration and credential rotation, active ACP window ownership and revocation, mismatched IPC replies, capture cleanup, and parity between typed operators and MCP tool annotations.

## Related pages

- [Agent and Pi harness](./pi-harness.md)
- [Sensors and stage gates](./sensor-orchestration.md)
- [Renderer session and synchronization](../desktop/renderer-state.md)
