---
title: Replay Stories & Run What-If Breach Simulations
description: Author narrated domain stories with business clocks, inspect cross-contract plays_role playback on canvas, and evaluate What-If breach hypotheses.
docType: how-to
nxProjects:
  - evidence-model-core
  - evidence-fulfillment
nxTargets:
  - evidence-model-core:test
  - evidence-fulfillment:test
covers:
  - libs/evidence-model-core/src/trace/storyResolver.ts
  - libs/evidence-fulfillment/src/whatIf/whatIfTriggers.ts
---

# Replay Stories & Run What-If Breach Simulations

<script setup>
import { withBase } from 'vitepress'
</script>

Domain stories turn a static model into a step-by-step timeline. Inside the desktop workbench, you can author FM-compliant stories, replay primary flows offline, inspect cross-contract `plays_role` collaborations, and trigger **What-If breach simulations** at any fulfillment request.

## Story Authoring Rules Under FM

When authoring or refining `stories/*.json` (see [Domain Storytelling & Fulfillment Modeling in Practice](../concepts/domain-storytelling-and-fm)):

- Declare existing domain resources in `fixtures`. `pathParameters` can bind their IDs from the seed values. Steps begin with cross-role evidence such as an RFP, a standalone proposal or a contract.
- **Keep steps crisp and grounded**: `activity` is a concise verb, `workObjectRef` points to concrete evidence (never split `plays_role` into virtual steps), and `narration` uses 2–3 sentences of pure business prose grounded in `values` and `basedOn` without leaking UUIDs or JSON keys.
- Set `primaryContextRef` to the governing contract and use `prerequisites` to identify earlier stories and optional cutoffs. Give repeated instances distinct aliases. Start breach handling at `forkedFrom` and continue through closure.
- Acceptance derives HTTP rejections. Declare CEL eligibility or numeric boundary cases in the relevant rule's `counterexamples`.

## Replay Flows & Inspect `plays_role` Collaborations

1. Open a workspace (such as `examples/freight-dispatch` or `examples/video-vip-membership`) and press `Cmd/Ctrl+3` to open **Business Flows**.
2. Choose a flow and click **Play Simulation** (with adjustable playback speed), or click any numbered step to jump directly to it.
3. **Review Narration & Provenance**:
   - The right-hand story pane displays each step's recorded `narration` (falling back to facts assembled from the model) along with expandable server-computed and carried-over field provenance.
   - For models using `plays_role` (such as `examples/video-vip-membership`), headers render both contextual roles and shared parties (`个人会员（订阅用户） → 会员服务商（视频服务商）`), confirmation badges annotate played evidence roles (`扮演：充值确认`), and the canvas highlights the exact causal `party_link` and `roleify_link` edges per cycle without fabricating extra virtual steps.
4. **Camera Control**: Dragging the canvas hands camera control to you; click **Resume Follow** in the top banner to re-attach, or click the step counter to reset to the full flow view.

::: info Offline CLI Inspection
Run `pnpm evidence story --workspace examples/freight-dispatch --flow late-settlement` (supporting `--format markdown|json|text` and `--export` to refresh `.evidence/stories/story.*`).
:::

## Run What-If Breach Simulations

Open `examples/freight-dispatch`, play `on-time-settlement` to step 8 (**Unloading Request**), or click **Simulate This Step** in the playback banner.

The **What if this step fails to happen as agreed?** panel displays only the hypotheses grounded in your model's rules:

| Hypothesis                      | Modeled Condition                                                 |
| ------------------------------- | ----------------------------------------------------------------- |
| **Overdue Non-Delivery**        | Deadline passed with no matching confirmation receipt issued.     |
| **Late Confirmation**           | Confirmation occurred after the allowed time window.              |
| **Quantity / Amount Shortfall** | Delivered count or paid amount fell below the required threshold. |
| **Failed Outcome**              | Recorded result failed the completion predicate.                  |
| **Missing Supporting Evidence** | Required reference evidence was missing or unlinked.              |

1. **Spot Frozen Downstream Steps**: Selecting **Late Confirmation** highlights which downstream steps lose their causal basis and freeze.
2. **Replay Modeled Remedies**: Click **Play Branch** on a recorded remedy to jump straight into `late-settlement` — comparing 8 hours early (`85,000` invoice, `0` penalty) against 26 hours late (`5,000` deducted across two 24-hour intervals, `80,000` invoice).
3. **Co-Author a New Branch with AI**: Select a hypothesis and click **Continue Breach Branch with AI** (or prompt directly from the request for unmodeled cancellations), specifying who takes over, which compensation document is issued, and what downstream steps stop. Keep with `Cmd/Ctrl+Enter` or revert with `Cmd/Ctrl+Backspace`.
4. **Return to Normal Flow**: Click the active hypothesis again or click **Resume Normal Flow**.

### Three Guardrails for What-If Breach Discovery

- **Retry, cancellation, or manual handoff ≠ compensation**: Use `record_breach_outcome` only for a genuine new compensating obligation. If no confirmation record is known, add only the request and breach edge. Undecided options like "retry or stop auto-renewal" remain open clarification items.
- **Separate overdue non-delivery from late confirmation**: `missing_confirmation` (`on_deadline`) establishes only that no confirmation arrived by the deadline—never invent penalty totals without actual late confirmation data; `late_confirmation` (`on_emit`) computes deductions from the actual confirmation timestamp and values.
- **Never fabricate CEL for unmodeled business calendars**: When terms specify "three business days" without a modeled calendar or start event, retain the business condition for clarification instead of converting it to `72h`.

### Bridge to Delivery Center: Flow-by-Flow API Review

Press `Alt+D` to open the **Delivery Center** and jump from the candidate checklist into **Flow Review** to inspect how each story step maps to its OpenAPI route, stripped derived inputs, and `403` / `409` / `422` / `502` / `503` acceptance examples.

## Walkthrough · Simulating Late Delivery from Unloading

<div class="ev-media-frame">
  <video controls playsinline loading="lazy" preload="none" width="1360" height="880" aria-label="Simulating late delivery from unloading request" :poster="withBase('/media/story-whatif.jpg')" :src="withBase('/media/story-whatif.mp4')"></video>
</div>

> At step 8, the operator selects late delivery, checks which downstream steps are blocked, and asks the assistant to draft a reinspection request and receipt. The recording ends with the proposed changes ready for review. Model response times have been shortened in the recording.
