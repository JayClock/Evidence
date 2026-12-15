---
title: evidence-api Library
description: Deterministic projection from domain models to delivery routes, logical context topology, HAL hypermedia networks, and extension-free OpenAPI 3.1 contracts.
docType: library
nxProjects:
  - evidence-api
nxTargets:
  - evidence-api:build
  - evidence-api:test
  - evidence-api:typecheck
  - evidence-api:lint
  - evidence-api:export-openapi
covers:
  - libs/evidence-api/src/index.ts
  - libs/evidence-api/src/delivery.ts
  - libs/evidence-api/src/testing/index.ts
---

# `evidence-api` Library

`@evidence/api` is the API projection and delivery contract library of Evidence (`layer:projection`, `platform:node`, `surface:browser-safe`, `scope:api`). It deterministically projects `DomainModelDocument` inputs into **context-agnostic business routes, logical service topology, `HAL` hypermedia transition networks, extension-free OpenAPI 3.1 contracts, and a single split contract tree**.

- **Runtime Boundary & Entrypoints**: The root `@evidence/api` entrypoint provides Node disk loaders, delivery sync, and published contract readers. Browser and Electron renderer consumers must import the `surface:browser-safe` subpath `@evidence/api/delivery`. Shared cross-library test fixtures are exposed from `@evidence/api/testing`.
- **Source**: [`libs/evidence-api`](https://github.com/JayClock/Evidence/tree/main/libs/evidence-api) · public entrypoints live at `.`, `./delivery`, and `./testing`.

### Explicit Non-Goals

To preserve one-way dependencies from domain modeling to API projection, this package **deliberately excludes**:

- **HTTP black-box acceptance, Bruno rendering, and `oasdiff`**: Owned by `evidence-acceptance`; `evidence-api` never depends on acceptance runtimes or `@usebruno/lang`.
- **Backend service code generation**: The library publishes OpenAPI 3.1 and logical topology, not service implementations.
- **Browser filesystem I/O**: `loadModel`, `writeDelivery`, and `readPublishedContract` are Node-only; renderer bundles must import `./delivery`.

## 1. Build and sync a contract

The standalone writer produces one contract tree in a dedicated directory. If validation blocks the model, it updates status and retains the last valid tree. Use `evidence export` to build the workspace OpenAPI and acceptance artifacts together.

```ts
import { assertOpenApiContract, buildDelivery, planDelivery, splitOpenApiContract, writeDelivery } from '@evidence/api';
import { openWorkspace, readModelRoot } from '@evidence/model-io';
import { resolve } from 'node:path';

const workspace = openWorkspace(process.cwd());
const { document, issues } = await readModelRoot(workspace.model);
if (issues.length) throw new Error(JSON.stringify(issues));
const snapshot = buildDelivery(document);
await assertOpenApiContract(splitOpenApiContract(snapshot.openapi).files);
const plan = await planDelivery(document);
await writeDelivery(resolve('contract-output'), plan, workspace.model);
```

> **Request Tamper-Protection Guarantee**: `buildDelivery` and `buildProjection` consult `fieldFor` to automatically strip `derived` (CEL), `service-time` (`timeRole`), and `service-id`/`service-value` fields from `POST` request bodies (`additionalProperties: false`), while marking them `readOnly: true` in responses.

## 2. Common Pitfalls (Do / Don't)

| Topic                              | Do                                                                                                      | Don't                                                                                    | Guard / Error                                       |
| :--------------------------------- | :------------------------------------------------------------------------------------------------------ | :--------------------------------------------------------------------------------------- | :-------------------------------------------------- |
| **Extension-free OpenAPI SSOT**    | Generate OpenAPI 3.1 via `buildProjection` / `releaseFilesOf` and validate with `assertOpenApiContract` | Hand-edit `.evidence/delivery/release/openapi.json` or inject custom `x-evidence-*` keys | `evidence export --verify` failure                  |
| **Browser-safe subpath isolation** | Import `@evidence/api/delivery` in renderer/browser code                                                | Import `@evidence/api` root (which pulls in `node:fs` publishers)                        | ESLint boundary & bundle errors                     |
| **Runtime hypermedia links**       | Inspect `buildProjection` findings; the reference dispatcher gates actions by live state and role       | Hardcode downstream URIs or ignore `API_OVERLAY_BROKEN_CHAIN` / unreachable diagnostics  | `API_OVERLAY_BROKEN_CHAIN`, `API_ROUTE_UNREACHABLE` |
| **Shared test fixtures**           | Import cross-library test helpers from `@evidence/api/testing`                                          | Deep-import private files under `libs/evidence-api/tests/fixtures/`                      | Module boundary violations                          |

## 3. Core API Quick Reference

### 3.1 Model Loading & Projection Core (`@evidence/api`)

- **Loading & Validation**: `loadModel(modelDirectory, checkReport?)` (detects concurrent disk edits via `SOURCE_CHANGED`), `loadModelFromDocument(document, options?)`, `digestBytes`, `assertOpenApiContract`, `reviewExamplesOf`, `diagnosticToJson`, `hasErrors`, `hasContractErrors`.
- **Projection & Contracts**: `buildProjection({ index, policy })`, `buildDelivery(document, policy?)`, `buildDeliveryRoutes`, `resolveEffectiveRoutes`, `allowedCallerRoleRefs`, `bindStoryFlowsToRoutes`, `bindReadStories`, `canonicalJson`.

### 3.2 Topology, sync and release

- **`buildDeliveryTopology`** returns contexts, cross-context links, business `asyncSeams`, and capability/channel `variationPoints`. HTTP 202 is marked separately.
- **`splitOpenApiContract`** returns the entry and its Path Item, Schema and Example units with lookup maps. **`assertOpenApiContract`** validates the complete graph.
- **`planDelivery` / `writeDelivery`** stage the contract and update its digest manifest and status. **`releaseFilesOf`** adds `topology.json`; **`readPublishedContract`** bundles the release in memory when needed.

### 3.3 Hypermedia Network & Runtime Dispatcher (`@evidence/api`)

- **API Network & Diagnostics**: `API_NETWORK_DIAGNOSTIC_CODES`, `queryApiNetwork` (graph construction and indexing are in `./delivery`).
- **Runtime Formatting & Dispatch**: `HAL_MEDIA_TYPE` (`application/hal+json`), `createHttpDispatcher` (in-memory HTTP dispatcher backed by `FulfillmentRuntime`, with Hono route matching and `fresh` for conditional GET).

### 3.4 Browser-Safe & Testing Subpaths

- **`@evidence/api/delivery` (`surface:browser-safe`)**: Exports pure in-memory helpers (`buildDeliveryRoutes`, `buildDeliveryContract`, `resolveEffectiveRoutes`, `fieldFor`, `bindStoryFlowsToRoutes`, `bindReadStories`, `itemResponseSchemaOf`, `weaveHypermedia`, `HAL_MEDIA_TYPE`, `EVIDENCE_CURIE`, `buildApiNetwork`, `indexApiNetwork`, `API_NETWORK_DIAGNOSTIC_CODES`, `parseResponsePath`, `compareText`).
- **`@evidence/api/testing`**: Exports shared contract and projection fixtures for cross-library tests.

## 4. Common Errors & Diagnostics

| Error Class / Diagnostic Code                        | Typical Cause                                                                                    | How to Fix                                                                                                                            |
| :--------------------------------------------------- | :----------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------ |
| `FM_CHECK_INVALID` / `FM_CHECK_STALE`                | Supplied check report failed validation or its `modelDigest` no longer matches the current model | Re-run `buildFmCheckReport` or `evidence check` against the current model                                                             |
| `API_ROUTE_COLLISION`                                | Two entities map to the same normalized `METHOD + path` after stripping context prefixes         | Update one entity's business `key` via `upsert_entities` or verify hierarchy                                                          |
| `API_OVERLAY_BROKEN_CHAIN` / `API_ROUTE_UNREACHABLE` | An operation is unreachable through HAL                                                          | Add the story for the missing transition or entry point                                                                               |
| `API_DEAD_END_REQUEST` / `API_BREACH_UNWIRED`        | A fulfillment request lacks downstream confirmation/remedy routes, or a breach link is not wired | Include the missing confirmation/remedy routes in the effective selection                                                             |
| `DELIVERY_BUSY` / `DELIVERY_MODEL_MISMATCH`          | Another sync holds `.delivery-sync.lock`, or `delivery-status.json` belongs to another `modelId` | Wait for the active sync (a lock with no heartbeat for 60 seconds is reclaimed on the next sync), or use a dedicated output directory |

## 5. Development & Verification Commands

```sh
pnpm nx build evidence-api
pnpm nx test evidence-api
pnpm nx typecheck evidence-api
pnpm nx lint evidence-api
pnpm nx run evidence-api:export-openapi
```

## Related Reading

- [Module 3: OpenAPI 3.1 & Hypermedia Projection](/en/architecture/api-projection) — context-agnostic URIs, field tamper protection, and projection stages.
- [CI Contract & Acceptance Gates](/en/how-to/ci-gates) — integrating `openapi.json`, `topology.json`, and referenced OpenAPI units into CI.
- [`evidence-fulfillment` Library](/en/libraries/evidence-fulfillment) — underlying `buildRouteAddresses` and `fieldFor` primitives.
