# Module 3: OpenAPI 3.1 & Hypermedia Projection

This module occupies `layer:projection` (`scope:api`), deterministically projecting a domain model—plus optional route selection, design overlays, and deployment overlays—into OpenAPI 3.1 contracts, HAL/HAL-FORMS affordances, and logical service topology.

- **Source Package**: [`libs/evidence-api`](https://github.com/JayClock/Evidence/tree/main/libs/evidence-api)
- **Boundary Discipline**: Marked `surface:browser-safe` so the Desktop Delivery Hub shares the exact same projection engine as the CLI; never depends on `evidence-acceptance`, `@usebruno/lang`, or `oasdiff`.

---

## 1. Input & Output Contract

| Boundary       | Details                                                                                                                                                                                           |
| :------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Inputs**     | Loaded `ModelIndex` (`loadModel` / `loadModelFromDocument`), optional `ApiSelectionDocument`, optional `DesignDocument`, and optional `DeploymentOverlay`.                                        |
| **Outputs**    | `EvidenceApiSnapshot` (`routes`, `topology`, `hypermedia`, `journeys`, `openapi`, `limitations`, sorted `diagnostics`) and publishable files via `releaseFilesOf`.                                |
| **Invariants** | Draft projections still surface diagnostics when issues exist, while `renderDeliverables` blocks formal release output on errors; `POST` schemas exclude all `derived` and `service-time` fields. |

---

## 2. Aggregate-Root Addressing & Context Topology

Files under `projection/` (`addressing.ts`, `routes.ts`, `topology.ts`) govern how model elements become HTTP endpoints:

1. **Aggregate-Root Public URIs**
   - Public paths start directly at business aggregate roots (for example `/product-inquiries/{inquiryId}` and `/product-procurements/{contractId}`) rather than embedding internal `context` prefixes.
   - Child endpoint cardinality along `references` edges selects singleton (`/payment`) vs collection (`/payments/{paymentId}`) addressing, with deterministic disambiguation suffixes when names collide.
2. **Context Service Boundaries (`buildDeliveryTopology`)**
   - Each `Context` maps to one logical service (`channel`, `domain`, `fulfillment`, or `capability`), avoiding distributed transactions per evidence table; cross-contract `plays_role` links project as `supplies`/`consumes` service links.
   - Optional `.evidence/deployment.overlay.json` (`parseDeploymentOverlay`) partitions selected operations into deployment units while preserving semantic URIs.

---

## 3. Field Origins & Tamper-Resistant Payloads

Using `fieldFor` from `evidence-model-core`, every attribute is classified in strict precedence order:

- **Precedence**: `derived` (backed by a derivation rule) > `service-time` (`timeRole`) > `caller`.
- **OpenAPI 3.1 Contract (`openapi/contractBuilder.ts`)**:
  - `POST` request schemas admit **`caller` fields only** and set `additionalProperties: false`, preventing clients from backfilling server-derived amounts or timestamps.
  - Response schemas mark `derived` and `stamped` attributes `readOnly: true` and embed story-derived request/response examples. Emitted `.evidence/delivery/release/openapi.json` stays free of private `x-evidence-*` extensions for standard client/mock codegen.

---

## 4. Fixed Projection Order & Hypermedia Network

`buildProjection` runs in a deterministic six-step sequence:

1. Run `strictValidateDomainModel` and assemble the baseline `buildModelDelivery`;
2. Apply route selection (`resolveEffectiveRoutes`) and optional `DesignDocument` path/journey overrides (overlays cannot invent new business endpoints);
3. Sync `itemPath` references for created resources to canonical `GET` routes and recompute service ownership;
4. Weave hypermedia (`_links["ev:<actionKey>"]` for `hal`, `_templates` for `hal-forms`; `asyncAcceptance` emits `202 Accepted` + `Location` + `ev:result` polling links);
5. Validate the hypermedia state network (`buildApiNetwork` / `validateApiNetwork`) and OpenAPI 3.1 compliance (`assertOpenApiContract`).

---

## 5. Minimal Verification

```sh
pnpm nx test evidence-api

pnpm nx build cli
pnpm evidence export --workspace examples/commodity-rfp --verify
```

> Related: [CI Contract & Acceptance Gates](/en/how-to/ci-gates) · [CLI Commands & Flags](/en/reference/cli)
