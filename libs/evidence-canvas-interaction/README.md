# evidence-canvas-interaction

`computeFulfillmentLayout(graph, density, boundaryNodes)` places signing channels,
consuming contracts and their providers from left to right. Domain contexts sit
below the contracts. Free parties align with the roles they play. Context hierarchy
remains available for collapse and scope even when frames sit side by side.

Each request has a peer frame containing its local confirmations and proofs.
Standard and expanded views also expose timeline coordinates. Boundary roles
straddle their contract. An orthogonal router connects model relationships and
contract signatories through the spaces between cards. All geometry is pure
TypeScript and independent of the renderer.

| Module       | Responsibility                                                                  |
| ------------ | ------------------------------------------------------------------------------- |
| `ruler/`     | 1-2-5 step ladder and grid-aligned major/minor ticks for both axes.             |
| `engine/`    | Turns a `DomainGraph` into placed Contexts, fulfillment pairs, nodes and edges. |
| `selection/` | One-hop highlight sets and Context scoping.                                     |

```bash
nx test evidence-canvas-interaction
nx build evidence-canvas-interaction
```
