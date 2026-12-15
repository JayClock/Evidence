---
title: Draft stories and journeys from business material
description: Draft from business material, review assumptions and dispute evidence, and validate the approved contract prefix.
docType: how-to
nxProjects:
  - evidence-agent
  - desktop
nxTargets:
  - evidence-agent:test
  - desktop:test
covers:
  - libs/evidence-agent/src/prompts/l1-story-drafting.ts
  - apps/desktop/src/renderer/components/dashboard/DashboardAiComposer.tsx
---

# Draft stories and journeys from business material

Paste a rough description, contract clauses, or a service blueprint on the Evidence Modeling home screen. You can also drop a Markdown, TXT, or DOCX file. Start AI Drafting opens a local draft workspace and begins modeling. With no assistant configured, Open Draft brings the source into the editor to send after setup.

## Review the first draft in the script view

A business description is enough to start. The assistant models the mainline with roles and records, then composes a Journey when multiple stages or parties hand work off to one another. Simulated dates, amounts, and other values make the steps concrete. Narration explains who acted, what record they produced, and how it connects to earlier steps. Ask to discuss before making edits for a read-only turn.

Open the story review drawer. Journeys show their acts in order. Scrolling the script highlights the current record on the canvas.

- **Full script** shows the choice used in the draft, the reason for it, and alternatives with their business effects. Confirm the current choice locally, or select an alternative and ask the assistant to update the affected records, values, and narration. Open a value's provenance from the receipt.
- **Dispute evidence** shows a party’s claim alongside the rehearsal evidence in the associated step. Inspect each receipt, confirm the chain, or request help filling a gap from available facts.
- **Second example** lets you add a negotiation before signing or rehearse another way to fulfill the same obligation. Open the resulting short story on its own for review.

## Advance delivery as you make decisions

L1 business review checks bilateral responsibilities, request and confirmation pairs, core receipts, and causal order. An unresolved high-impact assumption stops acceptance at its first affected step. After you confirm a choice, the desktop checks the unlocked prefix in the background. A configured built-in model can complete the engineering details, and a successful L2 check makes that step ready for delivery. Editing an upstream decision puts the dependent steps back through validation.

The Delivery button shows blockers or the current flow’s ready-step count. The left inbox collects high-impact assumptions and unresolved disputes; the current story’s **Next** action goes straight to its next review card. Press `Shift+D` to inspect contract details and negative cases. Ready steps appear in the OpenAPI rehearsal examples and Bruno collection.

## Revise, inspect changes, and restore a checkpoint

- Add a comment to a step or select a receipt field to attach a precise comment. You can also send a single field revision immediately.
- Submit the collected comments to revise the relevant records, rules, values, and narration in one turn.
- AI changes apply when the turn settles. View story changes to see added and removed steps and old and new values. Revert the turn or choose an earlier checkpoint from history. The restore itself can be undone with `Cmd/Ctrl+Z`.

When the draft is ready, use **Save to Local Project…** in the editor header and choose a directory or code repository. Choose another directory if it already contains an Evidence workspace. Use the engineering lens (`Shift+D`) and Delivery Center for modeling gaps, CEL, API contracts, and negative cases such as 422 or 409 responses.

Try the three sample inputs in separate drafts. [Ingestion playground](https://github.com/JayClock/Evidence/tree/main/examples/workflows/ingestion-playground)
