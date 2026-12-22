---
title: Business Examples and Engineering Workflows
description: Explore business models and engineering workflows, from drafting and asynchronous callbacks to contract evolution and scoped acceptance.
docType: guide
nxProjects:
  - cli
nxTargets:
  - cli:build
covers:
  - examples.lock.json
  - tools/examples/fetch.mjs
---

# Business Examples and Engineering Workflows

Use the desktop’s built-in templates or open a model from one of the repositories below. Use the engineering workflows for application acceptance and the independent workflow for pinned-snapshot results.

For a published example, use **Code → Download ZIP** or clone its repository. In the desktop app, open the folder containing `.evidence/`. Open `v1` and `v2` separately in the order evolution repository.

To compare a specific snapshot, run both commands from the Evidence repository root with Git, Node.js 22.22.2 or later in the 22.x line, and pnpm. Pass one or more keys from [examples.lock.json](https://github.com/evidence-modeling/Evidence/blob/main/examples.lock.json). Running the command without a name exits with usage information.

```sh
pnpm examples:fetch commodity-rfp
pnpm examples:fetch --check commodity-rfp
```

The fetch command checks out the selected commit under `examples/`. `--check` compares the local HEAD and working tree to the pin without accessing the network. A clean checkout at the pinned commit stays on its current branch. Updating to a different commit requires a clean, detached HEAD. The procurement pin predates the Spring Boot application, and an existing local checkout may contain a newer revision. Use the [current procurement README](https://github.com/evidence-modeling/example-commodity-rfp#readme) for the application.

## Patterns by example {#patterns-by-example}

These associations point to evidence in the pinned stories. Follow a pattern for its scope, questions to resolve, and story steps. [Browse patterns by business intent](../concepts/business-patterns#patterns)

- `column-subscription` · [Conditional refund](../concepts/business-patterns#conditional-refund)
- `commodity-rfp` · [Request a quote](../concepts/business-patterns#request-quote) · [Sign directly](../concepts/business-patterns#direct-contract) · [Validity window](../concepts/business-patterns#validity-window)
- `freight-dispatch` · [Cross-contract reference](../concepts/business-patterns#cross-contract-reference)
- `home-renovation` · [Validity window](../concepts/business-patterns#validity-window)
- `insurance-claim` · [Third-party verification](../concepts/business-patterns#third-party-verification)
- `lab-testing-commission` · [Asynchronous fulfillment](../concepts/business-patterns#async-fulfillment)
- `network` · [Request a quote](../concepts/business-patterns#request-quote) · [Validity window](../concepts/business-patterns#validity-window) · [Staged fulfillment](../concepts/business-patterns#staged-delivery)
- `saas-usage-billing` · [Periodic billing](../concepts/business-patterns#periodic-billing)
- `sprint-delivery` · [Itemized fulfillment](../concepts/business-patterns#itemized-delivery)
- `venue-booking-cancellation` · [Conditional refund](../concepts/business-patterns#conditional-refund)

## Business Examples

| Level                                                      | Workspace                                                                                                                              | Patterns & Verification Focus                                                                                                                                                                                                                                                                                                                        |
| ---------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **L1 · Starter**                                           | [`commodity-rfp`](https://github.com/evidence-modeling/example-commodity-rfp) (Commodity RFP & Order)                                  | Quoted vs. direct signing converging into one order; CEL total calculation; HTTP 422 override rejection; third-party evidence placeholders.                                                                                                                                                                                                          |
| **L2 · Time Windows**                                      | [`venue-booking-cancellation`](https://github.com/evidence-modeling/example-venue-booking-cancellation) (Venue Booking & Cancellation) | Tiered refunds at 72 and 24 hours, no cancellation after check-in, and upgrades with compensation for overbooking.                                                                                                                                                                                                                                   |
| **L2 · 1-to-Many**                                         | [`sprint-delivery`](https://github.com/evidence-modeling/example-sprint-delivery) (Sprint Delivery)                                    | Claiming a backlog once and registering multiple user story confirmations with uniqueness and window completion rules.                                                                                                                                                                                                                               |
| **L2 · Many-to-1**                                         | [`performance-agreement`](https://github.com/evidence-modeling/example-performance-agreement) (Sales Performance Agreement)            | One key account signing receipt counts toward both annual and quarterly sales KPIs. Locking without the manager’s review receipt returns HTTP 409.                                                                                                                                                                                                   |
| **L2 · Rule Counterexamples**                              | [`network`](https://github.com/evidence-modeling/example-network) (Website Redesign and Source Files)                                  | Check deposit, approval and final payment requirements and the limit of two free revisions across a 17-step journey.                                                                                                                                                                                                                                 |
| **L2 · Usage Billing**                                     | [`saas-usage-billing`](https://github.com/evidence-modeling/example-saas-usage-billing) (SaaS Usage Billing)                           | Aggregate usage by cycle, price tiered overage, suspend delinquent accounts, and resume after payment.                                                                                                                                                                                                                                               |
| **L3 · Evidence Review**                                   | [`insurance-claim`](https://github.com/evidence-modeling/example-insurance-claim) (Insurance Claims)                                   | Cross-check reports, assessments, and invoices, calculate capped payouts and reconsider denied claims after supplementation.                                                                                                                                                                                                                         |
| **L3 · Multi-Contract Collaboration & Evidence Role-Play** | [`column-subscription`](https://github.com/evidence-modeling/example-column-subscription) (Column Subscription Ecosystem)              | Decoupled `role.payment-proof` fulfilled via `plays_role` across third-party transfer and prepaid deduction channels; `pre_contract` proposal & sample threshold, cross-contract royalty settlement, self-managed editor goal resubmission & weekly review, 24-hour expiration gate, and discontinuation refund with `breach_compensation` boundary. |
| **L3 · Shared Subject & Roles**                            | [`video-vip-membership`](https://github.com/evidence-modeling/example-video-vip-membership) (Video VIP Membership)                     | Shared plan subject matter; `Party → role.party` multi-role identity; `Evidence → role.evidence` auto-debit fulfillment across periods without virtual steps; `role.domain` / `third_party` `capability-output` bindings for entitlement windows and payment traces; multi-period renewal and HTTP 422 cooling-off refund branch.                    |
| **L3 · Cross-Contract Settlement**                         | [`freight-dispatch`](https://github.com/evidence-modeling/example-freight-dispatch) (Freight Dispatch)                                 | Settlement contract referencing transport unloading & sign-off receipts; comparing 8h early delivery (`85,000`) vs. 26h late deduction (`80,000`).                                                                                                                                                                                                   |
| **L3 · Multi-Channel Negotiation**                         | [`multi-channel-retail`](https://github.com/evidence-modeling/example-multi-channel-retail) (Multi-Channel Retail)                     | Price a multi-SKU basket, or negotiate two rounds of B2B offers. Both channels sign the same order contract; acceptance verifies that clients cannot override negotiated terms.                                                                                                                                                                      |
| **L3 · Domain Aggregates and Cross-Context Journeys**      | [`home-renovation`](https://github.com/evidence-modeling/example-home-renovation) (Home Renovation Bidding and Delivery)               | Start a design tender from the property URI, then sign and accept the winning proposal with owner-scoped writes and aggregate ETags.                                                                                                                                                                                                                 |
| **L3 · Async Testing**                                     | [`lab-testing-commission`](https://github.com/evidence-modeling/example-lab-testing-commission) (Third-Party Testing Commission)       | Qualification and custody gates, delegated callbacks and result polling, and retesting tied to the original sample.                                                                                                                                                                                                                                  |
| **L4 · Multi-Party Settlement**                            | [`outpatient-dispensing`](https://github.com/evidence-modeling/example-outpatient-dispensing) (Prescription Transfer & Coverage)       | Trace an external prescription across three agreements. Reuse the insurer’s decision as proof of the fund share and verify the personal balance before dispensing.                                                                                                                                                                                   |

<script setup>
import DemoFilm from '../../.vitepress/theme/DemoFilm.vue'
</script>

## Four questions about a paid column {#subscription}

Open `column-subscription` and choose a question. The Yunqiao change runs in a separate copy. The other three demonstrations use the original example.

<DemoFilm selectable scene="subscription-proof" title="Who can prove the ¥39 payment?">
  The publisher bills the subscriber. The payment service or prepaid issuer supplies proof. The subscriber records receipt and the publisher verifies it before granting access.
</DemoFilm>

<DemoFilm selectable scene="payment-channel" title="Can you add Yunqiao and keep both payment methods?">
  In a copy of the example, add a mandate, payment instruction and transfer receipt for Yunqiao. Replay all three paths separately. Each uses the original bill, ¥39 amount and 24-hour window. The Yunqiao receipt ID check remains unresolved.
</DemoFilm>

<DemoFilm selectable scene="royalty" title="Why does the author receive ¥8.40?">
  Two separate payments of ¥39 total ¥78. The author earns 30%, or ¥23.40. After a ¥15 advance, the settlement receipt records a payment of ¥8.40.
</DemoFilm>

<DemoFilm selectable scene="discontinued-refund" title="Who gets a refund when publication stops?">
  The author pays the publisher a ¥100 penalty under the author agreement. Under the subscription contract, the publisher refunds ¥39 to the reader. Each payment has its own receipt.
</DemoFilm>

## Engineering Workflows

- The ingestion playground provides public contract clauses, a service blueprint and a spoken requirement for drafting practice. [Ingestion playground README](https://github.com/evidence-modeling/example-ingestion-playground#readme)
- Order evolution compares `v1` with `v2` and exercises regression and Definition of Done gates. [Order evolution README](https://github.com/evidence-modeling/example-order-evolution#readme)
- Scoped freight acceptance checks settlement with a waybill dependency on a separate HTTP endpoint. [Freight dispatch README](https://github.com/evidence-modeling/example-freight-dispatch#readme)
- The complete procurement application provides the service and browser acceptance entry point. [Procurement README](https://github.com/evidence-modeling/example-commodity-rfp#readme)

For order evolution and freight acceptance, use Node.js 22.22.2 or newer in the 22.x line. From each example repository root, run `scripts/install-evidence` and `scripts/evidence --version`. The output must match `evidence/<version>` for the exact version in the root `.evidence-cli-version`. Follow the example’s README for its commands and test setup.

## Procurement with TypeScript, HTTP and MSW

This offline replay uses the published procurement model. Open that model’s workspace root and use an installed CLI. Merge the following options into `.evidence/config.json` to generate all three development targets. For HTTP alone, set `"development": {"mock": ["http"]}`. For the full application, follow its repository instructions. [Procurement README](https://github.com/evidence-modeling/example-commodity-rfp#readme)

```json
{
  "delivery": {
    "development": {
      "types": ["typescript"],
      "mock": ["http", "msw"]
    }
  }
}
```

```sh
evidence export
evidence export --verify
```

### Read the TypeScript types

Place the downstream snippets beside `.evidence/`. OpenAPI 3.1 defines the types, with HAL for success and Problem Details for errors.

```ts
import type { operations } from './.evidence/delivery/development/types/api';

type Sign = operations['signContractCommodityOrder'];
type Input = Sign['requestBody']['content']['application/json'];
type Order = Sign['responses'][201]['content']['application/hal+json'];
type Problem = Sign['responses'][422]['content']['application/problem+json'];

const input: Input = { sku: 'cotton-01', quantity: 3, unit_price_minor: 1500 };
const receipt = (order: Order) => [order.id, order.signed_at, order.total_amount_minor];
const field = (problem: Problem) => problem.errors?.[0]?.pointer;
```

Adding `id`, `signed_at` or `total_amount_minor` to the `input` literal should fail type checking. The service must still reject forbidden fields at runtime. You can also point an external generator directly at `.evidence/delivery/release/openapi.json`.

### Replay over HTTP alone

```sh
evidence mock --flow direct-order --port 4010
```

In another Bash terminal, use `jq` to read the role and request body for `direct-order#sign`. The request orders three units of `cotton-01` at 1,500 minor units each.

```sh
scenarios=.evidence/delivery/development/mock/scenarios.json
base=http://127.0.0.1:4010
flow=direct-order
sign=$(jq -ce --arg id "$flow" '.data.flows[] | select(.flowId == $id) | .steps[0]' "$scenarios")
curl -i "$base/commodity-orders" \
  -H 'X-Evidence-Session: demo' \
  -H "X-Evidence-Role: $(jq -r '.roleRef' <<< "$sign")" \
  -H 'Content-Type: application/json' -H 'Idempotency-Key: order-1' \
  --data "$(jq -c '.request.body' <<< "$sign")"
```

Expect `201`, `X-Evidence-Mock: 1` and a total of `4500`. Check that `Location` and `_links.self.href` identify the same order. For `direct-order#bill#discover`, read that order using the billing role from the next step in the same session. Then reset the session.

```sh
next=$(jq -ce '.data.flows[] | select(.flowId == "direct-order") | .steps[1]' "$scenarios")
curl -i "$base$(jq -r '.request.path' <<< "$next")" \
  -H 'X-Evidence-Session: demo' -H "X-Evidence-Role: $(jq -r '.roleRef' <<< "$next")"
curl -i -X POST -H 'X-Evidence-Session: demo' "$base/__evidence/reset"
```

### Use MSW in the consuming project

Install `msw@2` as a development dependency in the consuming project. This Node example uses TypeScript ESM with JSON imports and `resolveJsonModule` enabled. The HTTP mock can stay offline.

```ts
import { setupServer } from 'msw/node';
import { handlersFor, reset } from './.evidence/delivery/development/mock/msw/handlers';
import scenarios from './.evidence/delivery/development/mock/scenarios.json' with { type: 'json' };

const baseUrl = 'http://127.0.0.1:4010';
const flowId = 'direct-order';
const handlers = handlersFor({ scenarios, baseUrl, flowId, session: 'demo' });
const server = setupServer(...handlers);
server.listen({ onUnhandledRequest: 'error' });
try {
  const step = scenarios.data.flows.find((f) => f.flowId === flowId)!.steps[0]!;
  const res = await fetch(`${baseUrl}/commodity-orders`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Idempotency-Key': 'order-1',
      'X-Evidence-Role': step.roleRef!,
    },
    body: JSON.stringify(step.request.body),
  });
  console.log(res.status, res.headers.get('X-Evidence-Mock'), await res.json());
  reset(handlers);
} finally {
  server.close();
}
```

For a browser app, run `pnpm exec msw init public --save` in your project, adjusting the public directory as needed. Import `setupWorker` from `msw/browser` and create `const worker = setupWorker(...handlers)` with the same handlers. Call `await worker.start()` before the first request and `worker.stop()` on teardown. Register only in development. The factory handles requests within the configured API base URL. Use `reset(handlers, 'demo')` for a named session.

### Compare results across adapters

Find flows in `data.flows` in `mock/scenarios.json` and check `data.unsupported` for affected steps, reasons and origins. To switch HTTP flows, stop the server with `Ctrl+C`, change `--flow`, restart and repeat the signing request with the matching Bash `flow`. For MSW, change `flowId` and recreate the handlers.

- For `direct-order__neg__sign__input-forbidden-field-total_amount_minor`, the first request supplies a forbidden total. Expect `422`, `input.forbiddenField` and `errors[0].pointer` set to `/total_amount_minor` in both adapters. In `direct-order`, changing the quantity or skipping a step gives a development diagnostic and leaves the session in place.
- For other flows, send each step in prerequisite order. In `order-from-quotation` first request and receive a quote, then follow the signing link for 12 units at 1,250 each, totaling 15,000. In `direct-order__neg__bill__state-duplicate-singleton`, repeat billing after the first bill to get `409` and `state.conflict`.

To switch to the real service, stop the mock or interception, remove development headers and use the test deployment’s address and credentials. Verify the service with Bruno and [Evidence HTTP acceptance](../how-to/ci-gates). Keep UI tests in the product repository.

## Independent snapshot verification

The independent workflow checks each selected commit in a fresh checkout. It installs the exact CLI version for the run and verifies declared model scopes, flows, story bytes and exported artifacts. Material-only workspaces get an integrity check. Run it manually for a lock key or `all`, or open the scheduled run and download the per-example result and log. Application and browser tests run in the example repositories, whose Actions links appear in each result. [Evidence example verification](https://github.com/evidence-modeling/Evidence/actions/workflows/examples.yml)

## Recommended Study Path

1. **Start with `commodity-rfp`** — learn Contexts and Request/Confirmation pairs. Compare direct and quoted signing to see which terms the caller submits and when a quotation is required, then check the CEL total and HTTP 422 override rejection.
2. **Inspect `performance-agreement`** — follow a deal in the CRM from signing to quarterly and annual KPI credit, see how the receipt references both goal confirmations, and check why locking requires a review (`rule.review-before-lock` / HTTP 409).
3. **Explore `video-vip-membership`** — run this command from the model root to see `plays_role` and `capability-output`:
   ```sh
   evidence story --flow purchase-and-activate
   ```
   Steps 1–2 surface both contextual roles and the shared underlying party (`个人会员（订阅用户）`, `续费订户（订阅用户）`), while steps 7 and 12 annotate `自动代扣确认（扮演：充值确认）`, resolve first-period and renewal recharge requests independently, and display `capability-output` fields from the payment channel and entitlement calculator.
4. **Explore `freight-dispatch`** — open it in the desktop workbench, play `on-time-settlement` to step 8, and compare `late-settlement` alongside local What-If breach hypotheses.
5. **`outpatient-dispensing`** — Follow `insured-pickup` from the hospital to the pharmacy and the insurance agency. Check why a ¥120 purchase with ¥80 in fund coverage still needs a ¥40 payment receipt before dispensing.
