---
type: architecture
title: Desktop host and project lifecycle
description: Electron window ownership, preload and IPC, workspace persistence, settings revision guards, and main-process composition.
tags: [desktop, electron, ipc, workspace, persistence]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-08T11:13:44.479Z
sources:
  - id: openwiki-source-28a71bf83b4a4fcde60bbcfd
    resource: repo://apps/desktop/src/main/agentIpcHandlers.spec.ts
  - id: openwiki-source-f85ce0e3a462797434d822a8
    resource: repo://apps/desktop/src/main/agentIpcHandlers.ts
  - id: openwiki-source-db59d33fa24fde2a30d85df7
    resource: repo://apps/desktop/src/main/ai/aiConfigIpc.ts
  - id: openwiki-source-bac6e4737fa193d3a8a82a82
    resource: repo://apps/desktop/src/main/ai/aiConfigService.ts
  - id: openwiki-source-c8d6c908e749a45544b1e625
    resource: repo://apps/desktop/src/main/deliveryIpc.ts
  - id: openwiki-source-bb96f2b9f3f707720d566e02
    resource: repo://apps/desktop/src/main/headless.ts
  - id: openwiki-source-5d33672c45ec58cd29dce507
    resource: repo://apps/desktop/src/main/main.ts
  - id: openwiki-source-7bb156d03ddba2cff4399f8b
    resource: repo://apps/desktop/src/main/projectIpc.ts
  - id: openwiki-source-c61f941f447e2e736df88948
    resource: repo://apps/desktop/src/main/settingsIpc.ts
  - id: openwiki-source-96631daa0b2c8e332a97ecb3
    resource: repo://apps/desktop/src/main/windows.ts
  - id: openwiki-source-e7883d7e0923e51ae8b6bf50
    resource: repo://apps/desktop/src/preload/index.ts
  - id: openwiki-source-6651f1ec072a303df17f1059
    resource: repo://apps/desktop/src/renderer/App.spec.tsx
  - id: openwiki-source-11fabacb6c2c8bcce85a2dd4
    resource: repo://apps/desktop/src/renderer/App.tsx
  - id: openwiki-source-8cf0a9a71aa931358b6f4ffc
    resource: repo://apps/desktop/src/renderer/components/dashboard/CreateProjectModal.tsx
  - id: openwiki-source-22956292b0951fa33ef92a77
    resource: repo://apps/desktop/src/renderer/screens/DashboardScreen.tsx
  - id: openwiki-source-f0f06a0981a7ca97c510b44d
    resource: repo://apps/desktop/src/renderer/state/useEditorSession.ts
  - id: openwiki-source-87e5669496e1e215691f3e0c
    resource: repo://apps/desktop/src/renderer/state/useLiveModelBridge.ts
  - id: openwiki-source-4118fb8b792cfa64e27f061d
    resource: repo://libs/desktop/feature-ingestion/src/IngestDraftModal.tsx
  - id: openwiki-source-328c614bffde722fa42535e8
    resource: repo://libs/desktop/services/src/artifactPipelineService.ts
  - id: openwiki-source-b204e8e3f9acde657a4f110f
    resource: repo://libs/desktop/services/src/desktopMcpSession.ts
  - id: openwiki-source-5c0b91be08c1cd34f15838eb
    resource: repo://libs/desktop/services/src/liveDeliveryPreview.ts
  - id: openwiki-source-77a8089435db7392f02644cd
    resource: repo://libs/desktop/services/src/livePersistence.ts
  - id: openwiki-source-622fb9bad05d230834febedc
    resource: repo://libs/desktop/services/src/localConfig.ts
  - id: openwiki-source-582687140a7ffcc45796a4a5
    resource: repo://libs/desktop/services/src/mcpBridgeRuntime.ts
  - id: openwiki-source-697d89ca37efe8b1eaf6801e
    resource: repo://libs/desktop/services/src/mcpIpcHandlers.ts
  - id: openwiki-source-2306dab465324d948cf1f035
    resource: repo://libs/desktop/services/src/projectEditorService.ts
  - id: openwiki-source-4630db4b2c1cbfd951073fb7
    resource: repo://libs/desktop/services/src/projectStoreService.ts
  - id: openwiki-source-0e09ba7550a18a4bf3d152e1
    resource: repo://libs/desktop/services/src/workspaceSettingsService.ts
  - id: openwiki-source-6972dec65b1da05da7edd643
    resource: repo://libs/evidence-delivery-pipeline/src/index.ts
  - id: openwiki-source-2c4cbeffd18cdc1b75d15ef4
    resource: repo://libs/evidence-model-io/src/adapters/diskAdapter.ts
  - id: openwiki-source-4fa503355d9f3a8084bea718
    resource: repo://libs/evidence-model-io/src/adapters/modelRoot.ts
  - id: openwiki-source-1bacf0f7c384fec7edb0effe
    resource: repo://libs/evidence-model-io/src/watchModelSource.ts
  - id: openwiki-source-e399a918ad3d695b7f506627
    resource: repo://libs/evidence-model-io/src/workspace.ts
generated: { by: "pi", at: "2026-12-08T11:13:44.479Z" }
---

# Desktop host and project lifecycle

The Electron main process owns filesystem and runtime services. The renderer owns the interactive `ModelSession`. Windows use context isolation and disable Node integration; the preload exposes only `window.evidenceAPI` through `contextBridge`. The typed groups are `aiConfig`, `settings`, `projects`, `story`, `agent`, `mcp` and `system`; subscriptions return cleanup callbacks. MCP renderer replies use a one-way send.

## Startup and windows

Main wires the project, story, AI configuration, delivery, settings and agent IPC, starts authenticated loopback MCP, and synchronizes client registration after the listener starts. A failed bridge logs an error but does not prevent the Dashboard from opening. On quit, pending persistence and artifact work are drained and the agent, story, configuration and bridge services are disposed. AI configuration changes reset active agent sessions; credentials are not exposed in the public settings view.

The Dashboard lists recent workspaces and templates, with explicit paths for opening an existing workspace or creating a new one. Windows are keyed by normalized real path, so reopening focuses the existing editor. The renderer route works in development and in the packaged protocol. Import creates a blank workspace first, forwards the original text as a one-time `initialPrompt`, and lets the agent draft on that canvas. The headless entry can instead run built-in Pi ACP or forward MCP stdio to the authenticated HTTP listener without opening an Electron window.

## Disk ownership and external edits

Project storage reads `.evidence/model` on open and returns the source digest, never treating cache contents as model sources. Scaffolding refuses an existing `.evidence` entry. Recent projects are separate local state, deduplicated by path and capped at 20; unreadable recents act as an empty list. The main-process persistence lane debounces by 400 ms, keeps the latest pending snapshot and serializes writes. The disk commit checks the expected digest, leaves byte-identical files alone and verifies the result; a conflicting source change is not silently overwritten.

The model watcher starts at an existing ancestor, filters managed files and batches events after writes stabilize. Its digest check ignores self-writes. A genuine external edit invalidates old artifacts and blocks overwriting until an explicit reload. Close releases the watcher and its timer. The artifact pipeline works only on verified persisted snapshots; live delivery preview is read-only and separate.

## Configuration and IPC ownership

Workspace settings are serialized per normalized root. The service checks the sender owns the workspace and compares its SHA-256 revision before validating and writing config; success requests regeneration from the persisted model. Local preferences are persisted independently and broadcast to all windows. Agent runtimes bind one owner to a normalized project and are disposed when the owner closes. Main commits and publishes agent transactions for revision-aware renderer replay. Global MCP calls use the first editor; ACP credentials scope calls to their owner. Bridge status is pushed to live windows and is also pullable.

Focused tests cover project creation and external changes, watcher filtering, serialized persistence, artifact staleness, IPC ownership and local preferences. See [renderer state](./renderer-state.md), [workspace surfaces](./workspace-surfaces.md), and [MCP integration](../agents/mcp-integration.md).
