---
title: Backend implementation of two signing paths
description: Use one capability card, OpenAPI and independent obligations to implement direct and quoted signing, including authorization, totals, rejection and readback.
docType: how-to
targetsExempt: true
---

# Backend implementation of two signing paths

Both paths can share the total calculation. They cannot share a requirement that a quotation must already exist. Implement the two write operations and their rejection paths before the workbench design is final.

## Claim the service work

Start with the [shared release index](../concepts/parallel-development#start) and [handoff #50](https://github.com/evidence-modeling/example-commodity-rfp/blob/f1894b673524f0155cd0de85306c19b395f24c0f/docs/signing-handoff.md). Read only the plan, manifest and signing card in `delivery/implementation/`, the two POSTs and response schemas in `delivery/release/openapi.json`, and the relevant obligations in `acceptance/evidence-acceptance.json`. Run commands at the **example repository root**. Lookup needs only Bash and jq.

```sh
for flow in direct-order order-from-quotation; do
  scripts/tasks "$flow" "$flow#sign" |
    jq '.batches[].tasks[] | select(.responsibility == "service")
      | {taskId, card, requires, prerequisites, obligations, gaps}'
done
```

Use the full service task ID (prefix `implementation-task-22479d54`) in `plan.json`. Its `requires` identifies engineering dependencies. The script's `prerequisites` describe the business data for each call. While quotation storage is unavailable, implement terms and input tests, but do not claim the linked write works.

## Follow the request to storage

1. Select `data.cases[]` on the card by `flowId + occurrenceId`. Match `step.route.operationId` to the operation and use its `pointer` to find OpenAPI `parameters`, `requestBody` and `responses`. Use `step.fields` and `data.rules` for field ownership. A response example is not an input schema. Check the principal and resource scope before validating inputs.
2. `direct-order#sign` → `signContractCommodityOrder` → `POST /commodity-orders`. Require the contractual `Idempotency-Key`, not a quotation. Under `backend/src/main/java/dev/evidence/commodity/`, follow `OrderService.sign` to `OrderStore`. Check replay and reuse of a key with different parameters.
3. `order-from-quotation#sign` → `sign-from-proposal.quotationContractCommodityOrder` → `POST /inquiries/{inquiryId}/quotation/commodity-orders`. The inquirer needs a quotation and discovers the action at `order-from-quotation#sign#discover`. Inspect how `InquiryService.sign` scopes and locks the read, checks terms, writes the order and links the quotation in one transaction. Check the inclusive time window and matching unit price in `rule.quoted-price`. Test concurrent attempts for duplicate orders. A hidden button is not enforcement.
4. Both callers supply SKU, quantity and unit price. The service generates `id`, `signed_at` and `total_amount_minor`, multiplying in fen under `rule.order-total`. Compare `Order.Terms.totalMinor` and `Hal.terms` with creation and subsequent detail reads. This is the quoted request body, not the response:

```json
{ "sku": "cotton-01", "quantity": 12, "unit_price_minor": 1250 }
```

## Sample handoff and verification

Give the client and tester a PR with the running revision, both operations, redacted requests, responses and readbacks. **Expected results:** direct 3 × 1,500 = 4,500 fen; quoted 12 × 1,250 = 15,000 fen with `ev:proposal`. Both require `201` and `Location`. Include `422` for missing `quantity` or a supplied `total_amount_minor`, `403` for the wrong role and `404` for another principal's quoted instance. Report observed values separately; never change an assertion to fit a failure.

Prepare the JDK, Maven, Docker Compose, Node.js and npm per the [example README](https://github.com/evidence-modeling/example-commodity-rfp/blob/fe4d5aef366a328a4d332c707c046b2aedf9ad5a/README.md). Install the pinned CLI and check publication before engineering and live service checks:

```sh
scripts/install-evidence
scripts/evidence --version
scripts/evidence export --verify
```

```sh
mvn -f backend/pom.xml test -Dtest=OrderTest,InquiryTest,RepresentationTest
scripts/accept
```

Attach unit results, the [run report and omissions](./parallel-acceptance#report) and rerun commands. Claim a service behavior only after its obligations ran and passed, writes matched reads and rejections were correct. The [client still needs integration](./parallel-frontend).

**Blockers.** The example's `Inquiry.requireMatchingTerms` also checks SKU and quantity. Do not promote this to a universal rule. Ask the business owner before allowing changes. For a pending-signature count, ask product for [read scope and missing-value semantics](./parallel-product#read-request) and the business owner for visibility rules. Do not infer totals from one page or invent a filter contract. Neither decision blocks the specified signings.
