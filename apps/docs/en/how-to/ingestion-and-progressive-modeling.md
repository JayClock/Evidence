---
title: Draft stories and journeys from business material
description: Draft from notes, contracts, and service blueprints, then review the script and restore checkpoints.
docType: how-to
nxProjects:
  - evidence-agent
  - desktop
nxTargets:
  - evidence-agent:test
  - desktop:test
covers:
  - libs/evidence-agent/src/prompts/workflow.ts
  - apps/desktop/src/renderer/components/dashboard/DashboardAiComposer.tsx
---

# Draft stories and journeys from business material

Paste a rough description, contract clauses, or a service blueprint on the Evidence Modeling home screen. You can also drop a Markdown, TXT, or DOCX file. Start AI Drafting opens a local draft workspace and begins modeling. With no assistant configured, Open Draft brings the source into the editor to send after setup.

## Review the first draft in the script view

A business description is enough to start. The assistant models the mainline with roles and records, then composes a Journey when multiple stages or parties hand work off to one another. Simulated dates, amounts, and other values make the steps concrete. Narration explains who acted, what record they produced, and how it connects to earlier steps. Ask to discuss before making edits for a read-only turn.

The script view shows the full sequence and the acts in a Journey. Scroll to highlight the current receipt on the canvas. Open a step or switch to playback for in-depth inspection. The scenario suggestions at the end can draft branches such as expiry, installments, or refusal. Use What-If from a step to explore existing facts and rules.

## Revise, inspect changes, and restore a checkpoint

- Add a comment to a step or select a receipt field to attach a precise comment. You can also send a single field revision immediately.
- Submit the collected comments to revise the relevant records, rules, values, and narration in one turn.
- AI changes apply when the turn settles. View story changes to see added and removed steps and old and new values. Revert the turn or choose an earlier checkpoint from history. The restore itself can be undone with `Cmd/Ctrl+Z`.

When the draft is ready, use **Save to Local Project…** in the editor header and choose a directory or code repository. Choose another directory if it already contains an Evidence workspace. Use the engineering lens (`Shift+D`) and Delivery Center for modeling gaps, CEL, API contracts, and negative cases such as 422 or 409 responses.

Try the three sample inputs in separate drafts. [Ingestion playground](https://github.com/JayClock/Evidence/tree/main/examples/workflows/ingestion-playground)
