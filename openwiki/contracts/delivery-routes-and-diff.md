---
type: contract
title: Delivery routing, snapshots and contract diff
description: Canonical business addressing, role and story constraints on effective routes, split contract output, and the distinction between live preview and saved hand-off.
tags: [api, delivery, routes, openapi, oasdiff]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-08T11:13:44.479Z
sources:
  - id: openwiki-source-19442573d926816973f7a35a
    resource: repo://apps/cli/src/commands/diff.ts
  - id: openwiki-source-71d7e1232409d0d4ee39377c
    resource: repo://libs/desktop/feature-delivery/src/components/delivery/DeliveryHub.tsx
  - id: openwiki-source-32df59b611c02b85d275991a
    resource: repo://libs/desktop/feature-delivery/src/state/useDeliveryHub.ts
  - id: openwiki-source-328c614bffde722fa42535e8
    resource: repo://libs/desktop/services/src/artifactPipelineService.ts
  - id: openwiki-source-b204e8e3f9acde657a4f110f
    resource: repo://libs/desktop/services/src/desktopMcpSession.ts
  - id: openwiki-source-5c0b91be08c1cd34f15838eb
    resource: repo://libs/desktop/services/src/liveDeliveryPreview.ts
  - id: openwiki-source-57110244e247dc01b14ea0b1
    resource: repo://libs/desktop/services/src/readDelivery.ts
  - id: openwiki-source-f4d88625932809c0cc5897cb
    resource: repo://libs/desktop/services/src/syncDesktopArtifacts.ts
  - id: openwiki-source-d0f0c50af79c1c9e74ccaeb4
    resource: repo://libs/evidence-acceptance/src/diff/compareContracts.ts
  - id: openwiki-source-2676f3406a1dbecfad9d3f33
    resource: repo://libs/evidence-acceptance/src/diff/diffCommand.ts
  - id: openwiki-source-d7e13f22c3acec1fe75d3f7c
    resource: repo://libs/evidence-acceptance/src/diff/oasdiffRunner.ts
  - id: openwiki-source-36b47eb991c779decb9faa02
    resource: repo://libs/evidence-acceptance/src/renderers/bruno/contractIndexRenderer.ts
  - id: openwiki-source-d85d1f03fc22d2651660a34c
    resource: repo://libs/evidence-api/src/hypermedia/runtime/dispatcher.ts
  - id: openwiki-source-3ff920acca6046b36bfb203f
    resource: repo://libs/evidence-api/src/openapi/contractBuilder.ts
  - id: openwiki-source-c8b6a1aaa064c81359698781
    resource: repo://libs/evidence-api/src/openapi/contractSchemas.ts
  - id: openwiki-source-1b8d30ebe5568599ce52a492
    resource: repo://libs/evidence-api/src/openapi/splitContract.ts
  - id: openwiki-source-a1cb876bb1cdb4dfdf52638c
    resource: repo://libs/evidence-api/src/projection/addressing.ts
  - id: openwiki-source-b1260a58682c2b283066deea
    resource: repo://libs/evidence-api/src/projection/cacheContract.ts
  - id: openwiki-source-c2661f92a019ff62d0f18c05
    resource: repo://libs/evidence-api/src/projection/routes.ts
  - id: openwiki-source-dc15823e191e161bfe52be29
    resource: repo://libs/evidence-api/src/projection/routeSelection.ts
  - id: openwiki-source-1f508c4c8d9ab8a5fafa1fe3
    resource: repo://libs/evidence-api/src/projection/storyBinding.ts
  - id: openwiki-source-f99a8ad205e191b6e17d7c5b
    resource: repo://libs/evidence-api/src/projection/topology.ts
  - id: openwiki-source-378e50cc85fe37547c74614c
    resource: repo://libs/evidence-api/src/publish/releaseFiles.ts
  - id: openwiki-source-94fb0a3c89625e1f241305e8
    resource: repo://libs/evidence-delivery-pipeline/src/renderDeliverables.ts
  - id: openwiki-source-724ad6a8d084b0cfa5f69662
    resource: repo://libs/evidence-fulfillment/src/delivery/fieldOrigin.ts
  - id: openwiki-source-bf3d30f8f7b906a6f49372ee
    resource: repo://libs/evidence-fulfillment/src/delivery/routeAddressing.ts
  - id: openwiki-source-c4587f38eab65766d8c388d0
    resource: repo://libs/evidence-fulfillment/src/delivery/segments.ts
  - id: openwiki-source-92171a4c3c39a01ff84ed700
    resource: repo://libs/evidence-sensors/src/native/nativeApiSensor.ts
generated: { by: "pi", at: "2026-12-08T11:13:44.479Z" }
---

# Delivery routing, snapshots and contract diff

`@evidence/fulfillment` owns canonical URI addressing, segment allocation and field origins. `@evidence/api` binds stories to routes, computes logical service topology, builds and splits the OpenAPI contract. `@evidence/acceptance` compares contracts with native oasdiff; `@evidence/delivery-pipeline` publishes workspace output.

## Logical services and route ownership

Each active Context contributes a logical service with its stable ID, exact routes and route prefixes. A context that supplies a cross-context evidence-role slot is a capability; otherwise it is classified as channel, domain or fulfillment. A capability edge is asynchronous and does not declare a webhook. Domain rules can contribute `reads/reference` links, business subjects contribute `subject/reference` links, and an actual signing route can contribute a channel `signs/sync` link. These are collaboration boundaries, not instructions to deploy separate services. Public URI roots are independent of context names.

## Addressing, fields and roles

Segments derive from business keys, with root and sibling namespaces and deterministic FNV-1a disambiguation for collisions. Operation IDs use the verb and business name. A reference is a singleton only when the child-side upper bound proves one, regardless of arrow direction. Domain Things and Parties expose read-only support routes. A channel inquiry or standalone proposal can be anchored to a domain detail; a responding proposal nests under the inquiry. Fulfillment requests and confirmations can expose create and canonical read routes; signing through a proposal still returns the contract's canonical detail. Collection reads are separate. Create addressing carries uniqueness scope, lineage and causal predecessor metadata for downstream use.

Contract reads use the bound and played party roles. Fulfillment writes honor the responsible role; delegated confirmation callbacks are limited to explicit third-party roles in the same context. Domain reads have no business-role restriction in this projection. Asynchronous acceptance uses `202` and a polling `Location`; shared confirmations require a nonempty array of unique `request_ids`.

Field classification distinguishes derived, service-value, service-ID, service-time and caller fields. A broken derivation binding remains derived, not writable by a caller. Only caller fields belong to POST inputs. GET uses private revalidation; eligible domain and terminal evidence details support ETags on the full rendered response, evaluated after auth and lookup. Story binding locks required commands, canonical GETs, 202 polling and result reads, and domain fixture reads. Optional selection adds routes and flags stale IDs, rather than overriding those locks.

## Export and compatibility

The exported OpenAPI is one reference graph: `openapi.json` is the entrypoint and separate units hold Path Items, schemas and examples. `topology.json` records the logical ownership. Bruno's index can point to individual contract units without changing any public URI. There is no deployment overlay in this path.

`compareContracts` rejects different model IDs and invalid projections, then compares final OpenAPI and returns both model digests, changes, Markdown changelog and details. oasdiff levels of 2 or higher are breaking; switching HAL formats is also a level-3 break. The runner requires pinned oasdiff 1.38.0 (override, installation cache, then PATH) and does not fetch it during comparison. `pnpm api:setup` provisions it. `evidence diff` takes two workspace or JSON contract paths; Markdown is the default, JSON is optional. The diff library distinguishes clean (0), breaking (1) and execution failure (2); the CLI prints the execution error.

## Saved and live boundaries

The desktop debounces the live delivery preview by 150 ms and discards stale responses. The preview checks the editor model and baseline without writing. The delivery hub can browse routes and copy contracts. Disk artifacts use verified saved revisions, and external MCP's delivery previews read the saved model as well. A compatibility issue can be a draft warning and a release blocker; an inspectable draft does not constitute authorization. See [API projection](./api-projection.md), [sensor gates](../agents/sensor-orchestration.md) and [CLI governance](../workflows/cli-governance.md).
