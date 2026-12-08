---
type: workflow
title: Source ingestion and in-conversation patch review
description: Starting a blank workspace from source text and reviewing, keeping or retracting a committed modeling turn.
tags: [desktop, ingestion, agent, patch-review, model-session]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-08T11:13:44.479Z
sources:
  - id: openwiki-source-96631daa0b2c8e332a97ecb3
    resource: repo://apps/desktop/src/main/windows.ts
  - id: openwiki-source-e7883d7e0923e51ae8b6bf50
    resource: repo://apps/desktop/src/preload/index.ts
  - id: openwiki-source-119225238141237a7ade4a1f
    resource: repo://apps/desktop/src/renderer/screens/editor/useEditorModeling.ts
  - id: openwiki-source-74158507676a0014907d29c4
    resource: repo://apps/desktop/src/renderer/screens/EditorScreen.spec.tsx
  - id: openwiki-source-87e5669496e1e215691f3e0c
    resource: repo://apps/desktop/src/renderer/state/useLiveModelBridge.ts
  - id: openwiki-source-af477b8a3e3d3695b6300a12
    resource: repo://libs/desktop/feature-agent/src/state/usePatchReview.spec.tsx
  - id: openwiki-source-0c662531e68a2db936eccc7f
    resource: repo://libs/desktop/feature-agent/src/state/usePatchReview.ts
  - id: openwiki-source-437dc6cc14c5a81494635153
    resource: repo://libs/desktop/feature-ingestion/src/IngestDraftModal.spec.tsx
  - id: openwiki-source-4118fb8b792cfa64e27f061d
    resource: repo://libs/desktop/feature-ingestion/src/IngestDraftModal.tsx
  - id: openwiki-source-a8401c74bdabce3583ee0faa
    resource: repo://libs/evidence-ingestion/src/blueprintParser.ts
  - id: openwiki-source-77a6892a2470b8429822dcb4
    resource: repo://libs/evidence-ingestion/src/index.ts
  - id: openwiki-source-aac6631a251b846350b2d550
    resource: repo://libs/evidence-mcp/src/server/toolset.ts
  - id: openwiki-source-8bff1d28b6f6217237be826f
    resource: repo://libs/evidence-model-session/src/session/createModelSession.ts
generated: { by: "pi", at: "2026-12-08T11:13:44.479Z" }
---

# Source ingestion and in-conversation patch review

Desktop import accepts pasted or locally loaded text. It requires non-blank content, keeps it if directory selection is cancelled, and creates a blank workspace once. If opening the new editor fails, the user can retry with the same content without scaffolding again. The editor consumes a one-time `initialPrompt`. A ready empty canvas can start a draft; a nonempty canvas keeps the text for review instead of silently replacing its model. There is no separate desktop compile IPC. The ingestion library exposes standalone contract-clause annotation and service-blueprint parsing, which MCP also presents as read-only helpers.

## Permission, commit and review

Tool permission precedes model mutation; the patch review follows it. Main validates and commits against the owner revision, producing a transaction only for a net change. The renderer merges pushed transactions and prompt results by revision and applies them through `ModelSession.applyCommittedTransaction`, staging a whole turn for review. It can replay already committed writes even if the turn later fails.

`usePatchReview` compares the turn's before and after documents for nodes, edges and contexts. It projects changed targets and removal locations, provides a business change summary, and reports drift against authored story steps. The review is shown in the same conversation. Pending changes are not equivalent to accepted or persisted model facts.

The user can keep or retract a pending turn only while the model is unlocked and still matches its after snapshot. Keeping records the entire turn in normal undo history. Retraction restores the before snapshot, rather than consuming a normal undo entry while the turn remains pending. Running turns and permission prompts take precedence over modeling review shortcuts.

Focused tests cover file and clipboard-equivalent import, cancellation, retry, diff and story drift display, keep/retract, and shortcut priority. See [workspace surfaces](./workspace-surfaces.md), [agent harness](../agents/pi-harness.md) and [model sessions](../model/commands-and-session.md).
