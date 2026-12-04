# Replay Stories & Run What-If Breach Simulations

<script setup>
import { withBase } from 'vitepress'
</script>

Domain stories turn a static model into a step-by-step timeline. Inside the desktop workbench, you can replay primary flows offline, inspect cross-contract `plays_role` collaborations, and trigger **What-If breach simulations** at any fulfillment request.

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

## Walkthrough · Simulating Late Delivery from Unloading

<div class="ev-media-frame">
  <video controls playsinline loading="lazy" preload="none" width="1360" height="880" aria-label="Simulating late delivery from unloading request" :poster="withBase('/media/story-whatif.jpg')" :src="withBase('/media/story-whatif.mp4')"></video>
</div>

> At step 8, the operator selects late delivery, checks which downstream steps are blocked, and asks the assistant to draft a reinspection request and receipt. The recording ends with the proposed changes ready for review. Model response times have been shortened in the recording.
