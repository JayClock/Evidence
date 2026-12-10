---
title: 'End-to-End Walkthrough: Delivering a Verifiable Backend with Evidence + AI Coding'
description: Compare prose-driven AI coding against an Evidence workspace on commodity-rfp—catching a silent total override bug and passing all 93 black-box HTTP flows.
docType: guide
nxProjects:
  - cli
  - evidence-acceptance
nxTargets:
  - cli:build
  - evidence-acceptance:test
covers:
  - examples/commodity-rfp/.evidence/model/model.json
  - examples/commodity-rfp/reference-server/server.spec.mjs
---

# End-to-End Walkthrough: Delivering a Verifiable Backend with Evidence + AI Coding

`POST /commodity-orders` returned `201 Created` with `"total_amount_minor": 1` in the response body. Every unit test in the pull request was green—because the same coding session wrote both the controller and the tests from prose, and never tried smuggling a forged total in the request payload.

Walking through the `examples/commodity-rfp` workspace (commodity inquiry and order signing: 2 contexts with 19 routes, 10 endpoint slice cards, 72 Bruno cases, and 93 native acceptance flows totaling 368 steps) makes the difference concrete.

The core business rules cover two signing entry points:

- **Order from quotation (`order-from-quotation`)**: 12 units × 1,250 minor units = `15,000` computed server-side; The server inherits SKU, quantity and unit price; the quoted signing body is `{}`.
- **Direct order (`direct-order`)**: 3 units × 1,500 minor units = `4,500` computed server-side;
- On either entry point, sending `total_amount_minor` in the request body must fail immediately with HTTP `422` (`input.forbiddenField`).

## 1. Prose Spec + Unconstrained AI: Three Typical Failures

Handing an 800-word Markdown spec of these requirements to a coding assistant typically fails in three predictable ways:

1. **Divergent entry-point rules**: The assistant implements `POST /inquiries/{inquiryId}/quotation/commodity-orders` with derived pricing, then half an hour later implements direct `POST /commodity-orders` and leaves `total_amount_minor` optional—"use client value if provided, otherwise multiply."
2. **Brittle prompt guardrails**: Even with a bold line saying _"Never trust client-supplied `total_amount_minor`"_, the DTO still accepts extra properties and relies on a code comment. A forged request writes `1` minor unit with status `201`.
3. **Self-justifying green unit tests**: The assistant generates 15 unit tests built solely from happy-path inputs. A tired reviewer sees `15 passed` and approves the diff.

## 2. Switching to the Evidence Workspace: Four Steps to Green

Now run the same delivery against the `.evidence/` workspace exported from `examples/commodity-rfp`.

### Step 1: Verify the Baseline and Index Entry

Verify the model baseline without scanning `.evidence/` recursively:

```sh
pnpm nx build cli
pnpm evidence check --workspace examples/commodity-rfp --scope c4ba2d7b-cf05-58b9-95e4-d24365c36c34
pnpm evidence story --workspace examples/commodity-rfp --flow order-from-quotation
pnpm evidence export --workspace examples/commodity-rfp --verify
```

Once `PASSED: static model checks (not HTTP acceptance)` and `Deliverables synchronized` print, point the coding agent at `.evidence/INDEX.md` and `.evidence/acceptance/index/manifest.json` so it sees the 10 slices and the 6-step `contract.pipelineOrder` (`route_match` → `role_auth` → `forbidden_fields` → `schema_validation` → `parent_and_state` → `rules_and_capabilities`).

### Step 2: Deliver Slices in `dependsOn` Order

Instead of feeding all 19 routes at once, dispatch slices following `index/manifest.json`:

1. **Root slices first**: `openRfpInquiry` (`dependsOn: []`) and `signContractCommodityOrder` (`dependsOn: []`).
2. **Dependent entry slices next**: `proposeProposalQuotation` (`dependsOn: ["openRfpInquiry"]`) → `sign-from-proposal.quotationContractCommodityOrder` (`dependsOn: ["proposeProposalQuotation"]`).
3. **Downstream fulfillment slices**: `requestRequestPayment` → `confirmConfirmationPayment` → `requestRequestDelivery` → `confirmConfirmationDelivery` → `requestRequestInvoice` → `confirmConfirmationInvoice`.

`order-from-quotation#sign` belongs to the pre-contract sourcing slice. The inquirer (`role.inquirer`) follows `ev:sign-commodity-order` from the quotation detail. Signing returns `Location: /commodity-orders/{contractId}`. Reading the order, signing directly, and fulfilling the order still belong to the contract slice and use the buyer, supplier, or the step's designated callback role.

Start the zero-dependency reference server and load the local auth profiles required by strict ownership checks:

```sh
# Terminal 1: start the reference server (default port 8080)
pnpm example:commodity-rfp:server

# Terminal 2: export local test subject profiles
export EVIDENCE_ACCEPTANCE_AUTH_PROFILES="$(node --input-type=module -e 'import { fixtureProfiles } from "./examples/commodity-rfp/reference-server/server.mjs"; console.log(JSON.stringify(fixtureProfiles()))')"
```

### Step 3: Catching and Fixing an Override Failure

Suppose the assistant makes the same mistake on `signContractCommodityOrder` (`POST /commodity-orders`), ignoring unexpected `total_amount_minor` keys or validating body schema before checking caller roles.

Run the main flows plus the `input.forbidden_field` rule (or run `bruno.inPlaceDerived` straight from the slice card):

```sh
pnpm evidence test --workspace examples/commodity-rfp --target http://127.0.0.1:8080 --tier smoke --tier happy
pnpm evidence test --workspace examples/commodity-rfp --target http://127.0.0.1:8080 --rule input.forbidden_field
```

When the handler accepts `total_amount_minor`, `evidence test` fails immediately: expected HTTP `422` with `input.forbiddenField`, received `201`. Passing that raw failure together with `.evidence/acceptance/index/triage.json` (`forbidden-field-accepted`) and the slice card's `runtime.forbiddenFields` (`id`, `signed_at`, `total_amount_minor`) gives the agent everything needed to fix the handler pipeline:

```text
Step 2 (role_auth)        → 401 when unauthenticated, 403 for unauthorized roles
Step 3 (forbidden_fields) → 422 (input.forbiddenField / INVALID_INPUT) on any runtime.forbiddenFields key
Step 4 (schema_validation) → validate remaining caller fields
```

For visual step-by-step debugging, open `examples/commodity-rfp` in the desktop app, press `Shift+D` to enter the **Engineering Lens**, switch the environment pill in the right-hand **Chain Step Drawer** to your running backend (`http://127.0.0.1:8080`), select an entity and click **Run up to here**, then switch to the **Negative Cases** tab to re-run individual defensive checks in place.

### Step 4: Full Protocol Regression and Sync Verification

Once individual slices pass, run the complete black-box suite—covering `auth.unauthenticated`, `auth.foreign_instance`, `idempotency.replay`, `idempotency.conflict`, `cache.conditional_get`, `concurrency.singleton_race`, and capability errors:

```sh
pnpm example:commodity-rfp:accept
```

Observed output:

```text
PASS: commodity-rfp reference server verified (93 flows, 368 steps, 0 drift issues)
```

Verify exported artifacts stayed untouched throughout coding:

```sh
pnpm evidence export --workspace examples/commodity-rfp --verify
```

## 3. Side-by-Side Comparison

| Dimension                    | Prose Spec + Self-Authored Tests                          | Evidence Slices + Black-Box HTTP Suite                                                             |
| ---------------------------- | --------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| **Where humans review**      | Skimming hundreds of generated implementation lines       | Confirming rules & stories upfront; forwarding raw HTTP failures if needed                         |
| **Cross-entry consistency**  | Depends on prompt memory across long sessions             | Each entry path has its own slice card and derived negative checks                                 |
| **Derived field protection** | Prompt warnings routinely leak into DTOs                  | `input.forbidden_field` and `runtime.forbiddenFields` probe every write endpoint                   |
| **Protocol & race checks**   | Idempotency, conditional GET, and races are often skipped | `evidence test` covers `idempotency.*`, `cache.conditional_get`, and `concurrency.singleton_race`  |
| **Switching backend stacks** | Rewriting the service requires rewriting unit tests       | Keep `.evidence/` unchanged and run the exact same `evidence test` suite against Go, Java, or Rust |

## Boundaries and Tradeoffs

Do not force this workflow onto simple CRUD admin tables, single-purpose scripts, or pass-through proxies with no multi-party rules—pre-modeling timelines adds overhead you do not need. Running black-box acceptance also requires resetting or isolating your test ledger (and configuring local test auth profiles) between independent flows so singleton slots do not collide.

Whenever a service enforces multi-party commitments, server-owned calculations, and repeated iterations across human or AI contributors, locking down an immutable contract and black-box exam pays off quickly compared to hunting subtle regressions in generated diffs.

## Next Steps

- Apply this loop to your own service: [Driving AI Coding with Evidence: Context Slicing & Incremental Black-Box Acceptance](/en/how-to/ai-coding-workflow).
- Automate contract diffing and acceptance gates in GitHub Actions: [Integrate CI Contract & Acceptance Gates](/en/how-to/ci-gates).
- Explore more multi-contract and compensation examples: [Examples and Workflows](/en/guide/examples).
