---
title: 5-Minute Quickstart
description: Walk through static checks, offline story replay, byte-exact deliverable verification, and HTTP black-box acceptance using examples/commodity-rfp.
docType: guide
nxProjects:
  - cli
nxTargets:
  - cli:build
covers:
  - examples.lock.json
  - tools/examples/fetch.mjs
---

# 5-Minute Quickstart

This walkthrough uses the completed `examples/commodity-rfp` workspace to answer a concrete question: **when a supplier quotes 12 units at 1,250 minor currency units each, who determines the order total, and which receipts authorize payment, delivery, and invoicing?**

Once you have installed dependencies and fetched the example, you can inspect the model and replay stories offline. No AI API key or external database is required. The HTTP acceptance section uses the example’s local reference server.

## Step 1: Build the CLI and Inspect the Model

Follow [Installation & Setup](./installation) to clone Evidence and install dependencies. Run all `pnpm` commands from the Evidence root. The first command fetches the [Commodity RFP repository](https://github.com/evidence-modeling/example-commodity-rfp) at the revision in `examples.lock.json`.

::: tip Choosing Your CLI Setup
To explore the model separately, clone the example or use **Code → Download ZIP** and extract it. Open the folder containing `.evidence/` in the [desktop app](https://github.com/evidence-modeling/Evidence/releases), or pass it to the [npm CLI](./installation) with `--workspace`. For the reference service scripts, use the source checkout below.
:::

```sh
pnpm examples:fetch commodity-rfp
pnpm nx build cli
pnpm evidence inspect --workspace examples/commodity-rfp
```

Observed output:

```text
商品询价与订单签约 (commodity-rfp) — 27 entities, 21 relationships, 11 rules
```

## Step 2: Run the Three Core Verification Commands

```sh
pnpm evidence check --workspace examples/commodity-rfp --scope c4ba2d7b-cf05-58b9-95e4-d24365c36c34
pnpm evidence story --workspace examples/commodity-rfp --flow order-from-quotation
pnpm evidence export --workspace examples/commodity-rfp --verify
```

### What Each Command Verifies

1. **`evidence check --scope ...` (Static Consistency Check)**
   Output:

   ```text
   Model: commodity-rfp
   PASSED: static model checks (not HTTP acceptance)
   ```

   Parses entities, relationships, CEL bindings, and responsibility boundaries inside the specified contract context (`c4ba2d7b-cf05-58b9-95e4-d24365c36c34`) in memory. Pass `--json` to inspect full diagnostics.

2. **`evidence story --flow order-from-quotation` (Offline Story Projection)**
   Projects the chronological flow of documents and business clocks:
   - **Step 1**: The inquirer issues an inquiry for 12 units of `cotton-01` (valid for 72 hours).
   - **Step 2**: The supplier submits a quotation where the pricing role supplies 1,250 minor units each and the server computes the quoted total (`15000`).
   - **Step 3**: The buyer signs the commodity order; the server derives `15,000` minor units via `rule.order-total`. Attempting to forge `total_amount_minor` on submission is verified during `evidence test` by the auto-derived `input.forbidden_field` negative check (expecting HTTP `422`).
   - Subsequent steps track payment request/confirmation (`payment_proof_id`), delivery request/confirmation (`dispatch_note_id`), and tax invoicing.

   ::: tip Inspect the Direct Signing Path
   Run `pnpm evidence story --workspace examples/commodity-rfp --flow direct-order` to see a direct 3-unit order at 1,500 minor units each converging into the exact same downstream fulfillment chain.
   :::

3. **`evidence export --verify` (Artifact Sync Verification)**
   Output:
   ```text
   Deliverables synchronized (exact byte comparison; no files written).
   ```
   Recomputes the OpenAPI 3.1 contract, interaction map, story and journey reports, HTTP acceptance suite, and managed GitHub workflows in memory and compares every byte against the committed files.

## Step 3: Inspect the Projected Deliverables

Check the files generated inside `examples/commodity-rfp/`:

| Artifact                                          | Purpose                                                                                                                                                     |
| ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.evidence/INDEX.md`                              | Progressive entry point for coding agents (paired with the managed `AGENTS.md` block and `.evidence/delivery/implementation/slices/*.json` endpoint cards). |
| `.evidence/delivery/release/openapi.json`         | Self-contained OpenAPI 3.1 specification for backend implementers (derived attributes like `total_amount_minor` are excluded from request schemas).         |
| `.evidence/acceptance/evidence-acceptance.json`   | Compiled `AcceptancePlan` containing request sequences, prerequisites, expected status codes, and value assertions.                                         |
| `.evidence/delivery/docs/index.html`              | Offline Scalar API reference. Keep the sibling assets together.                                                                                             |
| `.evidence/delivery/implementation/manifest.json` | Find one capability card and its shared protocol and triage files.                                                                                          |
| `.evidence/delivery/implementation/tasks.md`      | Pick up frontend, service and verification tasks. See `interactions.md` for business calls.                                                                 |
| `.evidence/markdown.json`                         | Locate the scope and input digests for [offline Markdown rendering](../reference/cli#render).                                                               |
| `.evidence/stories/stories.json`                  | Inspect the published data behind the story and journey guides.                                                                                             |
| `.evidence/delivery/release/interaction-map.json` | Check which roles can start an inquiry, the possible HAL links for each state and the categories of problem codes.                                          |
| `.evidence/stories/story.md`                      | Read each business step with its `operationId` and HAL relation.                                                                                            |
| `.evidence/stories/journeys.md`                   | This example uses a fixed inquiry and quotation prerequisite. See `column-subscription` for explicit journeys.                                              |

## Step 4: Inspect the Same Order in the Desktop Workbench

1. Launch the desktop workbench (open the installed app, or run `pnpm desktop` from source).
2. Choose **Open Local Project** (`Cmd/Ctrl+O`) and select `examples/commodity-rfp`.
3. Press `Cmd/Ctrl+3` to open **Business Flows**, and select `order-from-quotation`.
4. Select the order step in the central story and expand its system-computed fields to confirm the derived total (`15,000` minor units).
5. Press `Alt+D` to open the **Delivery Center** and review projected endpoints, acceptance coverage, and stage gate status.

## Run Black-Box HTTP Acceptance

After running the offline checks, you can exercise the full black-box HTTP acceptance suite against the bundled zero-dependency reference server for `examples/commodity-rfp`:

```sh
# Terminal 1: start the zero-dependency reference server (default port 8080)
pnpm example:commodity-rfp:server

# Terminal 2: export local test subject profiles and verify primary flows + 422 override rejection
export EVIDENCE_ACCEPTANCE_AUTH_PROFILES="$(node --input-type=module -e 'import { fixtureProfiles } from "./examples/commodity-rfp/reference-server/server.mjs"; console.log(JSON.stringify(fixtureProfiles()))')"
pnpm evidence test --workspace examples/commodity-rfp --target http://127.0.0.1:8080 --tier smoke --tier happy
pnpm evidence test --workspace examples/commodity-rfp --target http://127.0.0.1:8080 --rule input.forbidden_field
```

Or run the complete automated suite in one command using an ephemeral port:

```sh
pnpm example:commodity-rfp:accept
```

## Next Steps

- Draft a model from scratch with AI in [Build Your First Model](./first-model).
- Hand `.evidence/` slices to a coding assistant with [Driving AI Coding with Evidence](../how-to/ai-coding-workflow) or the [End-to-End Walkthrough](./ai-coding-walkthrough).
- Explore cross-contract roles, contract evolution, and scoped acceptance in [Examples and Workflows](./examples).
- Wire black-box verification into your service CI with [CI Contract & Acceptance Gates](../how-to/ci-gates).
