# evidence-canvas-interaction

`computeFulfillmentLayout(graph, density, boundaryNodes)` places signing channels,
consuming contracts and their providers from left to right. Domain contexts sit
below the contracts. Free parties align with the roles they play. Each context owns its cards directly. Collapsing a contract keeps its signing
channels visible.

Each request shares a row with its exclusive confirmations and proofs. Shared
results sit to the right, centred on the cards they cite. Boundary roles
straddle their contract. Libavoid routes model relationships, contract
signatories, and rule dependencies together, avoiding cards and separating
parallel edges. The layout is independent of the renderer.

Before computing a layout, call `await initCanvasRoutingRuntime()` once. Node
loads the packaged WASM by default. A bundled renderer can pass its emitted
WASM URL. After initialization, `computeFulfillmentLayout` remains synchronous.

| Module       | Responsibility                                                                  |
| ------------ | ------------------------------------------------------------------------------- |
| `ruler/`     | 1-2-5 step ladder and grid-aligned major/minor ticks for both axes.             |
| `engine/`    | Turns a `DomainGraph` into placed Contexts, fulfillment pairs, nodes and edges. |
| `selection/` | Fulfillment chain and neighbourhood highlights, plus Context scoping.           |

```bash
nx test evidence-canvas-interaction
nx build evidence-canvas-interaction
```
