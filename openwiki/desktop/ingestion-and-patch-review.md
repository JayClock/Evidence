---
type: workflow
title: Drafting from source and reviewing turn checkpoints
description: How business notes become a local draft, how committed writes reach the editor during the turn, and how to review and restore checkpoints.
tags: [desktop, source-material, agent, patch-review, model-session]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-14T00:42:48.498Z
sources:
  - id: openwiki-source-7bb156d03ddba2cff4399f8b
    resource: repo://apps/desktop/src/main/projectIpc.ts
  - id: openwiki-source-96631daa0b2c8e332a97ecb3
    resource: repo://apps/desktop/src/main/windows.ts
  - id: openwiki-source-08ec61c40ad8c1a2b1279cfa
    resource: repo://apps/desktop/src/renderer/components/dashboard/DashboardAiComposer.tsx
  - id: openwiki-source-a9bdf22c9563ac1294a425b3
    resource: repo://apps/desktop/src/renderer/components/dashboard/readIngestionFile.spec.ts
  - id: openwiki-source-7609a37bde83840741f3777d
    resource: repo://apps/desktop/src/renderer/components/dashboard/readIngestionFile.ts
  - id: openwiki-source-76a04847cc01174ce4da911c
    resource: repo://apps/desktop/src/renderer/screens/DashboardScreen.spec.tsx
  - id: openwiki-source-f5a1802f1c371736e540dfbd
    resource: repo://apps/desktop/src/renderer/screens/editor/EditorAiComposer.tsx
  - id: openwiki-source-119225238141237a7ade4a1f
    resource: repo://apps/desktop/src/renderer/screens/editor/useEditorModeling.ts
  - id: openwiki-source-0b7892a5f0d44bbaaa6bd71c
    resource: repo://apps/desktop/src/renderer/screens/EditorModeling.integration.spec.tsx
  - id: openwiki-source-87e5669496e1e215691f3e0c
    resource: repo://apps/desktop/src/renderer/state/useLiveModelBridge.ts
  - id: openwiki-source-e76f132cfdac831754099f43
    resource: repo://libs/desktop/feature-agent/src/state/useTurnCheckpoints.ts
  - id: openwiki-source-f8003381a11b670e15d29c4c
    resource: repo://libs/evidence-agent/src/prompts/workflow.ts
  - id: openwiki-source-8bff1d28b6f6217237be826f
    resource: repo://libs/evidence-model-session/src/session/createModelSession.ts
generated: { by: "pi", at: "2026-12-14T00:42:48.498Z" }
---

# Drafting from source and reviewing turn checkpoints

The dashboard composer accepts pasted text, presets, or local files. It loads UTF-8 text and extracts the Word body from `.docx` locally, without creating a workspace at file-selection time. Submission calls `startDraft` with the text and `startAiDraft` flag. The editor consumes the handoff once. With automatic drafting disabled it opens the composer without sending, even when AI is configured. Automatic submission waits for readiness and checks that the user has not replaced the original text.

Business intent normally produces a reviewable mainline on the first turn. Agreements supply parties, amounts, deadlines and remedies. Blueprint stages and handoffs suggest stories, but a supporting system is not itself evidence. The agent records inferred terms as assumptions with alternatives and supplies example times, values and narration. An explicit request to discuss first or stay read-only takes precedence.

## Commit, review and restore

Main checks the owner revision before committing. `useLiveModelBridge` queues pushed and returned transactions by revision and replays consecutive writes for one turn through `ModelSession.applyCommittedTurn`. A failed prompt can still return committed writes. The editor persists changes during the turn; continuing batches extend the same undo checkpoint while it remains the history tip.

`useEditorModeling` compares checkpoint snapshots and maps affected nodes and edges to the turn. Once the agent stops, the editor prefers a newly created Journey over a new primary Story when opening review. Review comments go back to the agent as a batch, not as a second approval of already applied writes.

`useTurnCheckpoints` permits reverting the latest turn only while its after document is still current. Revert targets the before snapshot; restoring a selected checkpoint targets its after snapshot. Either action creates a new history entry. A write lock, missing checkpoint or identical document prevents the operation.

Focused tests cover the dashboard file picker and drop, presets, Word extraction, one-time source handoff, batched comments, Journey precedence and single-checkpoint undo during streamed persistence. See [workspace surfaces](./workspace-surfaces.md), [agent harness](../agents/pi-harness.md) and [model sessions](../model/commands-and-session.md).
