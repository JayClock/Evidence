# evidence-canvas-interaction

`computeFulfillmentLayout(graph, density, boundaryNodes)` places signing channels,
consuming contracts and their providers from left to right. Domain contexts sit
below the contracts. Free parties align with the roles they play. Context hierarchy
remains available for collapse and scope even when frames sit side by side.

Each request shares a row with its exclusive confirmations and proofs. Shared
results sit to the right, centred on the cards they cite. Boundary roles
straddle their contract. An orthogonal router connects model relationships and
contract signatories through the spaces between cards. All geometry is pure
TypeScript and independent of the renderer.

| Module       | Responsibility                                                                  |
| ------------ | ------------------------------------------------------------------------------- |
| `ruler/`     | 1-2-5 step ladder and grid-aligned major/minor ticks for both axes.             |
| `engine/`    | Turns a `DomainGraph` into placed Contexts, fulfillment pairs, nodes and edges. |
| `selection/` | Fulfillment chain and neighbourhood highlights, plus Context scoping.           |

```bash
nx test evidence-canvas-interaction
nx build evidence-canvas-interaction
```
