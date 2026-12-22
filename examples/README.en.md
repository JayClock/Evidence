# Graded Fulfillment Modeling Examples

[中文](README.md) · [Back to Home](../README.en.md) · [Online Handbook](https://jayclock.github.io/Evidence/en/guide/examples)

Each business workspace has its model and exported story report. A full export publishes self-contained OpenAPI 3.1, an offline Scalar reference, one card per capability, tasks, operation guidance, an HTTP acceptance plan and a Bruno handoff. Start at the workspace’s `.evidence/INDEX.md`.

Build the unified CLI once from the repository root:

```sh
pnpm install
pnpm nx build cli
```

In the desktop workbench, choose **Open Local Project** (`Cmd/Ctrl+O`) and open any example directory (the folder containing `.evidence/`) to inspect the canvas, play stories, and simulate What-If breach hypotheses.

## Frontend integration

Find the OpenAPI entry in each workspace's `.evidence/INDEX.md` and generate request and response types from it. Start at `GET /`. Check available actions in the current role’s `_links`. Link titles can inform your labels. Read collection items from `_embedded` and follow `next` for subsequent pages. Map `errors[].pointer` in `application/problem+json` responses to form fields when present. Display pointer-free errors at the operation level. Use stories and field ownership in `interactions.md` to write tests in your product repository. Your team decides which readable fields to display.

New workspaces default to Bearer authentication and offset pagination. The commodity, retail, freight and order evolution reference services explicitly enable role and actor headers for local testing. Commodity RFP and column subscription demonstrate cursor pagination. See [client migration](../apps/docs/en/architecture/api-projection.md).

## Business Examples

| Level                                                      | Workspace                                                            | Modeling Patterns & Verification Focus                                                                                                                                                                                                                                                                                                               | Artifacts                                                                                                                                      |
| ---------------------------------------------------------- | -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| **L1 · Starter**                                           | [Commodity RFP & Order](commodity-rfp/README.md)                     | Both signing paths accept the SKU, quantity and unit price. Quoted signing also requires the quotation’s action link. CEL calculates the total. HTTP 422 rejects overrides. The example includes third-party evidence placeholders.                                                                                                                  | [Story](commodity-rfp/.evidence/stories/story.md) · [OpenAPI](commodity-rfp/.evidence/delivery/release/openapi.json)                           |
| **L2 · Time Windows**                                      | [Venue Booking & Cancellation](venue-booking-cancellation/README.md) | Tiered refunds at 72 and 24 hours, no cancellation after check-in, and upgrades with compensation for overbooking.                                                                                                                                                                                                                                   | [Story](venue-booking-cancellation/.evidence/stories/story.md) · [OpenAPI](venue-booking-cancellation/.evidence/delivery/release/openapi.json) |
| **L2 · 1-to-Many**                                         | [Sprint Delivery](sprint-delivery/README.md)                         | Claiming a sprint backlog once and recording multiple user story confirmations with uniqueness & window completion rules.                                                                                                                                                                                                                            | [Story](sprint-delivery/.evidence/stories/story.md) · [OpenAPI](sprint-delivery/.evidence/delivery/release/openapi.json)                       |
| **L2 · Many-to-1**                                         | [Sales Performance Agreement](performance-agreement/README.md)       | One key account signing receipt counts toward both annual and quarterly sales KPIs. Locking without the manager’s review receipt returns HTTP 409.                                                                                                                                                                                                   | [Story](performance-agreement/.evidence/stories/story.md) · [OpenAPI](performance-agreement/.evidence/delivery/release/openapi.json)           |
| **L2 · Rule Counterexamples**                              | [Website Redesign and Source Files](network/README.md)               | Follow a 17-step journey to check deposit, approval and final payment requirements and the two-round limit on free revisions.                                                                                                                                                                                                                        | [Story](network/.evidence/stories/story.md) · [OpenAPI](network/.evidence/delivery/release/openapi.json)                                       |
| **L2 · Usage Billing**                                     | [SaaS Usage Billing](saas-usage-billing/README.md)                   | Aggregate usage by cycle, price tiered overage, suspend delinquent accounts, and resume after payment.                                                                                                                                                                                                                                               | [Story](saas-usage-billing/.evidence/stories/story.md) · [OpenAPI](saas-usage-billing/.evidence/delivery/release/openapi.json)                 |
| **L3 · Evidence Review**                                   | [Insurance Claims](insurance-claim/README.md)                        | Cross-check reports, assessments, and invoices, calculate capped payouts and reconsider denied claims after supplementation.                                                                                                                                                                                                                         | [Story](insurance-claim/.evidence/stories/story.md) · [OpenAPI](insurance-claim/.evidence/delivery/release/openapi.json)                       |
| **L3 · Multi-Contract Collaboration & Evidence Role-Play** | [Column Subscription Ecosystem](column-subscription/README.md)       | Decoupled `role.payment-proof` fulfilled via `plays_role` across third-party transfer and prepaid deduction channels; `pre_contract` proposal & sample threshold, cross-contract royalty settlement, self-managed editor goal resubmission & weekly review, 24-hour expiration gate, and discontinuation refund with `breach_compensation` boundary. | [Story](column-subscription/.evidence/stories/story.md) · [OpenAPI](column-subscription/.evidence/delivery/release/openapi.json)               |
| **L3 · Shared Subject & Roles**                            | [Video VIP Membership](video-vip-membership/README.md)               | Shared plan subject matter, `Party → role.party` multi-role identity, `Evidence → role.evidence` multi-period auto-debit role-playing, `capability-output` bindings for entitlement & payment traces, and HTTP 422 cooling-off refund branching.                                                                                                     | [Story](video-vip-membership/.evidence/stories/story.md) · [OpenAPI](video-vip-membership/.evidence/delivery/release/openapi.json)             |
| **L3 · Cross-Contract Settlement**                         | [Freight Dispatch](freight-dispatch/README.md)                       | Settlement contract referencing transport unloading & sign-off receipts; on-time vs. 26-hour late-delivery deduction & invoice comparison.                                                                                                                                                                                                           | [Story](freight-dispatch/.evidence/stories/story.md) · [OpenAPI](freight-dispatch/.evidence/delivery/release/openapi.json)                     |
| **L3 · Multi-Channel Negotiation**                         | [Multi-Channel Retail](multi-channel-retail/README.md)               | Multi-SKU pricing, B2B counteroffers, inherited signing terms, and overdue refunds.                                                                                                                                                                                                                                                                  | [Story](multi-channel-retail/.evidence/stories/story.md) · [OpenAPI](multi-channel-retail/.evidence/delivery/release/openapi.json)             |
| **L3 · Domain Aggregates and Cross-Context Journeys**      | [Home Renovation Bidding and Delivery](home-renovation/README.md)    | A public property read API, owner-scoped writes, a singleton floor plan, and aggregate ETags. Start design bidding under a property and carry its ID through signing and delivery.                                                                                                                                                                   | [Story](home-renovation/.evidence/stories/story.md) · [OpenAPI](home-renovation/.evidence/delivery/release/openapi.json)                       |
| **L3 · Async Testing**                                     | [Third-Party Testing Commission](lab-testing-commission/README.md)   | Qualification and custody gates, delegated callbacks and result polling, and retesting tied to the original sample.                                                                                                                                                                                                                                  | [Story](lab-testing-commission/.evidence/stories/story.md) · [OpenAPI](lab-testing-commission/.evidence/delivery/release/openapi.json)         |
| **L4 · Multi-Party Settlement**                            | [Prescription Transfer & Coverage](outpatient-dispensing/README.md)  | Trace an external prescription across three agreements. Reuse the insurer’s decision as proof of the fund share and verify the personal balance before dispensing.                                                                                                                                                                                   | [Journey](outpatient-dispensing/.evidence/stories/journeys.md) · [OpenAPI](outpatient-dispensing/.evidence/delivery/release/openapi.json)      |

## Engineering Workflows

- [Ingestion playground](workflows/ingestion-playground/README.md): draft from public contract clauses, a service blueprint, or an ambiguous spoken requirement.
- [Order evolution](workflows/order-evolution/README.md): run `pnpm example:order-evolution:diff` for the contract diff and `pnpm example:order-evolution:accept` for the regression and incremental gates.
- [Scoped service acceptance](freight-dispatch/README.md): use `pnpm example:freight-dispatch:accept-scoped` to test settlement while routing waybill dependencies to an HTTP stub.
- [Cross-language acceptance](commodity-rfp/README.md): run `pnpm example:commodity-rfp:accept-python` against the Python standard-library backend using the same acceptance plan.

## Verification & Service Testing

- **Verify all business workspaces** (naming rules, fulfillment actions, scoped static checks, story report sync, and byte-exact export verification):

```sh
pnpm examples:verify
```

- **Refresh exported reports or contracts after editing an example**:

```sh
pnpm evidence story --workspace examples/commodity-rfp --export
pnpm evidence export --workspace examples/commodity-rfp
```

- **Run black-box HTTP acceptance against your own test service**: start a service implementing the exported contract and point `TEST_URL` at it:

```sh
TEST_URL=http://127.0.0.1:8080
pnpm evidence test --workspace examples/freight-dispatch --filter late-settlement --target "$TEST_URL" --verbose
```

> [!TIP]
> Primary stories and breach branches often reuse the same initial document IDs. Reset your test service ledger between runs when comparing primary and branched flows (such as `on-time-settlement` and `late-settlement`).
