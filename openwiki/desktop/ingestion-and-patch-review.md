---
type: workflow
title: Drafting from source and in-conversation patch review
description: Starting a blank workspace from source text and reviewing, keeping or retracting a committed modeling turn.
tags: [desktop, source-material, agent, patch-review, model-session]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-10T08:33:29.738Z
sources:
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
  - id: openwiki-source-8e402d467433b1e5f7f64178
    resource: repo://apps/desktop/src/renderer/screens/editor/EditorCanvasStage.tsx
  - id: openwiki-source-119225238141237a7ade4a1f
    resource: repo://apps/desktop/src/renderer/screens/editor/useEditorModeling.ts
  - id: openwiki-source-0b7892a5f0d44bbaaa6bd71c
    resource: repo://apps/desktop/src/renderer/screens/EditorModeling.integration.spec.tsx
  - id: openwiki-source-74158507676a0014907d29c4
    resource: repo://apps/desktop/src/renderer/screens/EditorScreen.spec.tsx
  - id: openwiki-source-87e5669496e1e215691f3e0c
    resource: repo://apps/desktop/src/renderer/state/useLiveModelBridge.ts
  - id: openwiki-source-0c662531e68a2db936eccc7f
    resource: repo://libs/desktop/feature-agent/src/state/usePatchReview.ts
  - id: openwiki-source-f8003381a11b670e15d29c4c
    resource: repo://libs/evidence-agent/src/prompts/workflow.ts
  - id: openwiki-source-8bff1d28b6f6217237be826f
    resource: repo://libs/evidence-model-session/src/session/createModelSession.ts
generated: { by: "pi", at: "2026-12-10T08:33:29.738Z" }
---

# Drafting from source and in-conversation patch review

The dashboard composer accepts pasted text, presets, or local files. It loads UTF-8 text and extracts the Word body from `.docx` locally, without creating a workspace at file-selection time. Submission requires non-blank text and creates a blank workspace once; if opening the editor fails, retry reuses that workspace. The editor consumes the text once as `initialPrompt`. A source-only handoff stays unsent even with AI configured. Automatic drafting requires a ready, empty canvas; a nonempty canvas leaves the text for review.

The agent reads the material itself and drafts the story in conversation. For agreements it sets aside legal boilerplate and distinguishes fulfillment actions from calculation rules. For a blueprint it uses the agreement row to separate negotiation from execution, maps job titles to contract roles, and does not turn supporting systems into evidence. Only facts the user confirms go into the model through typed operators.

## Permission, commit and review

Tool permission precedes model mutation; the patch review follows it. Main validates and commits against the owner revision, producing a transaction only for a net change. The renderer merges pushed transactions and prompt results by revision and applies them through `ModelSession.applyCommittedTransaction`, staging a whole turn for review. It can replay already committed writes even if the turn later fails.

`usePatchReview` compares the turn's before and after documents for nodes, edges and contexts. It projects changed targets and removal locations, provides a business change summary, and reports drift against authored story steps. The review is shown in the same conversation. Pending changes are not equivalent to accepted or persisted model facts.

The user can keep or retract a pending turn only while the model is unlocked and still matches its after snapshot. Keeping records the entire turn in normal undo history. Retraction restores the before snapshot, rather than consuming a normal undo entry while the turn remains pending. Running turns and permission prompts take precedence over modeling review shortcuts.

Focused tests cover the dashboard file picker and drop, presets, Word extraction, one-time source handoff, diff and story drift display, keep/retract, and shortcut priority. See [workspace surfaces](./workspace-surfaces.md), [agent harness](../agents/pi-harness.md) and [model sessions](../model/commands-and-session.md).
