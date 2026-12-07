---
title: evidence-api Library
description: Deterministic projection from domain models to delivery routes, logical context topology, HAL / HAL-FORMS hypermedia networks, and extension-free OpenAPI 3.1 contracts.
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

`@evidence-poc/evidence-api` is the API projection and delivery contract library of Evidence Framework (`layer:projection`, `platform:node`, `surface:browser-safe`, `scope:api`). It deterministically projects `DomainModelDocument` inputs into **context-agnostic business routes, logical service topology, `HAL` / `HAL-FORMS` hypermedia transition networks, extension-free OpenAPI 3.1 contracts, and per-context delivery artifacts**.

- **Runtime Boundary & Entrypoints**: The root `@evidence-poc/evidence-api` entrypoint provides Node disk loaders, delivery sync, and deployment overlay readers. Browser and Electron renderer consumers must import the `surface:browser-safe` subpath `@evidence-poc/evidence-api/delivery`. Shared cross-library test fixtures are exposed from `@evidence-poc/evidence-api/testing`.
- **Source**: [`libs/evidence-api`](https://github.com/JayClock/Evidence/tree/main/libs/evidence-api) · public entrypoints live at `.`, `./delivery`, and `./testing`.

### Explicit Non-Goals

To preserve one-way dependencies from domain modeling to API projection, this package **deliberately excludes**:

- **HTTP black-box acceptance, Bruno rendering, and `oasdiff`**: Owned by `evidence-acceptance`; `evidence-api` never depends on acceptance runtimes or `@usebruno/lang`.
- **Backend service code generation**: Emits standard OpenAPI 3.1 (`openapi.json`), logical topology (`topology.json`), and projection snapshots (`projection.json`) only.
- **Browser filesystem I/O**: `loadModel`, `writeContextDelivery`, `readPublishedProjection`, and `readWorkspaceDeploymentOverlay` are Node-only; renderer bundles must import `./delivery`.

## 1. Minimal Runnable Loop

The self-contained example below builds a full projection from an in-memory model index (`buildProjection` / `buildDelivery`), validates the extension-free OpenAPI 3.1 contract, and plans/syncs per-context delivery artifacts (`planContextDelivery` / `verifyContextDelivery`):

```ts
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { ContextDeliveryBlockedError, assertOpenApiContract, buildProjection, loadModelFromDocument, planContextDelivery, verifyContextDelivery, writeContextDelivery } from '@evidence-poc/evidence-api';
import { createPaymentStory, createProcurementModel } from '@evidence-poc/evidence-model-core/testing';

async function projectAndSync() {
  const model = createProcurementModel();
  model.stories.push(createPaymentStory());

  // 1) Index the model and project routes, topology, hypermedia network, and OpenAPI 3.1 (v14.0)
  const { index } = loadModelFromDocument(model);
  const { projection, diagnostics } = buildProjection({
    index: index!,
    hypermediaFormat: 'hal',
  });
  console.log('Routes:', projection.routes.length, 'Diagnostics:', diagnostics.length);

  // 2) Validate the extension-free OpenAPI 3.1 document via @scalar/openapi-parser
  await assertOpenApiContract(projection.openapi);

  // 3) Plan per-context delivery (throws ContextDeliveryBlockedError on unattributable blockers)
  const outDir = mkdtempSync(path.join(tmpdir(), 'evidence-api-demo-'));
  try {
    const plan = await planContextDelivery(model, 'hal');
    const sync = await writeContextDelivery(outDir, plan);
    console.log('Synced contexts:', sync.synced, 'Changed files:', sync.changedFiles.length);

    // 4) Byte-verify that synced files match the current model
    console.log('Stale files:', verifyContextDelivery(outDir, plan)); // => []
  } catch (err) {
    if (err instanceof ContextDeliveryBlockedError) {
      console.error('Delivery blocked:', err.message);
    }
    throw err;
  } finally {
    rmSync(outDir, { recursive: true, force: true });
  }
}

void projectAndSync();
```

> **Request Tamper-Protection Guarantee**: `buildDelivery` and `buildProjection` consult `fieldFor` to automatically strip `derived` (CEL), `service-time` (`timeRole`), and `service-id`/`service-value` fields from `POST` request bodies (`additionalProperties: false`), while marking them `readOnly: true` in responses.

## 2. Common Pitfalls (Do / Don't)

| Topic                              | Do                                                                                                      | Don't                                                                                    | Guard / Error                                       |
| :--------------------------------- | :------------------------------------------------------------------------------------------------------ | :--------------------------------------------------------------------------------------- | :-------------------------------------------------- |
| **Extension-free OpenAPI SSOT**    | Generate OpenAPI 3.1 via `buildProjection` / `releaseFilesOf` and validate with `assertOpenApiContract` | Hand-edit `.evidence/delivery/release/openapi.json` or inject custom `x-evidence-*` keys | `evidence export --verify` failure                  |
| **Respect delivery gate blockers** | Inspect `planContextDelivery` issues and resolve model blockers before publishing                       | Bypass `ContextDeliveryBlockedError` or hand-edit `delivery-status.json`                 | `ContextDeliveryBlockedError`, `FM_INCOMPLETE`      |
| **Browser-safe subpath isolation** | Import `@evidence-poc/evidence-api/delivery` in renderer/browser code                                   | Import `@evidence-poc/evidence-api` root (which pulls in `node:fs` publishers)           | ESLint boundary & bundle errors                     |
| **Runtime hypermedia links**       | Use `resolveRuntimeHypermedia` and `validateApiNetwork` to gate transitions by live state and role      | Hardcode downstream URIs or ignore `API_OVERLAY_BROKEN_CHAIN` / unreachable diagnostics  | `API_OVERLAY_BROKEN_CHAIN`, `API_ROUTE_UNREACHABLE` |
| **Shared test fixtures**           | Import cross-library test helpers from `@evidence-poc/evidence-api/testing`                             | Deep-import private files under `libs/evidence-api/tests/fixtures/`                      | Module boundary violations                          |

## 3. Core API Quick Reference

### 3.1 Model Loading & Projection Core (`@evidence-poc/evidence-api`)

- **Loading & Validation**: `loadModel(modelDirectory, checkReport?)` (detects concurrent disk edits via `SOURCE_CHANGED`), `loadModelFromDocument(document, options?)`, `digestBytes`, `assertOpenApiContract`, `reviewExamplesOf`, `diagnosticToJson`, `hasErrors`, `hasContractErrors`.
- **Projection & Contracts**: `buildProjection({ index, selection, hypermediaFormat })`, `buildDelivery(document, hypermediaFormat?, selection?)`, `buildDeliveryRoutes`, `buildDeliveryContract`, `resolveEffectiveRoutes`, `allowedCallerRoleRefs`, `bindStoryFlowsToRoutes`, `fieldFor`, `canonicalJson`.

### 3.2 Delivery Topology, Per-Context Sync & Export (`@evidence-poc/evidence-api`)

- **Logical Topology & Slicing**: `buildDeliveryTopology` (produces `ContextBoundary[]` and `DeliveryLink[]` of kinds `signs`, `capability`, `reads`, `subject`), `planContextDelivery` (evaluates per-context readiness and fixed-point cross-context dependencies; Scalar collects transitive component references without inlining them in the output), `ContextDeliveryBlockedError`.
- **Sync, Release & Overlay**: `verifyContextDelivery`, `writeContextDelivery` (asynchronous; uses a renewable `.context-sync.lock` and atomic per-file renames while preserving last valid drafts for blocked contexts), `releaseFilesOf(bundle, deployment?)` (emits `openapi.json`, `topology.json`, `projection.json`, `contexts/<id>/*`, and optional `deployments/*`), `writeOutput`, `readPublishedProjection`, `readPublishedContract`, `readPublishedHypermediaFormat`, `parseDeploymentOverlay`, `readDeploymentOverlay`, `readWorkspaceDeploymentOverlay`.

### 3.3 Hypermedia Network & Runtime Dispatcher (`@evidence-poc/evidence-api`)

- **API Network & Diagnostics**: `buildApiNetwork`, `indexApiNetwork`, `validateApiNetwork`, `API_NETWORK_DIAGNOSTIC_CODES`, `queryApiNetwork`.
- **Runtime Formatting & Dispatch**: `hypermediaFormatOf`, `HYPERMEDIA_MEDIA_TYPES` (`application/hal+json` and `application/prs.hal-forms+json`), `EVIDENCE_CURIE`, `resolveRuntimeHypermedia`, `createHttpDispatcher` (in-memory HTTP dispatcher backed by `FulfillmentRuntime`, with Hono route matching and `fresh` for conditional GET).

### 3.4 Browser-Safe & Testing Subpaths

- **`@evidence-poc/evidence-api/delivery` (`surface:browser-safe`)**: Exports pure in-memory helpers (`buildDeliveryRoutes`, `buildDeliveryContract`, `resolveEffectiveRoutes`, `fieldFor`, `bindStoryFlowsToRoutes`, `itemResponseSchemaOf`, `weaveHypermedia`, `hypermediaFormatOf`, `HYPERMEDIA_MEDIA_TYPES`, `EVIDENCE_CURIE`, `buildApiNetwork`, `indexApiNetwork`, `API_NETWORK_DIAGNOSTIC_CODES`, `parseResponsePath`, `compareText`).
- **`@evidence-poc/evidence-api/testing`**: Exports shared contract and projection fixtures for cross-library tests.

## 4. Common Errors & Diagnostics

| Error Class / Diagnostic Code                              | Typical Cause                                                                                          | How to Fix                                                                                                                            |
| :--------------------------------------------------------- | :----------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------ |
| `ContextDeliveryBlockedError`                              | Global unattributable errors prevent forming any valid delivery plan                                   | Fix the underlying `FM_INVALID` / `FM_INCOMPLETE` issues listed in the error                                                          |
| `FM_CHECK_INVALID` / `FM_CHECK_STALE`                      | Supplied check report failed validation or its `modelDigest` no longer matches the current model       | Re-run `buildFmCheckReport` or `evidence check` against the current model                                                             |
| `API_ROUTE_COLLISION`                                      | Two entities map to the same normalized `METHOD + path` after stripping context prefixes               | Update one entity's business `key` via `rename_entity` or verify hierarchy                                                            |
| `API_DEPENDENCY_BLOCKED` / `API_CONTEXT_INVALID`           | A context depends on a blocked capability/domain provider, or its slice OpenAPI contract failed checks | Resolve blockers in the referenced upstream context first                                                                             |
| `API_OVERLAY_BROKEN_CHAIN` / `API_ROUTE_UNREACHABLE`       | Route selection pruned an intermediate transition, or an active route is unreachable from entrypoints  | Restore required upstream routes in `selection.json` or connect navigation links                                                      |
| `API_DEAD_END_REQUEST` / `API_BREACH_UNWIRED`              | A fulfillment request lacks downstream confirmation/remedy routes, or a breach link is not wired       | Include the missing confirmation/remedy routes in the effective selection                                                             |
| `DELIVERY_BUSY` / `DELIVERY_MODEL_MISMATCH`                | Another sync holds `.context-sync.lock`, or `delivery-status.json` belongs to another `modelId`        | Wait for the active sync (a lock with no heartbeat for 60 seconds is reclaimed on the next sync), or use a dedicated output directory |
| `DEPLOYMENT_OVERLAY_INVALID` / `DEPLOYMENT_ROUTE_CONFLICT` | `.evidence/deployment.overlay.json` fails schema validation or assigns a route to multiple units       | Validate via `parseDeploymentOverlay` and remove overlapping unit claims                                                              |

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
- [CI Contract & Acceptance Gates](/en/how-to/ci-gates) — integrating `openapi.json`, `topology.json`, and context slices into CI.
- [`evidence-model-core` Library](/en/libraries/evidence-model-core) — underlying `buildRouteAddresses` and `fieldFor` primitives.
