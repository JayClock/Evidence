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
import { withBase } from 'vitepress'
</script>

This tutorial takes you from plain business text to an AI-drafted Fulfillment Model, human turn review with locked CEL derivations, exported OpenAPI 3.1 contracts, and black-box HTTP verification.

## Prerequisites

- The desktop workbench is running and configured with built-in Pi, a local Ollama endpoint, or an external ACP CLI (`Cmd/Ctrl+,`). See [Configure AI & MCP](../how-to/ai-and-mcp).
- An empty writable directory for your project workspace.
- For the final step, a test backend implementing the exported contract.

## Step 1: Import Source Text, Review the Story Draft, and Lay Down the Model

On the start screen, you can begin in two ways:

- **Built-in Starter Templates**: Create a workspace from `procurement`, `subscription`, `service_blueprint`, or `blank`.
- **Import Text & Draft with AI (used in this walkthrough)**: Click **Import Text & Draft with AI**, name the project `Commodity Order`, paste the scenario below, and pick your empty folder (the dialog also includes contract-clause and service-blueprint presets):

> A buyer orders 12 units directly from a supplier at 1,250 minor units each. The server computes the order total upon signing. The buyer confirms payment with a payment-channel trace, the supplier delivers goods, and the buyer confirms received quantity using a dispatch note. When delivery falls short, keep the delivery request open until the supplier fulfills the remainder.

Clicking **Create & Draft on Canvas** opens the composer following the **Story-First co-creation flow**:

1. **Review the Story Draft First**: The assistant first replies with a step-by-step domain story tagging **Source Facts (`原文事实`)** vs. **Pending Completions (`待确认补全`)**, without modifying the model yet.
2. **Confirm & Lay Down the Skeleton**: Once satisfied, reply confirming the story and ask the assistant to:
   - Create the buyer and supplier party roles, the commodity order contract, and the payment and delivery request/confirmation pairs;
   - Link the supporting payment trace and dispatch note evidence;
   - Save the primary domain story with business-language `narration`.

::: tip Story First, Skeleton Next, Tighten Details Iteratively
Align open branches in the story draft before writing entities. Once a model exists, explicit incremental requests (renaming a label or adding a rule) execute directly via typed operators without re-drafting the whole story ([see Progressive Modeling](../how-to/ingestion-and-progressive-modeling)).
:::

## Step 2: Review on the Canvas and Lock Server-Side Derivation

1. **Selection-Scoped Clarification**: Select the delivery request on the auto-laid-out canvas and press `/` to ask with context: _"Who is responsible for completing a partial delivery, and which document proves the received count?"_ Verify `responsibleRoleRef` and supporting references.
2. **Audit the Ledger & Lock CEL Derivation**: Settle any pending turn first, then press `Cmd/Ctrl+1` to open the **Total Ledger**. Expand `total_amount_minor` on the order:
   - `quantity` and `unit_price_minor` belong to **`request-input`**;
   - `total_amount_minor` must bind to a **CEL derivation rule (`quantity * unit_price_minor`)** with conflicting input sources removed so clients cannot override the payable amount. See [Server-Side CEL & Capability Outputs](../how-to/cel-derivation).
3. **Keep or Revert Each Turn**: Every AI turn presents a review bar at the bottom of the canvas:
   - Press `Cmd/Ctrl+Enter` to **Keep** the atomic transaction (recorded as one undoable step and persisted to disk);
   - Press `Cmd/Ctrl+Backspace` to **Revert** the entire turn and clarify your prompt.
4. **Diagnostics, Replay & Flow Review**: Press `Cmd/Ctrl+2` to inspect non-blocking health probes, press `Cmd/Ctrl+3` to replay the story and confirm the calculated order total equals `15,000` minor units, and press `Alt+D` to audit the projected OpenAPI routes step by step by story flow.

## Step 3: Export Contracts and Hand Off to Implementers

From the framework repository root, point `MODEL_DIR` at your new workspace and run static check plus export:

```sh
MODEL_DIR="/path/to/commodity-order"
pnpm evidence check --workspace "$MODEL_DIR"
pnpm evidence export --workspace "$MODEL_DIR"
pnpm evidence export --workspace "$MODEL_DIR" --verify
```

(To compare against a complete reference model, set `MODEL_DIR=examples/commodity-rfp`.)

Hand the generated index and slice artifacts (rather than a long natural-language spec) to your frontend/backend team or coding agent:

- `.evidence/INDEX.md` and the managed `AGENTS.md` block — guide coding agents to load one endpoint slice card at a time (`.evidence/acceptance/index/slices/<sliceKey>.json`) instead of dumping every file upfront;
- `.evidence/delivery/release/openapi.json` — the extension-free HAL-only OpenAPI 3.1 contract locking external boundaries and `readOnly` derived fields (ready for `openapi-typescript`, `orval`, or Prism);
- `.evidence/acceptance/` — per-slice Bruno checks, `index/triage.json`, and the compiled black-box HTTP acceptance manifest (`evidence test` drives iterative backend fixes).

Prompt your coding agent clearly:

> _"Start from `.evidence/INDEX.md` and implement one slice at a time following `.evidence/acceptance/index/manifest.json` using any internal stack. Compute `total_amount_minor` server-side and reject client overrides. Verify each slice with its Bruno commands, then run `evidence test` against the full contract."_

See [Driving AI Coding with Evidence](../how-to/ai-coding-workflow) for detailed context slicing patterns.

## Step 4: Verify Your Running Test Service

Start your service against a clean test ledger, provide local test subject profiles when strict ownership is enabled (`EVIDENCE_ACCEPTANCE_AUTH_PROFILES` or `--auth-profiles`), and run:

```sh
TEST_URL=http://127.0.0.1:8080
pnpm evidence test --workspace "$MODEL_DIR" --target "$TEST_URL" --verbose
```

If any step fails, check `.evidence/acceptance/index/triage.json` and the first failing step's HTTP status, response shape, or assertion — such as returning `422 input.forbiddenField` when a client attempts to supply `total_amount_minor`, or returning valid HAL `_links` and `Location` headers. You can also press `Shift+D` in the desktop workbench to debug steps in place against your backend. See [The Three Independent Gates](../concepts/three-gates).

## Walkthrough · Drafting and Reviewing Three Documents

<div class="ev-media-frame">
  <video controls playsinline loading="lazy" preload="none" width="1360" height="880" aria-label="Drafting and reviewing three documents from source text" :poster="withBase('/media/draft-review.jpg')" :src="withBase('/media/draft-review.mp4')"></video>
</div>

> Watch a buyer’s inquiry turn into three documents. The operator enters the source text, answers Pi’s follow-up, accepts the changes, and inspects the inquiry, quotation, and order on the canvas. Model response times have been shortened in the recording.
