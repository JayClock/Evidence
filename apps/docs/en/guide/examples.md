---
title: 8 Graded Examples
description: Tour all eight progressive modeling examples under examples/, from basic RFPs and multi-entry contracts to cross-contract plays_role and settlements.
docType: guide
nxProjects:
  - cli
nxTargets:
  - cli:build
covers:
  - examples/*/README.md
---

# 8 Graded Examples

The `examples/` directory contains eight progressive, runnable business workspaces. Every workspace ships complete `.evidence/model/` sources, rendered story reports (`.evidence/stories/story.md`), exported OpenAPI 3.1 contracts, and black-box HTTP acceptance suites continuously verified by `pnpm examples:verify`.

## Progression Overview

| Level                                                      | Workspace                                             | Patterns & Verification Focus                                                                                                                                                                                                                                                                                                                        |
| ---------------------------------------------------------- | ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **L1 · Starter**                                           | `commodity-rfp` (Commodity RFP & Order)               | Quoted vs. direct signing converging into one order; CEL total calculation; HTTP 422 override rejection; third-party evidence placeholders.                                                                                                                                                                                                          |
| **L2 · Multi-Entry**                                       | `home-renovation` (Home Renovation)                   | Multi-round proposal selection preserving round-2 IDs; custom design, package, and direct paths converging into one execution flow.                                                                                                                                                                                                                  |
| **L2 · 1-to-Many**                                         | `sprint-delivery` (Sprint Delivery)                   | Claiming a backlog once and registering multiple user story confirmations with uniqueness and window completion rules.                                                                                                                                                                                                                               |
| **L2 · Many-to-1**                                         | `performance-agreement` (Performance Agreement)       | Illustrates "KPI Agreement → Evidence → Cross-Period Reference": one handover receipt references and credits both annual and quarterly requests; prerequisite review gate rejects premature locking (HTTP 409).                                                                                                                                      |
| **L3 · Multi-Contract Collaboration & Evidence Role-Play** | `column-subscription` (Column Subscription Ecosystem) | Decoupled `role.payment-proof` fulfilled via `plays_role` across third-party transfer and prepaid deduction channels; `pre_contract` proposal & sample threshold, cross-contract royalty settlement, self-managed editor goal resubmission & weekly review, 24-hour expiration gate, and discontinuation refund with `breach_compensation` boundary. |
| **L3 · Shared Subject & Roles**                            | `video-vip-membership` (Video VIP Membership)         | Shared plan subject matter; `Party → role.party` multi-role identity; `Evidence → role.evidence` auto-debit fulfillment across periods without virtual steps; `role.domain` / `third_party` `capability-output` bindings for entitlement windows and payment traces; multi-period renewal and HTTP 422 cooling-off refund branch.                    |
| **L3 · Cross-Contract Settlement**                         | `freight-dispatch` (Freight Dispatch)                 | Settlement contract referencing transport unloading & sign-off receipts; comparing 8h early delivery (`85,000`) vs. 26h late deduction (`80,000`).                                                                                                                                                                                                   |
| **L3 · Multi-Channel Negotiation**                         | `multi-channel-retail` (Multi-Channel Retail)         | Price a multi-SKU basket, or negotiate two rounds of B2B offers. Both channels sign the same order contract; acceptance verifies that clients cannot override negotiated terms.                                                                                                                                                                      |

## Verify All Eight Workspaces

From the repository root:

```sh
pnpm nx build cli
pnpm examples:verify
```

`examples:verify` verifies:

1. Domain naming rules and fulfillment action definitions across all 201 entities and 36 fulfillment actions;
2. Scoped `check`, `story --flow`, and `export --verify` commands documented in each example `README.md`;
3. Exact match between `.evidence/stories/story.md` and current model projections;
4. Byte-exact synchronization of all exported OpenAPI 3.1 and HTTP acceptance files.

## Recommended Study Path

1. **Start with `commodity-rfp`** — learn Contexts, Request/Confirmation pairs, CEL derivations, and HTTP 422 override rejection.
2. **Inspect `performance-agreement`** — see the founding "KPI Agreement → Evidence → Cross-Period Reference" insight in action (analogous to CRM goal tracking and quarterly/annual reviews): explore many-to-one crediting, cross-period confirmation references, and prerequisite review gates (`rule.review-before-lock` / HTTP 409).
3. **Explore `video-vip-membership`** — see unified `plays_role` projection and `capability-output` provenance in action:
   ```sh
   pnpm evidence story --workspace examples/video-vip-membership --flow purchase-and-activate
   ```
   Steps 1–2 surface both contextual roles and the shared underlying party (`个人会员（订阅用户）`, `续费订户（订阅用户）`), while steps 7 and 12 annotate `自动代扣确认（扮演：充值确认）`, resolve first-period and renewal recharge requests independently, and display `capability-output` fields from the payment channel and entitlement calculator.
4. **Explore `freight-dispatch`** — open it in the desktop workbench, play `on-time-settlement` to step 8, and compare `late-settlement` alongside local What-If breach hypotheses.
