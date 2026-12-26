---
title: Build Your First Model in 15 Minutes
description: Go from plain-language requirements to AI-drafted stories, patch review, CEL derivations, OpenAPI 3.1 export, and black-box HTTP verification.
docType: guide
nxProjects:
  - cli
  - desktop
nxTargets:
  - cli:build
covers:
  - apps/cli/src/commands/check.ts
  - apps/cli/src/commands/export.ts
---

# Build Your First Model in 15 Minutes

<script setup>
import DemoFilm from '../../.vitepress/theme/DemoFilm.vue'
</script>

This tutorial takes you from plain business text to an AI-drafted Fulfillment Model, human turn review with locked CEL derivations, exported OpenAPI 3.1 contracts, and black-box HTTP verification.

## Prerequisites

- The desktop workbench is running, and built-in Pi is configured with a cloud model or a local endpoint such as Ollama (`Cmd/Ctrl+,`). See [Configure AI & MCP](../how-to/ai-and-mcp).
- An empty writable directory for your project workspace.
- For the final step, a test backend implementing the exported contract.

## Step 1: Import the Scenario and Review the First Skeleton

Choose a starting point from the dashboard.

- **Use your own materials.** Paste text or drop a document. Expand the local suggestions to check the phrases, reasons and outstanding questions. You can continue even if nothing matches. Press `Cmd/Ctrl+I` on a return visit to expand the composer.
- **Explore a business flow.** Browse all archetypes and fill in an editable outline. You can also select multiple [fulfillment patterns](../concepts/business-patterns) and draft from the combination. Confirm before replacing existing material. The example action opens the corresponding GitHub repository in your browser.
- **Start with a complete model.** Choose a template, check its details and save location, then create the project. Review example prices, deadlines and responsibilities against your own agreement. Templates, the service blueprint and blank projects work offline without an AI provider.

For this walkthrough, paste the scenario below into the composer.

> A buyer orders three items at ¥15 each. The system calculates the total. After payment, the buyer requests delivery. The supplier must deliver all items within 72 hours of that request and provide a dispatch note. Invoicing requires both payment and delivery receipts.

Select **Start AI Drafting** to open a local draft. Review signing, payment, and delivery in the script view, including the simulated amounts and supporting records. Add comments where the model needs a correction, then submit them together. After review, choose **Save to Local Project…**.

## Step 2: Review on the Canvas and Lock Server-Side Derivation

1. **Selection-Scoped Clarification**: Select the delivery request on the auto-laid-out canvas and press `/` to ask with context: _"When does the 72-hour window start, and which document proves full delivery on time?"_ Verify `responsibleRoleRef` and supporting references.
2. **Check the order total in the Business Glossary**. Press `Cmd/Ctrl+1`, search for `total_amount_minor` and press Enter. Select **Engineering information** to review the derivation.
   - Quantity (`quantity`) and unit price (`unit_price_minor`) are contract terms. Both signing requests include the SKU, quantity and unit price. For a quoted order, submit the terms agreed in the quotation.
   - `total_amount_minor` must bind to a **CEL derivation rule (`quantity * unit_price_minor`)** with conflicting input sources removed so clients cannot override the payable amount. See [Server-Side CEL & Capability Outputs](../how-to/cel-derivation).
3. **Review the checkpoint**. A completed turn applies automatically. Inspect story changes or restore a checkpoint from the summary bar.
4. **Review the story and contract**: Select the story in the flow navigator and confirm the order total is `4,500` minor units. Press `Cmd/Ctrl+E` to open the Delivery Center. Review preflight blockers, then check the projected OpenAPI routes and examples for that story.

## Step 3: Export Contracts and Hand Off to Implementers

Install the CLI and point `MODEL_DIR` at the project you just saved.

```sh
MODEL_DIR="/path/to/commodity-order"
evidence check --workspace "$MODEL_DIR"
evidence export --workspace "$MODEL_DIR"
evidence export --workspace "$MODEL_DIR" --verify
```

To compare with a complete model, open the procurement workspace from the [example index](./examples) and point `MODEL_DIR` at its root.

Hand the generated index and slice artifacts (rather than a long natural-language spec) to your frontend/backend team or coding agent:

- Follow `tasks.md` from `.evidence/INDEX.md` to pick up a client, service or verification task, then follow its card and `interactions.md` links. The manifest indexes individual cards.
- `.evidence/delivery/release/openapi.json` provides the self-contained OpenAPI 3.1 contract for code generation. Open `.evidence/delivery/docs/index.html` with its Scalar assets to browse offline.
- `.evidence/acceptance/evidence-acceptance.json` holds the complete `AcceptancePlan` used by `evidence test`. Use the generated Bruno README for mapped checks and `.evidence/delivery/implementation/triage.json` for failure lookup.

Prompt your coding agent clearly:

> _"Open `tasks.md` from `.evidence/INDEX.md` and read the card for the specified occurrence. Compute `total_amount_minor` server-side and verify rejection of overrides. Have the client submit the allowed fields for that scenario. Verify the service with `evidence test`. Write frontend tests for the role and its HAL actions in the product repository."_

See [Driving AI Coding with Evidence](../how-to/ai-coding-workflow) for detailed context slicing patterns.

## Step 4: Verify Your Running Test Service

Start your service against a clean test ledger, provide local test subject profiles when strict ownership is enabled (`EVIDENCE_ACCEPTANCE_AUTH_PROFILES` or `--auth-profiles`), and run:

```sh
TEST_URL=http://127.0.0.1:8080
evidence test --workspace "$MODEL_DIR" --target "$TEST_URL" --verbose
```

If any step fails, check `.evidence/delivery/implementation/triage.json` and the first failing step's HTTP status, response shape, or assertion — such as returning `422 input.forbiddenField` when a client attempts to supply `total_amount_minor`, or returning valid HAL `_links` and `Location` headers. You can also press `Shift+D` in the desktop workbench to debug steps in place against your backend. See [The Three Independent Gates](../concepts/three-gates).

<span id="walkthrough-·-drafting-and-reviewing-three-documents"></span>

## How do the two signing paths differ?

<DemoFilm scene="draft-review" title="Draft a purchase and review the assumptions">
  The direct order totals 3 × 1,500 = 4,500 minor units. Check the delivery request time and the deadline 72 hours later, then review the assumptions proposed by the AI.
</DemoFilm>

In the reference project `commodity-rfp`, `order-from-quotation` signs a separate order for 12 × 1,250 = 15,000 minor units. The server calculates totals on both paths.
