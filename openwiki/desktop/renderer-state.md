---
type: architecture
title: Renderer session, layout and live synchronization
description: How a single editor session feeds the canvas, persistence, agent mirror, delivery previews, diagnostics and playback without duplicating model state.
tags: [desktop, renderer, session, ipc, persistence]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-14T00:42:48.498Z
sources:
  - id: openwiki-source-8e48283f038c8d59905f24b7
    resource: repo://apps/desktop/src/renderer/screens/editor/useCanvasNavigation.ts
  - id: openwiki-source-6a569b2430203dde1ec18e6b
    resource: repo://apps/desktop/src/renderer/screens/editor/useEditorDiagnostics.ts
  - id: openwiki-source-03ac6156bb86191812bfc284
    resource: repo://apps/desktop/src/renderer/screens/editor/useEditorPlayback.ts
  - id: openwiki-source-9459ee1a8fc917f2d94619ce
    resource: repo://apps/desktop/src/renderer/screens/EditorScreen.tsx
  - id: openwiki-source-febf1dc4c40bace9f81ae6c9
    resource: repo://apps/desktop/src/renderer/state/commandRegistry.ts
  - id: openwiki-source-691a65e70d0a88e8032e0166
    resource: repo://apps/desktop/src/renderer/state/mcpCapture.ts
  - id: openwiki-source-f0f06a0981a7ca97c510b44d
    resource: repo://apps/desktop/src/renderer/state/useEditorSession.ts
  - id: openwiki-source-50f41d92dd610018f85692d8
    resource: repo://apps/desktop/src/renderer/state/useGraphLayout.ts
  - id: openwiki-source-87e5669496e1e215691f3e0c
    resource: repo://apps/desktop/src/renderer/state/useLiveModelBridge.ts
  - id: openwiki-source-034a304691f6c1f77f682d25
    resource: repo://apps/desktop/src/renderer/state/useMcpBridge.ts
  - id: openwiki-source-694f14a9d64dcf9f23bb8a3b
    resource: repo://apps/desktop/src/renderer/state/useSensorsState.ts
  - id: openwiki-source-5c9b3359cf58a8175a7e8c84
    resource: repo://apps/desktop/src/renderer/state/useWorkspaceLayoutState.ts
  - id: openwiki-source-55662d405492cfd3a6e7e1bd
    resource: repo://libs/desktop/contracts/src/delivery.ts
  - id: openwiki-source-dbcb6fd8115f60f51fbc6d88
    resource: repo://libs/desktop/feature-agent/src/state/useAgentConversation.ts
  - id: openwiki-source-e76f132cfdac831754099f43
    resource: repo://libs/desktop/feature-agent/src/state/useTurnCheckpoints.ts
  - id: openwiki-source-32df59b611c02b85d275991a
    resource: repo://libs/desktop/feature-delivery/src/state/useDeliveryHub.ts
  - id: openwiki-source-245f4a200cbde2a0d89ec4b6
    resource: repo://libs/desktop/feature-story/src/state/useStoryPlayback.ts
  - id: openwiki-source-b204e8e3f9acde657a4f110f
    resource: repo://libs/desktop/services/src/desktopMcpSession.ts
  - id: openwiki-source-582687140a7ffcc45796a4a5
    resource: repo://libs/desktop/services/src/mcpBridgeRuntime.ts
  - id: openwiki-source-f914c929c674a53cdbb8b53c
    resource: repo://libs/desktop/services/src/mcpRequestHandler.ts
  - id: openwiki-source-29536c90f762c67d4e41b9c9
    resource: repo://libs/desktop/testing/src/desktopApi.ts
  - id: openwiki-source-9562cc245051b15bca4909e4
    resource: repo://libs/evidence-mcp/src/runtime/inProcessMcpSession.ts
  - id: openwiki-source-8bff1d28b6f6217237be826f
    resource: repo://libs/evidence-model-session/src/session/createModelSession.ts
generated: { by: "pi", at: "2026-12-14T00:42:48.498Z" }
---

# Renderer session, layout and live synchronization

Each editor constructs one `ModelSession`; canvas, ledger, story playback and delivery share the document and history rather than maintaining editable copies. `useGraphLayout` computes geometry from the graph, with an empty fallback and error if layout fails. Selection and playback are separate from geometry. Canvas navigation checks whether the current scope hides the target.

## Persistence and revisioned IPC

Model edits increment the persistence revision under a `persistenceId`. A layout effect subscribes before paint and cleans up both session and persistence listeners. Only reload is excluded from document-change submissions, so streamed writes can reach disk before the turn ends. An external conflict requires explicit reload and protects unpersisted revisions. Reload refuses a locked or already loading session, requests `discard-pending`, resets the persistence binding and skips replacement for identical content. The opened document is also the comparison baseline for live delivery and the agent bridge; saving does not redefine it.

The live bridge allocates an `editorId` and publishes advancing document revisions, not duplicate snapshots for pure selection or replay. It waits for the current revision to be published before prompting or settling a write. The main mirror rejects foreign models, ignores non-increasing revisions, preserves its baseline and clears outdated reports. Host writes check the active revision, advance it only for a real transaction and leave the transaction committed even when strict diagnostics report issues.

The renderer filters pushes by root and editor, deduplicates by revision and replays contiguous same-turn batches via `applyCommittedTurn`. A missing revision can arrive later; an unresolved gap at settlement or an incompatible base faults the bridge. Atomic review ignores pushes and uses only the settled prompt response. Ordinary batches share a checkpoint that can be reverted while its after document is current. Undo, checkpoint retraction and same-path replacement can attribute feedback to the original AI turn.

## Renderer services

The MCP renderer answers crop measurements and staged write tickets, not ordinary model reads. Screenshot geometry intersects the visible viewport with the stage or requested target; unusable rectangles yield null and the main process restores decorations after capture. `useDeliveryHub` debounces read-only preview at 150 ms, ignores outdated responses and compares the current document to the opening baseline. Diagnostics prefer a report for the live revision and fall back to the current saved artifact report; loading and errors suppress markers. The sensors hook reads the cache and subscribes by workspace, and checks the canvas only on explicit refresh.

The conversation hook resets on workspace changes and merges streamed events with the final response. Story feature playback drives the editor's What-If and focus coordination. Layout state controls visibility and widths of the navigator and companion graph. The command registry reflects available handlers and shortcuts. `installDesktopApi` supplies scripted IPC and event subscriptions to renderer tests without a real Electron host.

See [desktop lifecycle](./app-shell.md), [canvas and inspector](./canvas-and-inspector.md), [patch review](./ingestion-and-patch-review.md) and [model sessions](../model/commands-and-session.md).
