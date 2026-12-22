---
title: 'Module 3: OpenAPI 3.1 & Hypermedia Projection'
description: 'How layer:projection (evidence-api) deterministically projects models into extension-free OpenAPI 3.1, hypermedia, and topology.'
docType: architecture
nxProjects:
  - evidence-api
nxTargets:
  - evidence-api:test
  - cli:build
covers:
  - libs/evidence-api/src/index.ts
---

# Module 3: OpenAPI 3.1 & Hypermedia Projection

This module occupies `layer:projection` (`scope:api`), deterministically projecting a domain model and its stories into OpenAPI 3.1 contracts, HAL affordances, and logical service topology.

- **Source Package**: [`libs/evidence-api`](https://github.com/evidence-modeling/Evidence/tree/main/libs/evidence-api)
- **Boundary Discipline**: Marked `surface:browser-safe` so the Desktop Delivery Hub shares the exact same projection engine as the CLI; never depends on `evidence-acceptance`, `@usebruno/lang`, or `oasdiff`.

---

## 1. Input & Output Contract

| Boundary       | Details                                                                                                                                                                                           |
| :------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Inputs**     | Loaded `ModelIndex` (`loadModel` / `loadModelFromDocument`), including primary stories, breach branches, domain lifecycles and read stories.                                                      |
| **Outputs**    | `EvidenceApiSnapshot` (`routes`, `topology`, `hypermedia`, `openapi`, `limitations`, sorted `diagnostics`) and publishable files via `releaseFilesOf`.                                            |
| **Invariants** | Draft projections still surface diagnostics when issues exist, while `renderDeliverables` blocks formal release output on errors; `POST` schemas exclude all `derived` and `service-time` fields. |

---

## 2. Aggregate-Root Addressing & Context Topology

Files under `projection/` (`addressing.ts`, `routes.ts`, `topology.ts`) govern how model elements become HTTP endpoints:

1. **Aggregate-Root Public URIs**
   - Public paths start directly at business aggregate roots (for example `/product-inquiries/{inquiryId}` and `/product-procurements/{contractId}`) rather than embedding internal `context` prefixes.
   - Child endpoint cardinality along `references` edges selects singleton (`/payment`) vs collection (`/payments/{paymentId}`) addressing, with deterministic disambiguation suffixes when names collide.
2. **Context Service Boundaries (`buildDeliveryTopology`)**
   - Each `Context` maps to one logical service (`channel`, `domain`, `fulfillment`, or `capability`), avoiding distributed transactions per evidence table; cross-contract `plays_role` links project as `supplies`/`consumes` service links.
   - `asyncSeams` distinguish business request/confirmation and inquiry/proposal handoffs from HTTP 202. `variationPoints` locate replaceable providers of evidence roles and signing channels. Neither determines runtime deployment.

---

## 3. Field Origins & Tamper-Resistant Payloads

Using `fieldFor` from `evidence-fulfillment`, every attribute is classified in strict precedence order:

- **Precedence**: `derived` (backed by a derivation rule) > `service-time` (`timeRole`) > `caller`.
- **OpenAPI 3.1 Contract (`openapi/contractBuilder.ts`)**:
  - `POST` request schemas admit **`caller` fields only** and set `additionalProperties: false`, preventing clients from backfilling server-derived amounts or timestamps.
  - Response schemas mark `derived` and `stamped` attributes `readOnly: true` and embed story-derived request/response examples. Emitted `.evidence/delivery/release/openapi.json` stays free of private `x-evidence-*` extensions for standard client/mock codegen.

---

## 4. Fixed Projection Order & Hypermedia Network

Projection follows a fixed order.

1. Generate baseline routes with `buildDeliveryRoutes`, including canonical resource addresses, then validate the model with `strictValidateDomainModel`.
2. Bind stories with `resolveEffectiveRoutes` and record their IDs in `activatedByStories`.
3. Build the contract and service topology for the active routes with `buildModelDelivery`.
4. Weave hypermedia (`_links["ev:<actionKey>"]` exposes actions, while OpenAPI describes the method and input schema; `asyncAcceptance` emits `202 Accepted` + `Location` + `ev:result` polling links);
5. Validate the hypermedia state network (`buildApiNetwork` / `validateApiNetwork`) and OpenAPI 3.1 compliance (`assertOpenApiContract`).

### Finding downstream resources

- Contracts and domain anchors expose `ev:child-<segment>` read links. RFPs expose `ev:proposals`, and proposals expose `ev:contracts` for contracts signed from them. Proposal-scoped indexes contain only the contract ID and canonical `self`; full details still require a contract role.
- A contextual `GET` pairs with the creation URI. Collections are filtered by parent instance; an uncreated singleton returns `404 resource.missing`. To confirm a pending payment, follow `ev:child-payments` from the contract, choose an `open` request, and read its `self` as the confirming party. Follow `ev:confirm-payment` from that request, not the contract.
- A breached request links to existing compensation requests and hand-offs through `ev:remedy`. Each links back through `ev:breached-request`. Chained evidence uses `ev:downstream` and `ev:upstream` for concrete instances.
- The acceptance runner reads the predecessor as the acting party before a cross-role write, then follows the advertised link. A missing link fails the test; the runner does not reconstruct its URI. The suite also checks that stale or unauthorized actions are absent.

---

## 5. Single contract and slice references

The release is a self-contained `openapi.json`. Paths, schemas and examples live in that file and use document-local references. The implementation manifest locates operations by their pointers in this document and links the corresponding cards to model sources. Scalar uses the same release for offline browsing.

## 6. Minimal Verification

```sh
pnpm nx test evidence-api

pnpm examples:fetch commodity-rfp
pnpm nx build cli
pnpm evidence export --workspace examples/commodity-rfp --verify
```

> Related: [CI Contract & Acceptance Gates](/en/how-to/ci-gates) · [CLI Commands & Flags](/en/reference/cli)
