---
title: 'Product design: hand off a read requirement'
description: Translate buyer and supplier goals into quotation detail fields, action sources, missing states and observable recovery criteria.
docType: how-to
targetsExempt: true
---

# Product design: hand off a read requirement

Does seeing a quotation mean the buyer can sign? Separate three questions: does the quotation exist, can I read it, and can I act on it now? Start with Q1: give the recipient enough information to decide whether to review a contract.

## When to start and what to read

Check the [shared baseline](../concepts/parallel-development#start) against the [handoff](https://github.com/evidence-modeling/example-commodity-rfp/blob/f1894b673524f0155cd0de85306c19b395f24c0f/docs/signing-handoff.md). Read the [two-party example from #53](https://github.com/evidence-modeling/example-commodity-rfp/blob/f1894b673524f0155cd0de85306c19b395f24c0f/docs/product-context.md) and its [independent design trial](https://github.com/evidence-modeling/example-commodity-rfp/blob/f1894b673524f0155cd0de85306c19b395f24c0f/docs/quotation-review.md). You need no service. Start from [`.evidence/INDEX.md`](https://github.com/evidence-modeling/example-commodity-rfp/blob/48bd63d77ef59af2b37171bc6e261b297c7f0557/.evidence/INDEX.md) in the example repository. A browser is sufficient; the CLI has no `--audience product` option.

1. Read the inquiry, quotation and signing branches of `stories/story.md`. The buying company acts as inquirer, waits for a quote and reviews it. As an order buyer it needs to track fulfillment. The supplying company looks for inquiries awaiting its quote, then waits for the inquirer to decide. As an order supplier it can request payment against the contract and look up receipts. Do not assume an account inherits permissions across contexts.
2. Compare `roles`, `resources` and `problems` in `delivery/release/interaction-map.json` with `data.cases` on the signing card. `direct-order#sign` uses the root entry; D1 needs no fictional quotation. Q1 maps to `order-from-quotation#sign` after the quote and `#sign#discover`. The response a proposer receives does not describe the inquirer's current actions.
3. Check both documents in OpenAPI and the required links in the acceptance plan. Optionally extract them with jq at the example root:

```sh
jq '.components.schemas | {rfp_inquiry, proposal_quotation}
  | map_values(.properties | keys)' .evidence/delivery/release/openapi.json
jq '.data.flows[] | select(.id == "order-from-quotation") | .steps[]
  | select(.occurrenceId == "order-from-quotation#sign#discover")
  | {actingRoleRef, requiredLinkRels, forbiddenLinkRels}' \
  .evidence/acceptance/evidence-acceptance.json
```

## Example for engineering and acceptance {#read-request}

**Q1 · Review a selected quotation and decide whether to proceed.** This is a design example from the [feature specification and trace](https://github.com/evidence-modeling/example-commodity-rfp/blob/fe4d5aef366a328a4d332c707c046b2aedf9ad5a/docs/product.md), not a shipped aggregate endpoint.

- **Scope and order.** For the current inquirer, follow `ev:inquiries` from `GET /`, pagination, item `self`, then `ev:proposals` to the quotation. Keep the service order and return position. Add no filters. Starting at a quotation, use a visible `ev:rfp` to read the inquiry. Stay within this actor's scope.
- **Facts to display.** Read `sku` and `quantity` from `rfp_inquiry`; read `unit_price_minor`, `quoted_total_minor`, `started_at` and `expired_at` from `proposal_quotation`. The trial first missed this join. If the inquiry is unavailable, say so. Do not show zero or derive quantity from price. Blocking confirmation here is a product choice, not a new service rule.
- **Actions and destinations.** Viewing creates no order. Offer review only when the details are complete and this quotation supplies `ev:sign-commodity-order`. Only final confirmation submits. If the action disappears, offer refresh or return to I1; do not assume expiry or switch to D1. Handle read failures separately: reauthenticate on 401, check identity on 403, report inaccessible data on 404. Preserve signing success and open O1 and T1 only with order access. Never sign again automatically.
- **Out of scope.** Product still decides how the B1 buyer and S1 supplier workbenches group, rank and remind users of work. Collections with `cursor` and `limit` do not imply a pending-work filter or a global count from one page.

## Blockers and completion

Ask the business owner about automatic identity switching or editing the original quantity. Until roles and terms are settled, continue designing read-only review and recovery without quantity editing. A visible `ev:proposal` lets you trace an order back. Its absence does not prove direct signing.

Review the [example prototype](https://github.com/evidence-modeling/example-commodity-rfp/blob/fe4d5aef366a328a4d332c707c046b2aedf9ad5a/docs/prototype.html) for an available action, no action, an inaccessible inquiry and a successful signing without order access. Mark any state not demonstrated as unverified. Record decisions, unresolved owners, Q1's occurrence, [client task](./parallel-frontend) and [acceptance basis](./parallel-acceptance) in the feature trace. Handoff is complete when another engineer can locate each field and explain what to do when it is missing. For live UI evidence, consult the [example report](https://github.com/evidence-modeling/example-commodity-rfp/blob/fe4d5aef366a328a4d332c707c046b2aedf9ad5a/docs/acceptance-results.md).
