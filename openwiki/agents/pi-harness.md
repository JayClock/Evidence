---
type: integration
title: ACP agent and Pi harness
description: Desktop agent launch and session recovery, typed MCP tool injection, revision-safe model commits, and renderer review of a turn.
tags: [agent, acp, pi, mcp, desktop]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-08T11:13:44.479Z
sources:
  - id: openwiki-source-892ceba004cc3d71e8569d3d
    resource: repo://apps/desktop/src/main/agentEventReplay.ts
  - id: openwiki-source-28a71bf83b4a4fcde60bbcfd
    resource: repo://apps/desktop/src/main/agentIpcHandlers.spec.ts
  - id: openwiki-source-f85ce0e3a462797434d822a8
    resource: repo://apps/desktop/src/main/agentIpcHandlers.ts
  - id: openwiki-source-bac6e4737fa193d3a8a82a82
    resource: repo://apps/desktop/src/main/ai/aiConfigService.ts
  - id: openwiki-source-119225238141237a7ade4a1f
    resource: repo://apps/desktop/src/renderer/screens/editor/useEditorModeling.ts
  - id: openwiki-source-0b7892a5f0d44bbaaa6bd71c
    resource: repo://apps/desktop/src/renderer/screens/EditorModeling.integration.spec.tsx
  - id: openwiki-source-dbcb6fd8115f60f51fbc6d88
    resource: repo://libs/desktop/feature-agent/src/state/useAgentConversation.ts
  - id: openwiki-source-0c662531e68a2db936eccc7f
    resource: repo://libs/desktop/feature-agent/src/state/usePatchReview.ts
  - id: openwiki-source-0eb1e2486ee737e76d47c212
    resource: repo://libs/desktop/services/src/agentRuntimeService.ts
  - id: openwiki-source-b204e8e3f9acde657a4f110f
    resource: repo://libs/desktop/services/src/desktopMcpSession.ts
  - id: openwiki-source-9d54a30ae7fe8603951dd3dd
    resource: repo://libs/evidence-agent/src/browser.ts
  - id: openwiki-source-0f0434c34c67a4002596a16f
    resource: repo://libs/evidence-agent/src/client/streamEvents.ts
  - id: openwiki-source-bb16917d8bc9b02acdc1a5fd
    resource: repo://libs/evidence-agent/src/harness/mcpToPiTools.ts
  - id: openwiki-source-efc8d5149d7a4d0a1b8154f5
    resource: repo://libs/evidence-agent/src/harness/piAcpHarnessAgent.ts
  - id: openwiki-source-1c67fed1db077d0e39bb80ad
    resource: repo://libs/evidence-agent/src/index.ts
  - id: openwiki-source-33a4689fd1cb30afc9ffe89b
    resource: repo://libs/evidence-agent/src/prompts/modeling.ts
  - id: openwiki-source-f8003381a11b670e15d29c4c
    resource: repo://libs/evidence-agent/src/prompts/workflow.ts
  - id: openwiki-source-9562cc245051b15bca4909e4
    resource: repo://libs/evidence-mcp/src/runtime/inProcessMcpSession.ts
  - id: openwiki-source-163f356449e089049d99ef38
    resource: repo://libs/evidence-mcp/src/server/modelTools.ts
  - id: openwiki-source-aac6631a251b846350b2d550
    resource: repo://libs/evidence-mcp/src/server/toolset.ts
  - id: openwiki-source-907b1e30217f8fbb6d57ca7a
    resource: repo://libs/evidence-model-session/src/mutations/evidenceGrowth.ts
generated: { by: "pi", at: "2026-12-08T11:13:44.479Z" }
---

# ACP agent and Pi harness

The Electron host is an ACP client. AI configuration selects either the built-in Pi child process (`headless.ts --acp-builtin`, run in Node mode) or an external ACP CLI. `@evidence/agent` exposes the Node client and Pi harness; its browser entry only exports the stream event type. The renderer presents conversation and model review, not credentials or the child process.

## Launch and recovery

The desktop starts the client on the first prompt and reuses the connection while its configuration is active. A reset or cancellation can dispose the session even while it is opening. Workspaces have separate transcript directories; resume IDs are stored by the built-in agent ID or a stable hash of the external launch specification. Pi loads its SDK lazily, uses `SessionManager` to open or recreate the workspace session, and replays conversation history on session load. Desktop IPC separately captures events streamed during a prompt and includes a replay in its result so the renderer can recover missed events.

## Model access and focus

The built-in harness replaces Pi's system prompt and disables auto-discovery of skills, extensions, templates, themes and context. `noTools: 'builtin'` disables Pi's stock tools; `mcpToPiTools` adapts the servers declared for the ACP session rather than introducing an independent write path. Tools validate input before reaching the host and only guarded typed operators can commit. The desktop isolates writes by normalized project and releases the runtime with the owner window.

A prompt pins its canvas/entity/relationship focus. For What-If, the host builds the focus context from the live story graph. For a confirmed breach, the host pins the fork story and trigger step, disallows a business timestamp before the trigger, and preserves submitted first-step fields and `narration` in the branch transaction. Business remedies are modeled as breach branches; technical rejections are derived by acceptance rather than authored as negative stories. New or modified story steps receive Chinese narration alongside facts in the same reviewable edit. Non-read-only external prompts are prefixed with Evidence's modeling and narration instructions.

## Commit, replay and review

The main-process mirror rejects another project's snapshots and ignores older revisions. The session preserves the initial baseline and discards sensor reports that complete against a superseded snapshot, after cancellation, or out of order. Only a real, revision-checked change yields a transaction and advances the revision. The transaction is published without waiting for a renderer acknowledgement; even a failed turn can return transactions it already committed. `usePatchReview` groups results by turn and `useEditorModeling` connects affected nodes and edges to the in-conversation review. Keeping the edit records it in `ModelSession` undo history.

The runtime tests exercise lazy initialization, reuse, pinned focus, cancelled starts, revision guards and the breach fork anchor. The IPC tests verify that only the owning editor consumes a staged write, that committed transactions publish once, and that a failed turn still returns its commits.

See [MCP tools and transport](./mcp-integration.md), [turn observability](./turn-observability.md), and [ingestion and patch review](../desktop/ingestion-and-patch-review.md).
