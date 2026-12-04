# Lock Server-Side Derivation with CEL

Calculations such as `quantity * unit_price_minor` or tiered late-delivery penalties must never be overridable by an API caller. Evidence enforces server-side derivation discipline through **field provenance classification**, **CEL derivation rules**, and **explicit negative HTTP acceptance steps**.

## Step 1: Audit Key-Data Provenance

Press `Cmd/Ctrl+1` to open the **Total Ledger** and expand any document's fields. Every key attribute displays its classified provenance:

| Provenance           | Meaning                                                                                 | Exposed in Request Input?             |
| -------------------- | --------------------------------------------------------------------------------------- | ------------------------------------- |
| `request-input`      | External input genuinely supplied by the caller (e.g., `quantity`, `unit_price_minor`). | Yes                                   |
| `contract-term`      | Fixed parameter carried from the parent contract (e.g., plan duration, base freight).   | No (projected from contract)          |
| `domain-source`      | Attribute read from a domain context or subject matter record.                          | No                                    |
| `preceding-evidence` | Identifier or value inherited from an earlier document (e.g., chosen quotation ID).     | By link/path parameter only           |
| `result-fact`        | Outcome observed when confirming fulfillment (e.g., actual delivered count, trace ID).  | Yes (on confirmation endpoint)        |
| `derivedByRuleRef`   | Bound to a `derivation` CEL rule evaluated by the server.                               | **No (stripped from request schema)** |

::: warning Missing Provenance Blocks the API Stage Gate
Key attributes awaiting a provider or derivation rule do not stop you from saving `.evidence/model/`, but they keep `isStageGateReady` closed until resolved.
:::

## Step 2: Bind a CEL Derivation Rule

In `examples/commodity-rfp`, locate `total_amount_minor` on the Commodity Order. Use the field's AI action to bind the derivation rule and strip conflicting request inputs:

> _"Bind `total_amount_minor` to a CEL derivation rule computing `quantity _ unit_price_minor` and remove conflicting external input sources."\*

Here is the actual rule file shipped in `examples/commodity-rfp`:

<<< @/../../examples/commodity-rfp/.evidence/model/rules/rule--order-total.json

- `bindings.order.ref` binds the CEL variable `order` to the Commodity Order entity UUID.
- `expression` evaluates exact integer minor-unit arithmetic (`order.quantity * order.unit_price_minor`).
- `target` writes the derived result back to `total_amount_minor`.

## Step 3: Verify OpenAPI Stripping & HTTP 422 Negative Steps

Once exported, `total_amount_minor` appears in response payloads and story expectations, never as an accepted request input. To verify that the backend actively rejects tampering, include an explicit negative step in your story.

In `examples/commodity-rfp/.evidence/model/stories/story--direct-order.json`, step `reject-price-override` tests override rejection:

- **`inputs`**: submits `quantity: 3`, `unit_price_minor: 1500`, and an adversarial `total_amount_minor: 1`;
- **`expectedStatus`**: `422`;
- **`expect`**: asserts `$.error == "INVALID_INPUT"`.

Verify both export parity and live service behavior:

```sh
pnpm evidence export --workspace examples/commodity-rfp --verify
pnpm evidence test --workspace examples/commodity-rfp --filter direct-order --target "$TEST_URL"
```

If the test backend silently accepts or trusts the client-supplied total, the acceptance runner fails immediately at that step. See [DSL & JSON Schemas](../reference/dsl-schema) for all CEL rule kinds and value types.
