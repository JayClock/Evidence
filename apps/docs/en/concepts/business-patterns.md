---
title: Business Patterns
description: Find a fulfillment structure by business intent, trace evidence in pinned stories, and confirm the amounts, deadlines, and responsibilities that apply.
docType: concept
covers:
  - libs/evidence-model-core/src/archetypes/catalog.ts
  - examples.lock.json
---

# Business Patterns

| Concept                   | Purpose                                                                                                                                                                                                                |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Modeling primitive        | Use contexts to set boundaries, roles to assign responsibility, requests to describe work due, confirmations to record outcomes, and rules to enforce conditions or calculations.                                      |
| Local fulfillment pattern | A reusable structure for one part of the workflow, identified by a stable `patternId`. Requesting a quote connects a request, a price proposal, and a decision to accept it.                                           |
| Business archetype        | A typical business sequence, identified by a stable `archetypeId`, that can combine several patterns. Goods procurement can combine a quotation and its validity window, then continue through signing and acceptance. |
| Full example              | An independently maintained workspace with concrete roles, terms, a model, and stories. Replay the cited steps to see which records support the structure.                                                             |

For how primitives represent obligations and evidence, see [Fulfillment Modeling and `plays_role`](./fulfillment-101).

## Use or decline a candidate {#using-candidates}

Matching returns read-only suggestions based on the business brief. Check `evidence` and `reason` first, then use the `spine`, `roles`, and questions to draft. Give confirmed model objects and the business material precedence. Adopt supported structures and leave unresolved amounts, deadlines, responsibilities, and acceptance outcomes as questions. If no candidate fits, draft from the material directly. [MCP tools and response fields](../reference/mcp-tools)

**Goods procurement.** For “request a quote before ordering,” adopt the quotation pattern and confirm whether the quoted or signed price governs and who can accept the quote. If it expires, confirm when the clock starts, when it ends, and what happens after expiry. The example’s 48 hours apply to that quotation. For “no quote needed, sign directly at a fixed price,” decline the quotation pattern and model direct signing. Check where the final contract gets its price and who can sign it.

**Equipment rental.** “Get a quote for equipment rental, bill usage monthly, and refund the deposit after the return inspection” supports a quotation, periodic billing, and a conditional refund. Confirm which record sets the price, how the monthly period is defined, who approves the usage, how much of the deposit is refundable, and what permits a deduction. Confirm who inspects the equipment and what record establishes the outcome. Decline third-party verification when the brief only calls for an inspection. If the existing model assigns internal acceptance, keep that assignment. The index has no full equipment-rental example for this combination.

## Browse patterns by business intent {#patterns}

Each story link uses the full commit SHA in [examples.lock.json](https://github.com/evidence-modeling/Evidence/blob/main/examples.lock.json). The numbers in link labels identify steps in the story report or end-to-end journey. Each association covers the structure supported by those steps. Use your own project material to establish terms. You can also [look up patterns by example](../guide/examples#patterns-by-example). Built-in matching works offline with no examples downloaded.

### Request a quote {#request-quote}

State the need, obtain a quote, and decide whether to accept it. Confirm whether the quotation or the contract fixes the price and which charges the quote covers. An agreed direct-signing path can skip this step.

- Commodity RFP and Order. The buyer specifies goods and quantity, and the supplier quotes the order. The quoted signing route then uses the quotation to form the order. [`commodity-rfp` · 1–2](https://github.com/evidence-modeling/example-commodity-rfp/blob/b9e77da43f7c7e404b15dece8906944b79976b42/.evidence/stories/story.md#story-order-from-quotation-procurement-negotiation)
- Website Redesign. The client describes the redesign, the studio quotes a price and delivery schedule, and the client accepts the quote by signing. The quote applies to the design scope at hand. [`network` · 1–3](https://github.com/evidence-modeling/example-network/blob/3d42a8d705ecbbd06e51a2f34396d103d2be3801/.evidence/stories/journeys.md#journey-journey.redesign-step-1)

### Sign directly {#direct-contract}

The parties agree to the final terms at signing. Confirm who can sign and what establishes the final price. If an entry point requires accepting a quote first, keep the quotation evidence in that sequence.

- Commodity RFP and Order. The direct signing route submits the SKU, quantity, and unit price, and the contract calculates the total. The example has a separate quoted signing route. [`commodity-rfp` · 1](https://github.com/evidence-modeling/example-commodity-rfp/blob/b9e77da43f7c7e404b15dece8906944b79976b42/.evidence/stories/story.md#story-direct-order)

### Validity window {#validity-window}

Confirm when a commitment can be accepted. Ask which event starts the clock, when acceptance closes, and how to handle expiry. Record quote validity, response deadlines, and post-signing fulfillment deadlines separately when they apply.

- Commodity RFP and Order. The inquiry and the quotation have separate deadlines measured from issuance. The quotation’s 48 hours are a term of this case. [`commodity-rfp` · 1–2](https://github.com/evidence-modeling/example-commodity-rfp/blob/b9e77da43f7c7e404b15dece8906944b79976b42/.evidence/stories/story.md#story-order-from-quotation-procurement-negotiation)
- Home Renovation Bidding. The design brief and the design plan have separate deadlines. These steps establish timing for the design proposal and leave the price unspecified. [`home-renovation` · 1–2](https://github.com/evidence-modeling/example-home-renovation/blob/1228df1161d845fd37ffa6a613bff461f33df078/.evidence/stories/story.md#story-design-bidding)
- Website Redesign. The quotation deadline follows the agreed validity period. The document records the proposed delivery date separately. [`network` · 2](https://github.com/evidence-modeling/example-network/blob/3d42a8d705ecbbd06e51a2f34396d103d2be3801/.evidence/stories/journeys.md#journey-journey.redesign-step-2)

### Itemized fulfillment {#itemized-delivery}

Record the results for individual items on an agreed list. Confirm what identifies an item, how to handle duplicates, and what partial completion allows.

- Sprint Delivery. The team claims one backlog and records two user stories separately before requesting acceptance. This applies where each result can be checked against the same backlog. [`sprint-delivery` · 2–7](https://github.com/evidence-modeling/example-sprint-delivery/blob/314a7628ae0b1598d76e83f7208aea250c73f425/.evidence/stories/story.md#story-complete-sprint-stories)

### Staged fulfillment {#staged-delivery}

Submit and confirm a stage result before moving on. Establish which prior confirmations unlock the next stage and who handles a failed review.

- Website Redesign. The deposit precedes the first draft, approval precedes final settlement, and the final payment receipt precedes source-file delivery. The terms of this commission govern each handoff. [`network` · 5–17](https://github.com/evidence-modeling/example-network/blob/3d42a8d705ecbbd06e51a2f34396d103d2be3801/.evidence/stories/journeys.md#journey-journey.redesign-step-5)

### Asynchronous fulfillment {#async-fulfillment}

Accept a request and deliver the result later. Confirm how the result is tied to the request, who reports completion, and how to handle pending or overdue work.

- Third-Party Testing Commission. After sample handoff, the test request returns HTTP 202. The callback gateway later issues a report tied to that sample. The callback and result link are choices of this case. [`lab-testing-commission` · 3–5](https://github.com/evidence-modeling/example-lab-testing-commission/blob/b081b91f107a7866d5b8b78a39550bfb58aa2dfe/.evidence/stories/story.md#story-standard-test-report)

### Periodic billing {#periodic-billing}

Aggregate usage or other billable records for the agreed period, calculate the charge, and confirm the bill. Confirm the period boundaries, measurement rules, prices, and who issues the bill.

- SaaS Usage Billing. The billing request aggregates two records for the same period, then the bill applies the included quota and overage tiers. The subscription sets that quota and those prices. [`saas-usage-billing` · 2–7](https://github.com/evidence-modeling/example-saas-usage-billing/blob/7980deffa58be3d91ce9dbe10587741452e0d23e/.evidence/stories/story.md#story-within-quota-and-overage-paid)

### Conditional refund {#conditional-refund}

Use the agreed triggers and the original payment record to determine eligibility, deductions, and who refunds whom. Confirm which evidence triggers the refund and who can confirm the amount and payment.

- Venue Booking. The cancellation request refers to the deposit receipt, and the venue calculates the return from a time tier. Those tiers apply to this booking. [`venue-booking-cancellation` · 3–5](https://github.com/evidence-modeling/example-venue-booking-cancellation/blob/75002c49ebd375271cf2c4def855a2aedb7427e2/.evidence/stories/story.md#story-half-charge-at-24h)
- Column Subscription. When publication stops, the reader requests a refund against the original subscription receipt and the platform confirms payment. The reader’s refund and the author’s penalty follow their respective contracts. [`column-subscription` · 1–2](https://github.com/evidence-modeling/example-column-subscription/blob/b8813403f873013f179cf00379eea28c7e3cc94f/.evidence/stories/story.md#story-reader-discontinued-refund)

### Third-party verification {#third-party-verification}

Use material issued by an external party for a defined business decision. Confirm who can issue the evidence, how the parties check it, and which decision relies on it. An internal inspection can use the responsible internal role.

- Insurance Claims. The adjuster records the independent assessment and checks the incident identifier before the claim review. The assessment and the payout decision are confirmed in separate steps. [`insurance-claim` · 6–7](https://github.com/evidence-modeling/example-insurance-claim/blob/88a088ed3f6a5aa518140771ecf50ebdac3865ed/.evidence/stories/story.md#story-approved-claim-payout)

### Cross-contract reference {#cross-contract-reference}

Refer to original evidence from one contract in another. Confirm who owns it, who can reference it, its permitted use, and what happens if valid evidence is unavailable.

- Freight Dispatch. The freight settlement cites unloading and sign-off receipts from the carriage contract. This story covers on-time delivery. Late deductions follow the applicable settlement terms. [`freight-dispatch` · 1](https://github.com/evidence-modeling/example-freight-dispatch/blob/6fff7727de63a16739bd91760c2931d8d57b69bf/.evidence/stories/story.md#story-on-time-settlement)
