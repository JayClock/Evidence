# evidence-canvas-interaction

`computeFulfillmentLayout(graph, projection?)` preserves the fulfillment
layout inside `contract` and `pre_contract` Contexts. Each request shares a row
with its exclusive confirmations and proofs. Shared results sit to the right,
centred on the cards they cite, and boundary roles straddle their Context.
Collapsing a contract keeps its signing channels visible.

WebCola synchronously lays out cards within `domain` Contexts and arranges all
Context frames, external parties, and loose cards together in two dimensions.
Then `libavoid-js` routes model relationships, contract signatories, and rule
dependencies orthogonally, avoiding cards and separating parallel edges. The
layout is independent of the renderer and its presentation lens.

Before computing a layout, call `await initCanvasRoutingRuntime()` once. Node
loads the packaged WASM by default. A bundled renderer can pass its emitted
WASM URL. After initialization, `computeFulfillmentLayout` remains synchronous.

| Module       | Responsibility                                                                  |
| ------------ | ------------------------------------------------------------------------------- |
| `engine/`    | Turns a `DomainGraph` into placed Contexts, fulfillment pairs, nodes and edges. |
| `selection/` | Fulfillment chain and neighbourhood highlights, plus Context scoping.           |

```bash
nx test evidence-canvas-interaction
nx build evidence-canvas-interaction
```
