---
type: contract
title: API projection and hypermedia contracts
description: How Evidence turns a stable FM model and route selection into OpenAPI 3.1, role-scoped API navigation, and workspace delivery artifacts.
tags: [api, openapi, projection, hypermedia, delivery]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-08T11:13:44.479Z
sources:
  - id: openwiki-source-0665c978968bd863d445c79a
    resource: repo://apps/cli/src/commands/export.ts
  - id: openwiki-source-eb64da3d440064cfd8e29c7a
    resource: repo://docs/api-projection-v6.md
  - id: openwiki-source-e7b8e25706f35341e5dd6899
    resource: repo://libs/evidence-api/src/diagnostics.ts
  - id: openwiki-source-026833012f41a5c6a638c25e
    resource: repo://libs/evidence-api/src/hypermedia/network.ts
  - id: openwiki-source-bece5240a3decff261a0e060
    resource: repo://libs/evidence-api/src/hypermedia/weaver.ts
  - id: openwiki-source-6aa1e4535d59378eac1400e6
    resource: repo://libs/evidence-api/src/model/modelIndex.ts
  - id: openwiki-source-3ff920acca6046b36bfb203f
    resource: repo://libs/evidence-api/src/openapi/contractBuilder.ts
  - id: openwiki-source-c8b6a1aaa064c81359698781
    resource: repo://libs/evidence-api/src/openapi/contractSchemas.ts
  - id: openwiki-source-561a740200649f731d1630c1
    resource: repo://libs/evidence-api/src/openapi/openapi.spec.ts
  - id: openwiki-source-1f503f00b11806868abd12bc
    resource: repo://libs/evidence-api/src/openapi/tagGroups.ts
  - id: openwiki-source-f10d9ded3c94154409ce6601
    resource: repo://libs/evidence-api/src/openapi/validateContract.ts
  - id: openwiki-source-1bcdd5bda2c60a0dc3de3aef
    resource: repo://libs/evidence-api/src/projection/modelDelivery.ts
  - id: openwiki-source-a2347144cf956bdb3e2fd2ab
    resource: repo://libs/evidence-api/src/projection/projection.spec.ts
  - id: openwiki-source-c5b5eb647891c695a7ba9bed
    resource: repo://libs/evidence-api/src/projection/projector.ts
  - id: openwiki-source-c2661f92a019ff62d0f18c05
    resource: repo://libs/evidence-api/src/projection/routes.ts
  - id: openwiki-source-f99a8ad205e191b6e17d7c5b
    resource: repo://libs/evidence-api/src/projection/topology.ts
  - id: openwiki-source-9d0b8a0bb5e2504a4218baff
    resource: repo://libs/evidence-api/src/publish/deliverySync.spec.ts
  - id: openwiki-source-e4a67aac785d24277a1dc6be
    resource: repo://libs/evidence-api/src/publish/deliverySync.ts
  - id: openwiki-source-378e50cc85fe37547c74614c
    resource: repo://libs/evidence-api/src/publish/releaseFiles.ts
  - id: openwiki-source-c889ca59f9a6cc695f7f4811
    resource: repo://libs/evidence-api/src/schemas/schemaArtifacts.spec.ts
  - id: openwiki-source-c2c9c917f7c39997a3a57c22
    resource: repo://libs/evidence-api/src/schemas/schemaArtifacts.ts
  - id: openwiki-source-94fb0a3c89625e1f241305e8
    resource: repo://libs/evidence-delivery-pipeline/src/renderDeliverables.ts
  - id: openwiki-source-75d0b1c703a6293d8fb6411a
    resource: repo://libs/evidence-delivery-pipeline/src/syncDeliverables.ts
  - id: openwiki-source-bf3d30f8f7b906a6f49372ee
    resource: repo://libs/evidence-fulfillment/src/delivery/routeAddressing.ts
  - id: openwiki-source-2e80d73dc4e9eb86f45aa268
    resource: repo://libs/evidence-model-io/src/adapters/atomicIo.spec.ts
  - id: openwiki-source-24f773e493413df1ce25e24b
    resource: repo://libs/evidence-model-io/src/adapters/atomicIo.ts
  - id: openwiki-source-92171a4c3c39a01ff84ed700
    resource: repo://libs/evidence-sensors/src/native/nativeApiSensor.ts
generated: { by: "pi", at: "2026-12-08T11:13:44.479Z" }
---

# API projection and hypermedia contracts

`@evidence/api` projects the current FM model and delivery selection into an `EvidenceApiSnapshot` (`schemaVersion: '14.0'`, `mode: 'draft'`). The snapshot includes routes, topology, hypermedia, capabilities, the route network, limitations and diagnostics as well as OpenAPI. A draft is not release approval. Route identity comes from the model; a selection resolves effective routes rather than rewriting paths or defining custom journeys.

## Source index and projection

`loadModelFromDocument` clones the model before building its graph. The disk path reads a stable model directory; file changes during the read return `SOURCE_CHANGED` with no index. An absent FM report means no evidence was supplied. Optional version 6 check evidence is validated against the digest and completeness requirements. Invalid or stale evidence produces gaps rather than preventing draft projection. Projection itself strictly validates FM again, reports `FM_INVALID` and route-pattern collisions, resolves effective routes, builds the contract and checks delivery examples and network consistency. Diagnostics are normalized with full-identity deduplication and deterministic severity/code/target/message ordering.

Canonical addresses are defined in fulfillment and consumed by API. Public paths name business aggregates rather than deployment units. An unowned evidence item can stay on the canvas without becoming a public route. Domain Things and Parties are read-only supporting resources; a channel inquiry or standalone proposal can be anchored below one. Collections have independent read views and creation responses lead to the resource's canonical GET. Logical services expose `routePrefixes` and precise `routes`; that ownership is not a topology for deployment. Unpaired requests and server-side derivations can remain limitations rather than being invented as endpoints or behavior. Sensor coverage counts evidence items and reports missing routes as `API_COVERAGE_GAP`, not CRUD requirements on roles.

## Navigation and wire contract

Candidate and effective routes feed `ApiNetwork`: route and capability nodes are linked across transition, breach, navigation, reference and capability layers. Selection can prune paths without removing their diagnostics. Network validation checks broken chains, unreachable steps, requests with no continuation, isolated role steps and disconnected breach branches. Role-scoped reads expose reachable entrypoints and only the links or actions a role can use; advertised templates do not prove runtime availability.

HAL exposes POST affordances as action links, whereas HAL-FORMS emits templates and uses links for GET navigation. Both use the same route and service model; `ev:result` links a request to its result. OpenAPI 3.1 uses the model version, standard tags, `x-tagGroups` and unique operation IDs. POST schemas accept only caller fields and reject extra properties; derived, stamped and service fields are response-owned. A successful create or asynchronous acceptance advertises `Location`; the HAL document uses the canonical item GET for `self`. Shared contract checks assert resolvable local references, exact required path parameters and no GET request bodies.

## Draft synchronization and export

`@evidence/delivery-pipeline` renders the workspace export, rejecting error diagnostics before validating and emitting the OpenAPI units and `topology.json`, which includes limitations. CLI export can select HAL or HAL-FORMS. Draft sync uses a content-addressed manifest and status with `releaseAuthorized: false`; its writes are atomic per file with the marker last. The explicit export path stages managed trees before replacement and can recover the previous tree if replacement fails. The API projection JSON Schema is generated from Zod and tested against the published artifact. Projection, OpenAPI and managed-write tests cover shared contracts, format parity, draft diagnostics and output ownership.

See [delivery and contract diff](./delivery-routes-and-diff.md), [FM language](../language/fm-dsl.md), and [CLI governance](../workflows/cli-governance.md).
