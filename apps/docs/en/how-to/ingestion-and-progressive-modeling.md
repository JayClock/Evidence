---
title: Draft stories and journeys from business material
description: Draft from business material, review assumptions and dispute evidence, and inspect the live contract and acceptance suite.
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

The conversation shows the current modeling action and any recorded rationale. Expand **建模过程** for the decisions in this turn or **技术详情** for tool calls. After collapsing the conversation, click the summary above the input to return. Choose **去审阅** to inspect an open question without accepting it.

A saved change has not necessarily passed checks. An offline replay applies only to stories completed in that revision, not to live HTTP acceptance. **业务状态变化** compares observed values for the same field on the same business object across a step. It is not a diff of edits to the model.

## Review the first draft in the script view

A business description is enough to start. The assistant models the mainline with roles and records, then composes a Journey when multiple stages or parties hand work off to one another. Simulated dates, amounts, and other values make the steps concrete. Narration explains who acted, what record they produced, and how it connects to earlier steps. Ask to discuss before making edits for a read-only turn.

Open a story in the left rail. Journeys group steps by act. Select a receipt value to inspect its source. Press `Shift+D` to see the raw value, field source and applicable rules in the same step. Use the controls by the story title to rehearse the steps in order.

- **Disputes** pair a claim with the rehearsal evidence. Check the amount or time against the referenced receipt. If evidence is missing, review the gap and authorize a follow-up before accepting the new evidence.
- **Story tools** let you compare two examples, explore exceptions and inspect the lifecycle of the current domain.

Press `Cmd/Ctrl+L` and use **选择讨论对象** to switch between the current receipt, a field, a pending assumption or a dispute. Switching subjects invalidates the previous proposal. Use **最近对话** to return to the original step and resume its draft. Unsent drafts last only for the current workspace session.

When the input is empty, you may see up to three suggested questions based on the fields, rules and other details of the current step. Each answer can replace these questions or clear the row.

Selecting a question sends it immediately and turns on **只读提问** for that receipt. Asking how much five items would cost leaves the actual quantity unchanged. Typed questions stay read-only until you turn this mode off. Open **建模操作** to complete a model or rehearse another example. Review revisions still require separate confirmation.

When Evidence can verify a cited receipt or field against the current revision, select the citation to jump to that step. You can also open the contract (**查看契约**) or delivery checks (**交付检查**) from the answer.

Use **编辑问题** to revise a question, then send it again when ready. Choose **恢复原草稿** to retrieve any text you had typed before editing. If the system blocks clipboard access, copy the selected answer manually.

## Review assumptions before release

Open an assumption from the inbox. Choose **沿用当前口径** to accept it locally. To change the terms, choose **补充意图** and describe the conditions. Check the assistant’s proposal and example values before confirming a revision. If a condition is unclear, continue the discussion. You can stop or reject the proposal.

In the story checklist, select the assumptions you have verified and confirm that selection. Disputes require individual review. Open the history to revisit a decision. OpenAPI and Bruno generation can continue with pending assumptions. Strict checks and release gates require all assumptions to be resolved.

The Delivery button shows real modeling blockers or the current flow’s ready-step count. Use the pending count in the top bar to jump to the next assumption, or open an assumption or dispute from the left inbox. Press `Shift+D` to inspect contract details and negative cases. Ready steps appear in the OpenAPI rehearsal examples and Bruno collection.

## Revise, inspect changes, and restore a checkpoint

- Add a comment to a step or select a receipt field to attach a precise comment. You can also send a single field revision immediately.
- Submit the collected comments to revise the relevant records, rules, values, and narration in one turn.
- Ordinary modeling edits apply when the turn settles. View story changes to see added and removed steps and old and new values. Revert the turn or choose an earlier checkpoint from history. The restore itself can be undone with `Cmd/Ctrl+Z`.

When the draft is ready, use **Save to Local Project…** in the editor header and choose a directory or code repository. Choose another directory if it already contains an Evidence workspace. Use the engineering lens (`Shift+D`) and Delivery Center for modeling gaps, CEL, API contracts, and negative cases such as 422 or 409 responses.

Try the three sample inputs in separate drafts. [Ingestion playground](https://github.com/evidence-modeling/example-ingestion-playground)
