---
title: Frontend development from replay to live signing
description: Use published TypeScript types and scenarios to compare direct and quoted actions and separate replay, integration and live UI evidence.
docType: how-to
targetsExempt: true
---

# Frontend development from replay to live signing

The proposer’s response after quoting has no signing action. When the inquirer takes over, read the quotation again instead of reusing the other party's response. Make that switch the first observable client behavior.

## When to start and what to read

Use the [release index and task lookup](../concepts/parallel-development#start) to choose the `client` task. Compare the [Q1 and D1 decisions](https://github.com/evidence-modeling/example-commodity-rfp/blob/fe4d5aef366a328a4d332c707c046b2aedf9ad5a/docs/product.md), `delivery/implementation/interactions.md`, the two `data.cases` on the signing card and `delivery/release/interaction-map.json`. This release includes [api.d.ts](https://github.com/evidence-modeling/example-commodity-rfp/blob/48bd63d77ef59af2b37171bc6e261b297c7f0557/.evidence/delivery/development/types/api.d.ts) and a [scenario pack](https://github.com/evidence-modeling/example-commodity-rfp/blob/48bd63d77ef59af2b37171bc6e261b297c7f0557/.evidence/delivery/development/mock/scenarios.json). No live quotation is needed. Run commands at the **example repository root**.

Import the types from a file under `frontend/src/`. Select each operation by `step.route.operationId`. Project only request fields: type checking alone will not strip a total from a runtime object.

```ts
import type { operations } from '../../.evidence/delivery/development/types/api';

type Direct = operations['signContractCommodityOrder'];
type Quoted = operations['sign-from-proposal.quotationContractCommodityOrder'];
type Terms = Quoted['requestBody']['content']['application/json'];

type DirectBody = Direct['requestBody']['content']['application/json'];

export function signingBody({ sku, quantity, unit_price_minor }: Terms): DirectBody {
  return { sku, quantity, unit_price_minor };
}
```

- **D1 · `direct-order#sign`**: as the buyer, look up `ev:sign-commodity-order` in the current `GET /` response's `_links`. Submit to its `href` with the required `Idempotency-Key`. No inquiry or quotation precedes it.
- **Q1 · `order-from-quotation#sign`**: after inquiry and quotation, the inquirer finds the same relation on quotation details at `order-from-quotation#sign#discover`. Review both documents per the [read requirement](./parallel-product#read-request). Submit only after confirmation. Never construct the URL, reuse stale links or fall back to direct signing. Clear actions on actor or document change and ignore late responses from the previous request.

## Replay and capture a comparison

Use jq to compare the first requests, actors and returned actions. The quoted flow already includes negotiation: inquiry, quote discovery and quotation come first. Only step four retrieves the inquirer's signing action. Direct replay starts with POST and cannot prove that the root entry was displayed correctly.

```sh
jq '.data.flows[] | select(.flowId == "direct-order" or .flowId == "order-from-quotation")
  | {flowId, steps: [.steps[] | {occurrenceId, roleRef, actorSlot, request,
      status: .response.status, action: .response.body._links["ev:sign-commodity-order"]}]
      | .[:5]}' .evidence/delivery/development/mock/scenarios.json
```

Run `scripts/install-evidence` per the [example README](https://github.com/evidence-modeling/example-commodity-rfp/blob/fe4d5aef366a328a4d332c707c046b2aedf9ad5a/README.md) and check `scripts/evidence --version`. Start replay in one terminal:

```sh
scripts/evidence mock --flow direct-order --port 4010
```

In a second terminal in the same directory, send the first direct signing step. The fixed scenario path and synthetic identity are for replay only, not how the application discovers URLs or signs in.

```sh
role=$(jq -er '.data.flows[] | select(.flowId == "direct-order") | .steps[0].roleRef' \
  .evidence/delivery/development/mock/scenarios.json)
curl -i http://127.0.0.1:4010/commodity-orders \
  -H 'X-Evidence-Session: signing' -H "X-Evidence-Role: $role" -H 'X-Evidence-Actor: primary' \
  -H 'Idempotency-Key: scenario-1' -H 'Content-Type: application/json' \
  --data '{"sku":"cotton-01","quantity":3,"unit_price_minor":1500}'
```

**Expected replay record:** `201`, `X-Evidence-Mock` and `total_amount_minor: 4500`. To start over, use `curl -X POST -H 'X-Evidence-Session: signing' http://127.0.0.1:4010/__evidence/reset`. Stop the process and run `scripts/evidence mock --flow order-from-quotation --port 4010`. Send each `request` in the order printed above, keeping `X-Evidence-Session: signing` and setting role and actor from each step's `roleRef` and `actorSlot`. Do not jump to signing. Expect 12 × 1,250 fen, returning 15,000 fen and `ev:proposal`. Give product and backend the action sources, actual exchanges and gaps. Replay is not a freely navigable application server. Cases such as concurrent races need a live service.

## Blockers and completion

Until the service is ready, deliver typed requests, state handling and replay records only. Once [backend](./parallel-backend) supplies the matching revision, stop the mock, disable MSW interception and switch to the test service. Prepare service dependencies from the README and run:

```sh
npm --prefix frontend ci
npm --prefix frontend run build
(cd frontend && npx playwright install chromium)
scripts/accept --with-ui
```

Check live pages against `frontend/src/PurchaseForm.vue`, `QuotationPanel.vue` and `OrderReceipt.vue`. Inspect both submissions, detail totals (CNY 45.00 and 150.00) and identity changes. If an action disappears, offer refresh or return without resubmission. Do not label a failed read as an expired quotation. Save desktop and narrow-screen captures, redacted traffic, console observations and [this run's evidence](./parallel-acceptance#report). Mark each [product criterion](https://github.com/evidence-modeling/example-commodity-rfp/blob/fe4d5aef366a328a4d332c707c046b2aedf9ad5a/docs/product.md) tested, untested or awaiting review. A successful build or mock cannot substitute for these results.
