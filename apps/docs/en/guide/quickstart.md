---
title: 5-Minute Quickstart
description: Walk through static checks, offline story replay, byte-exact deliverable verification, and HTTP black-box acceptance using examples/commodity-rfp.
docType: guide
nxProjects:
  - cli
nxTargets:
  - cli:build
covers:
  - examples/commodity-rfp/.evidence/model/model.json
---

# 5-Minute Quickstart

This walkthrough uses the completed `examples/commodity-rfp` workspace to answer a concrete question: **when a supplier quotes 12 units at 1,250 minor currency units each, who determines the order total, and which receipts authorize payment, delivery, and invoicing?**

Steps 1–4 run offline with no AI API key or external service required; the final HTTP acceptance section uses the bundled zero-dependency reference server.

## Step 1: Build the CLI and Inspect the Model

If you have not installed dependencies yet, follow [Installation & Setup](./installation) first. From the repository root:

::: info Source Preview Mode
This walkthrough runs the CLI from a local source build (`pnpm nx build cli`). If you only want to explore the modeling canvas and story replay, install a standalone Desktop release from [GitHub Releases](https://github.com/JayClock/Evidence/releases); a standalone global CLI distribution is planned for a future release.
:::

```sh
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
   Recomputes the OpenAPI 3.1 contract, HTTP acceptance suite, and managed GitHub workflows in memory and compares every byte against the committed files.

## Step 3: Inspect the Projected Deliverables

Check the files generated inside `examples/commodity-rfp/`:

| Artifact                                        | Purpose                                                                                                                                        |
| ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `.evidence/delivery/release/openapi.json`       | Aggregate OpenAPI 3.1 specification for backend implementers (derived attributes like `total_amount_minor` are excluded from request schemas). |
| `.evidence/acceptance/evidence-acceptance.json` | Compiled black-box HTTP acceptance manifest containing request sequences, prerequisites, expected status codes, and value assertions.          |
| `.evidence/stories/story.md`                    | Human-readable story report, refreshed via `evidence story --export`.                                                                          |

## Step 4: Inspect the Same Order on the Desktop Canvas

1. Launch the desktop workbench (open the installed app, or run `pnpm desktop` from source).
2. Choose **Open Local Project** (`Cmd/Ctrl+O`) and select `examples/commodity-rfp`.
3. Press `Cmd/Ctrl+3` to open **Business Flows**, pick `order-from-quotation`, and click **Play Simulation**.
4. Select the order step and expand the server-computed fields in the right pane to confirm the derived total (`15,000` minor units).
5. Press `Alt+D` to open the **Delivery Center** and review projected endpoints, acceptance coverage, and stage gate status.

## Run Black-Box HTTP Acceptance

After running the offline checks, you can exercise the full black-box HTTP acceptance suite against the bundled zero-dependency reference server for `examples/commodity-rfp`:

```sh
# Terminal 1: start the zero-dependency reference server (default port 8080)
pnpm example:commodity-rfp:server

# Terminal 2: run black-box HTTP acceptance (including 422 rejection and 15,000-minor-unit total assertions)
pnpm evidence test --workspace examples/commodity-rfp --target http://127.0.0.1:8080 --verbose
```

Or run the automated smoke test in one command using an ephemeral port:

```sh
pnpm example:commodity-rfp:accept
```

## Next Steps

- Draft a model from scratch with AI in [Build Your First Model](./first-model).
- Explore all seven patterns in [7 Graded Examples](./examples).
- Wire black-box verification into your service CI with [CI Contract & Acceptance Gates](../how-to/ci-gates).
