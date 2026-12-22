---
title: Review Stories & Run What-If Breach Simulations
description: Author narrated domain stories with business clocks, inspect cross-contract plays_role collaboration on the canvas, and evaluate What-If breach hypotheses.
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

# Review Stories & Run What-If Breach Simulations

<script setup>
import DemoFilm from '../../.vitepress/theme/DemoFilm.vue'
</script>

Domain stories turn a static model into a step-by-step timeline. Inside the desktop workbench, you can author FM-compliant stories, review primary flows offline, inspect cross-contract `plays_role` collaborations, and trigger **What-If breach simulations** at any fulfillment request.

## Story Authoring Rules Under FM

- Set `primaryContextRef` to the story’s single contract or pre-contract context. Start with the first cross-role document and declare existing domain resources in `fixtures`. Use `pathParameters` to reference fixture IDs.
- Give each step a concise verb in `activity`. Set `workObjectRef` to its document or local `role.evidence` slot. Base `narration` on `values` and `basedOn`, and use neutral wording for steps that can be replayed with different aliases.
- Use `prerequisites` for completed work and give repeated instances distinct aliases, such as `sub1#paid-1`. In-contract exceptions start at `forkedFrom`; cross-contract recovery uses a separate story referencing the upstream evidence.
- Add one `prerequisiteBindings` entry per instance in the journey. In the monthly royalty example, `targetRef: "sub2"` selects the second reader. Inside `instanceOverrides`, set `label` to name the reader and `timeShift: "+P2D"` to move the subscription and delegated debit two days later. Key `steps` by provider step ID to set an absolute `asOf` or free input `values`. Keep effective times consistent with dependencies and fork boundaries. Acceptance recomputes CEL-derived fields for the rehearsal.
- For in-flight delegation, put a local `role.evidence` slot in the caller. In the provider story, declare its `inputs`. In `journeys/*.json`, set `rootStoryId` and use `roleBindings` to bind each slot to `providerStoryId`, `returnStepId`, and `inputBindings`. The return document must `plays_role` the slot. To switch channels, specify `targetRef` and `providerStoryId` in `prerequisiteBindings`.
- Acceptance derives HTTP rejections. Declare CEL eligibility or numeric boundary cases in the relevant rule’s `counterexamples`.

## Review a story or journey

Download the workspaces from the [example index](../guide/examples) or run `pnpm examples:fetch` from the Evidence root to use the paths below.

1. Open a workspace like `examples/column-subscription` and press `Cmd/Ctrl+3` to open **Business Flows**. The canvas flow menu prefixes assembled flows with Journey.
2. Select a journey in the left navigation. The central story groups steps into acts and uses aliases to distinguish repeated instances. In a single story, expand **Previously completed steps** to review prerequisite documents.
3. Select a step to expand its narration, document, and computed or carried-over fields in place. Use **Previous** and **Next** in the companion diagram to move between steps, and use its breadcrumbs to return to the origin of a delegated call. After dragging the diagram, click **Resume Follow**.

::: info Offline CLI Inspection
Run `pnpm evidence story --workspace examples/freight-dispatch --flow late-settlement` (supporting `--format markdown|json|text` and `--export` to refresh `.evidence/stories/story.*`).
:::

## Run What-If Breach Simulations

Open `examples/freight-dispatch` and select step 8 (**Unloading Request**) in `on-time-settlement`.

Expand **What if this step breaches the agreement or times out?** at the bottom of the step. The choices come from the fulfillment conditions in the current model.

| Hypothesis                      | Modeled Condition                                                 |
| ------------------------------- | ----------------------------------------------------------------- |
| **Overdue Non-Delivery**        | Deadline passed with no matching confirmation receipt issued.     |
| **Late Confirmation**           | Confirmation occurred after the allowed time window.              |
| **Quantity / Amount Shortfall** | Delivered count or paid amount fell below the required threshold. |
| **Failed Outcome**              | Recorded result failed the completion predicate.                  |
| **Missing Supporting Evidence** | Required reference evidence was missing or unlinked.              |

1. **Spot Frozen Downstream Steps**: Selecting **Late Confirmation** highlights which downstream steps lose their causal basis and freeze.
2. **View modeled remedies**: Click **View Branch** on a recorded remedy to jump straight into `late-settlement` — comparing 8 hours early (`85,000` invoice, `0` penalty) against 26 hours late (`5,000` deducted across two 24-hour intervals, `80,000` invoice).
3. **Co-Author a New Branch with AI**: Select a hypothesis and click **Continue Breach Branch with AI** (or prompt directly from the request for unmodeled cancellations), specifying who takes over, which compensation document is issued, and what downstream steps stop. The authored branch applies when the turn settles and can be reverted from the checkpoint summary.
4. **Return to Normal Flow**: Click the active hypothesis again or click **Resume Normal Flow**.

### Three Guardrails for What-If Breach Discovery

- **Retry, cancellation, or manual handoff ≠ compensation**: Use `grow_fulfillment` only for a genuine new compensating obligation. If no confirmation record is known, add only the request and breach edge. Undecided options like "retry or stop auto-renewal" remain open clarification items.
- **Separate overdue non-delivery from late confirmation**: `missing_confirmation` (`on_deadline`) establishes only that no confirmation arrived by the deadline—never invent penalty totals without actual late confirmation data; `late_confirmation` (`on_emit`) computes deductions from the actual confirmation timestamp and values.
- **Never fabricate CEL for unmodeled business calendars**: When terms specify "three business days" without a modeled calendar or start event, retain the business condition for clarification instead of converting it to `72h`.

### Bridge to Delivery Center: Flow-by-Flow API Review

Press `Alt+D` to open the **Delivery Center** and jump from the story browser into **Flow Review** to inspect how each story step maps to its OpenAPI route, stripped derived inputs, and `403` / `409` / `422` / `502` / `503` acceptance examples.

Choose a read story and a GET to review its readers. Removing a reader adds a 403 test and saves the story as `authored`. Keep at least one reader. Open the Bruno preview to inspect the copied prerequisites. The gap list shows operations on active entities. Select an operation there to ask AI for a story.

## Compare late payments and late deliveries

<DemoFilm scene="story-whatif" title="What if payment confirmation arrives late?">
  The third-party payment window closes 24 hours after billing. A late confirmation interrupts steps 3, 8, 9 and 10, including the request for access. Restore the normal flow to check the original receipt. This offline replay leaves the prepaid plan’s HTTP 409 case untested.
</DemoFilm>

<span id="walkthrough-·-simulating-late-delivery-from-unloading"></span>

<DemoFilm scene="freight" title="Why does a 26-hour delay reduce freight from ¥850 to ¥800?">
  After the shipper signs, the delivery receipt triggers two daily deductions of ¥25. Both the payment and the invoice are ¥800. The scoped HTTP check targets the local settlement service, with doubles for waybills and matching. It covers signed deliveries only.
</DemoFilm>
