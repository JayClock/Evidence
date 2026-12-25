---
title: Lock Server-Side Derivation & Capability Outputs
description: Separate input provenance from capability outputs, author CEL derivation rules, and enforce server-computed values with HTTP 422 rejection checks.
docType: how-to
nxProjects:
  - evidence-cel
  - evidence-schema
nxTargets:
  - evidence-cel:test
covers:
  - libs/evidence-cel/src/index.ts
---

# Lock Server-Side Derivation & Capability Outputs

Server-side calculations—such as `quantity * unit_price_minor`, tiered late-delivery penalties, or entitlement expiration timestamps returned by a domain calculator—must never be overridable by an API caller. Evidence enforces this boundary through **field provenance classification**, **CEL rules / capability bindings**, and **explicit negative HTTP acceptance steps**.

## Step 1: Audit Key-Data Provenance & `capability-output`

Press `Cmd/Ctrl+1` to open the **Business Glossary**. Select a document and then a field to see its meaning and source. Turn on **Engineering information** to inspect technical names and CEL expressions. In the model, a `fact` becomes a request input or a result fact based on its evidence type. A `reference` becomes a contract term, a domain source, or preceding evidence based on its target.

| Field source or binding        | Meaning                                                                                          | Exposed in Request Input?                                                             |
| ------------------------------ | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------- |
| `request-input`                | External input genuinely supplied by the caller (e.g., `quantity`, `unit_price_minor`).          | Yes                                                                                   |
| `contract-term`                | An agreed term such as quantity or unit price.                                                   | The caller submits the agreed value at signing, including when accepting a quotation. |
| `domain-source`                | Attribute read from a domain context or subject matter record.                                   | No                                                                                    |
| `negotiation-source`           | Attribute captured on a pre-contract `rfp` or `proposal`.                                        | Pre-contract input only                                                               |
| `preceding-evidence`           | A field that references an earlier evidence record. Contracts cannot reference channel evidence. | Check the request schema. A reference alone does not make a field service-owned.      |
| `result-fact`                  | Outcome observed when confirming fulfillment (e.g., actual delivered count, confirmed time).     | Yes (on confirmation endpoint)                                                        |
| `capability-output`            | Output produced by a `role.domain` or `role.third_party` capability operation.                   | **No (stripped from request schema)**                                                 |
| `derived` (`derivedByRuleRef`) | Bound to a `derivation` CEL rule evaluated by the server.                                        | **No (stripped from request schema)**                                                 |

### Choosing Between Inline CEL `derivation` and `capability-output`

- **Use inline CEL `derivation`** for deterministic arithmetic, window deductions, date math, or collection rollups (e.g., `order.quantity * order.unit_price_minor`).
- **Use boundary role `capability-output`** when a calculation belongs to a domain engine or external gateway (such as `calculate_entitlement_window` on `role.entitlement-calculator` or `execute_auto_debit` on `role.payment-channel` in `video-vip-membership`). Declare `inputs`, `outputs`, `errors` (`409`/`422`/`502`/`503`), and `idempotency` via `upsert_entities`, link the role to the evidence with `upsert_relationships`, and bind the field using `upsert_entities` (`source.kind: "capability-output"`, with `createFromOutput: true` for new attributes).

::: warning Missing Provenance Blocks the API Stage Gate
Key attributes awaiting a provider, capability output, or derivation rule do not stop you from saving `.evidence/model/`, but they keep `isStageGateReady` closed until resolved.
:::

## Step 2: Bind a CEL Derivation Rule

In `commodity-rfp`, search the glossary for `total_amount_minor` on the Commodity Order. **Ask AI** prepares an editable, read-only question. If your model still needs a rule, return to field review in the engineering view to request and review the change.

> _"Bind `total_amount_minor` to a CEL derivation rule computing `quantity * unit_price_minor` and remove conflicting external input sources."_

Read the procurement model’s rule to check the binding, expression and target. [rule--order-total.json](https://github.com/evidence-modeling/example-commodity-rfp/blob/48bd63d77ef59af2b37171bc6e261b297c7f0557/.evidence/model/rules/rule--order-total.json)

- `bindings.order.ref` binds the CEL variable `order` to the Commodity Order entity UUID.
- `expression` evaluates exact integer minor-unit arithmetic (`order.quantity * order.unit_price_minor`).
- `target` writes the derived result back to `total_amount_minor`.

### Add installments through the deadline

When one request allows installments, no single receipt needs to cover the full amount. In the `grow_fulfillment` completion rule, use integer minor units in one currency. Include receipts confirmed exactly at the deadline:

```cel
confirmations.filter(c, c.confirmed_at <= request.expired_at).map(c, c.paid_minor_units).sum() >= request.requested_minor_units
```

For a request of 100, an initial 40 plus 60 at the deadline settles the balance. If the second receipt arrives one second later, only 40 counts. `sum()` accepts a list of CEL `int` values and returns 0 for an empty list. A non-integer element or a total outside the signed 64-bit range is an evaluation error, not proof of a shortfall.

## Step 3: Verify OpenAPI Stripping & Derived HTTP 422 Checks

Once exported, `total_amount_minor` appears in response payloads and story expectations, never as an accepted request input. To verify that the backend actively rejects tampering without authoring redundant negative steps inside stories, the acceptance compiler automatically derives `input.forbidden_field` flows from positive steps.

In `.evidence/acceptance/evidence-acceptance.json`, the derived flow `direct-order__neg__sign__input-forbidden-field-total_amount_minor` tests override rejection:

- **`inputs`**: submits `quantity: 3`, `unit_price_minor: 1500`, `sku: "cotton-01"`, and an adversarial read-only `total_amount_minor`;
- **`status`**: `422`;
- **`assertions`**: asserts `$.code == "input.forbiddenField"`.

From the workspace root, use the installed CLI to check the publication and run the derived rule check against your test service.

```sh
evidence export --verify
evidence test --rule input.forbidden_field --target "$TEST_URL"
```

Domain rule rejections (such as eligibility or ceiling checks) are declared via `counterexamples` on rules. Both `derivedByRuleRef` and `capability-output` attributes are omitted from caller request inputs (and capability-backed endpoints document capability errors such as `502`/`503`). If the test backend accepts client overrides or ignores capability error contracts (filterable with `--rule capability.error`), the acceptance runner fails immediately at that step. See [DSL & JSON Schemas](../reference/dsl-schema) for all rule kinds and capability options.
