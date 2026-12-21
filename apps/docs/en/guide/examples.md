---
title: Business Examples and Engineering Workflows
description: Explore business models and engineering workflows, from drafting and asynchronous callbacks to contract evolution and scoped acceptance.
docType: guide
nxProjects:
  - cli
nxTargets:
  - cli:build
covers:
  - examples/*/README.md
---

# Business Examples and Engineering Workflows

The `examples/` directory contains business examples from L1 to L4 and engineering workshops. Every workspace ships complete `.evidence/model/` sources, rendered story reports (`.evidence/stories/story.md`), self-contained OpenAPI 3.1 contracts, and black-box HTTP acceptance suites continuously verified by `pnpm examples:verify`.

## Business Examples

| Level                                                      | Workspace                                                   | Patterns & Verification Focus                                                                                                                                                                                                                                                                                                                        |
| ---------------------------------------------------------- | ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **L1 · Starter**                                           | `commodity-rfp` (Commodity RFP & Order)                     | Quoted vs. direct signing converging into one order; CEL total calculation; HTTP 422 override rejection; third-party evidence placeholders.                                                                                                                                                                                                          |
| **L2 · Time Windows**                                      | `venue-booking-cancellation` (Venue Booking & Cancellation) | Tiered refunds at 72 and 24 hours, no cancellation after check-in, and upgrades with compensation for overbooking.                                                                                                                                                                                                                                   |
| **L2 · 1-to-Many**                                         | `sprint-delivery` (Sprint Delivery)                         | Claiming a backlog once and registering multiple user story confirmations with uniqueness and window completion rules.                                                                                                                                                                                                                               |
| **L2 · Many-to-1**                                         | `performance-agreement` (Sales Performance Agreement)       | One key account signing receipt counts toward both annual and quarterly sales KPIs. Locking without the manager’s review receipt returns HTTP 409.                                                                                                                                                                                                   |
| **L2 · Usage Billing**                                     | `saas-usage-billing` (SaaS Usage Billing)                   | Aggregate usage by cycle, price tiered overage, suspend delinquent accounts, and resume after payment.                                                                                                                                                                                                                                               |
| **L3 · Evidence Review**                                   | `insurance-claim` (Insurance Claims)                        | Cross-check reports, assessments, and invoices, calculate capped payouts and reconsider denied claims after supplementation.                                                                                                                                                                                                                         |
| **L3 · Multi-Contract Collaboration & Evidence Role-Play** | `column-subscription` (Column Subscription Ecosystem)       | Decoupled `role.payment-proof` fulfilled via `plays_role` across third-party transfer and prepaid deduction channels; `pre_contract` proposal & sample threshold, cross-contract royalty settlement, self-managed editor goal resubmission & weekly review, 24-hour expiration gate, and discontinuation refund with `breach_compensation` boundary. |
| **L3 · Shared Subject & Roles**                            | `video-vip-membership` (Video VIP Membership)               | Shared plan subject matter; `Party → role.party` multi-role identity; `Evidence → role.evidence` auto-debit fulfillment across periods without virtual steps; `role.domain` / `third_party` `capability-output` bindings for entitlement windows and payment traces; multi-period renewal and HTTP 422 cooling-off refund branch.                    |
| **L3 · Cross-Contract Settlement**                         | `freight-dispatch` (Freight Dispatch)                       | Settlement contract referencing transport unloading & sign-off receipts; comparing 8h early delivery (`85,000`) vs. 26h late deduction (`80,000`).                                                                                                                                                                                                   |
| **L3 · Multi-Channel Negotiation**                         | `multi-channel-retail` (Multi-Channel Retail)               | Price a multi-SKU basket, or negotiate two rounds of B2B offers. Both channels sign the same order contract; acceptance verifies that clients cannot override negotiated terms.                                                                                                                                                                      |
| **L3 · Async Testing**                                     | `lab-testing-commission` (Third-Party Testing Commission)   | Qualification and custody gates, delegated callbacks and result polling, and retesting tied to the original sample.                                                                                                                                                                                                                                  |
| **L4 · Multi-Party Settlement**                            | `outpatient-dispensing` (Prescription Transfer & Coverage)  | Trace an external prescription across three agreements. Reuse the insurer’s decision as proof of the fund share and verify the personal balance before dispensing.                                                                                                                                                                                   |

<script setup>
import DemoFilm from '../../.vitepress/theme/DemoFilm.vue'
</script>

## Four questions about a paid column {#subscription}

Open `examples/column-subscription` and choose a question. The Yunqiao change runs in a separate copy. The other three demonstrations use the original example.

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

- [Ingestion playground](https://github.com/JayClock/Evidence/tree/main/examples/workflows/ingestion-playground/README.md): draft from public contract clauses, a service blueprint, or an ambiguous spoken requirement.
- [Order evolution](https://github.com/JayClock/Evidence/tree/main/examples/workflows/order-evolution/README.md): run `pnpm example:order-evolution:diff` for the contract diff and `pnpm example:order-evolution:accept` for the regression and incremental gates.
- [Scoped service acceptance](https://github.com/JayClock/Evidence/tree/main/examples/freight-dispatch/README.md): use `pnpm example:freight-dispatch:accept-scoped` to test settlement while routing waybill dependencies to an HTTP stub.
- [Cross-language acceptance](https://github.com/JayClock/Evidence/tree/main/examples/commodity-rfp/README.md): run `pnpm example:commodity-rfp:accept-python` against the Python standard-library backend using the same acceptance plan.

## Verify the Example Library

From the repository root:

```sh
pnpm nx build cli
pnpm examples:verify
```

`examples:verify` verifies:

1. Domain naming and fulfillment action definitions;
2. Scoped `check`, `story --flow`, and `export --verify` commands in each business example README;
3. Exact match between `.evidence/stories/story.md` and current model projections;
4. Byte-exact synchronization of all exported OpenAPI 3.1 and HTTP acceptance files;
5. Non-empty drafting materials and a valid diff between both order-evolution workspaces.

## Recommended Study Path

1. **Start with `commodity-rfp`** — learn Contexts and Request/Confirmation pairs. Compare direct and quoted signing to see which terms the caller submits and when a quotation is required, then check the CEL total and HTTP 422 override rejection.
2. **Inspect `performance-agreement`** — follow a deal in the CRM from signing to quarterly and annual KPI credit, see how the receipt references both goal confirmations, and check why locking requires a review (`rule.review-before-lock` / HTTP 409).
3. **Explore `video-vip-membership`** — see unified `plays_role` projection and `capability-output` provenance in action:
   ```sh
   pnpm evidence story --workspace examples/video-vip-membership --flow purchase-and-activate
   ```
   Steps 1–2 surface both contextual roles and the shared underlying party (`个人会员（订阅用户）`, `续费订户（订阅用户）`), while steps 7 and 12 annotate `自动代扣确认（扮演：充值确认）`, resolve first-period and renewal recharge requests independently, and display `capability-output` fields from the payment channel and entitlement calculator.
4. **Explore `freight-dispatch`** — open it in the desktop workbench, play `on-time-settlement` to step 8, and compare `late-settlement` alongside local What-If breach hypotheses.
5. **`outpatient-dispensing`** — Follow `insured-pickup` from the hospital to the pharmacy and the insurance agency. Check why a ¥120 purchase with ¥80 in fund coverage still needs a ¥40 payment receipt before dispensing.
