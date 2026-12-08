---
type: reference
title: FM v11 modeling language and static validation
description: The strict model document, business entity and relationship vocabulary, rule triggers, story dependencies and shared Zod validation in Evidence.
tags: [fm-dsl, fm-v11, schema, zod, validation, cel]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-08T11:13:44.479Z
sources:
  - id: openwiki-source-64a2b18876b184e07c424672
    resource: repo://apps/cli/src/commands/model.ts
  - id: openwiki-source-2306dab465324d948cf1f035
    resource: repo://libs/desktop/services/src/projectEditorService.ts
  - id: openwiki-source-c5b5eb647891c695a7ba9bed
    resource: repo://libs/evidence-api/src/projection/projector.ts
  - id: openwiki-source-9008514a60858ff717f539ab
    resource: repo://libs/evidence-model-core/src/validation/fmCheck.ts
  - id: openwiki-source-bb6561cac02f8a21961ea926
    resource: repo://libs/evidence-model-core/src/validation/scope.ts
  - id: openwiki-source-2c4cbeffd18cdc1b75d15ef4
    resource: repo://libs/evidence-model-io/src/adapters/diskAdapter.ts
  - id: openwiki-source-8bff1d28b6f6217237be826f
    resource: repo://libs/evidence-model-session/src/session/createModelSession.ts
  - id: openwiki-source-dd948eb74e58734da3b37ea9
    resource: repo://libs/evidence-schema/package.json
  - id: openwiki-source-2c491cfc8a2451565605a9c8
    resource: repo://libs/evidence-schema/src/model/capability.ts
  - id: openwiki-source-bb644615eda76f5d0dfe5de9
    resource: repo://libs/evidence-schema/src/model/clause.ts
  - id: openwiki-source-ebae7169c4c86b4368b9d4c7
    resource: repo://libs/evidence-schema/src/model/document.ts
  - id: openwiki-source-8b53e11e448e84683dfc92bb
    resource: repo://libs/evidence-schema/src/model/entity.ts
  - id: openwiki-source-aa919b70c2d3e9a252f9af40
    resource: repo://libs/evidence-schema/src/model/provenance.ts
  - id: openwiki-source-6cc93e7b0962861cc321078c
    resource: repo://libs/evidence-schema/src/model/relationship.ts
  - id: openwiki-source-c9abc882639915c77dd64531
    resource: repo://libs/evidence-schema/src/model/rule.ts
  - id: openwiki-source-3f1f0d9cc0e7703a609f610a
    resource: repo://libs/evidence-schema/src/model/story.ts
  - id: openwiki-source-e391de85ef334959a4a2af0f
    resource: repo://libs/evidence-schema/src/primitives/identifiers.ts
  - id: openwiki-source-f4778c4fdc29d9998fa3b25d
    resource: repo://libs/evidence-schema/src/primitives/valueTypes.ts
  - id: openwiki-source-fc48544de6918a8830d01aa7
    resource: repo://libs/evidence-schema/src/primitives/vocabulary.ts
  - id: openwiki-source-a7be6659247893a47c92f244
    resource: repo://libs/evidence-schema/src/validation/mapZodIssues.ts
  - id: openwiki-source-3a801269d4e9a920c1e0021d
    resource: repo://libs/evidence-schema/src/validation/strictValidate.ts
  - id: openwiki-source-44f2685b1c7e74b441f87486
    resource: repo://libs/evidence-schema/src/validation/validateAttribute.ts
  - id: openwiki-source-6a3699c1d51070355b8c55a1
    resource: repo://libs/evidence-schema/src/validation/validateAttributeSource.ts
  - id: openwiki-source-106f352fca5bd14abc729108
    resource: repo://libs/evidence-schema/src/validation/validateDocument.ts
  - id: openwiki-source-4352f7162e6671288c9a1586
    resource: repo://libs/evidence-schema/src/validation/validateEntity.ts
  - id: openwiki-source-cb9aeac0c47f8f50c456f67d
    resource: repo://libs/evidence-schema/src/validation/validateEvidence.ts
  - id: openwiki-source-bfca71fdc96c1a1b34c96307
    resource: repo://libs/evidence-schema/src/validation/validateRelationship.ts
  - id: openwiki-source-9d71bbe1a7319af6028b4caa
    resource: repo://libs/evidence-schema/src/validation/validateRule.ts
  - id: openwiki-source-3f9097fab5789497594ae897
    resource: repo://libs/evidence-schema/src/validation/validateRuleTrigger.ts
  - id: openwiki-source-17d5e5cadf9fd0ffe7c695ab
    resource: repo://libs/evidence-schema/src/validation/validateStory.ts
generated: { by: "pi", at: "2026-12-08T11:13:44.479Z" }
---

# FM v11 modeling language and static validation

`@evidence/schema` defines the `11.0` FM document and CEL rule language. The manifest carries identity, version, entry contexts and optional source material; entities, relationships, rules and stories are managed in the `.evidence/model` source tree. The closed vocabulary derives persisted kinds and labels from one definition. Value types cover CEL scalars and business types such as decimal, money, enum, ID, list and map. Object IDs must be globally unique, and entity keys must also be unique; a duplicate does not replace the first indexed item.

## Entities and graph semantics

The strict syntax branches distinguish evidence, participants, roles and contexts and reject unknown keys. Domain, pre-contract and contract contexts own members; declared roots must be members, the contract root is unique, and domain hierarchies cannot have multiple parents or cycles. Parties and Things have Domain ownership and no legacy lifecycle field. Business evidence kinds cover inquiry, proposal, contract, fulfillment request, confirmation and other evidence. A declared stage must agree with the evidence kind. Responsibility roles belong to the appropriate context; an independent inquiry or proposal can have a Domain resource anchor.

Attribute names are unique within an entity and must be lower snake case; labels and meanings are nonempty. Business time roles are unique per entity and use required timestamp key data with the corresponding standard names, such as `signed_at`, `confirmed_at` or `created_at`. Sources and rule derivations are mutually exclusive. Domain and third-party roles can declare operations with typed inputs and outputs, idempotency and explicit 409/422/502/503 capability errors. Requests may opt in to asynchronous acceptance; confirmations can delegate callbacks to distinct third-party roles in the same context. A capability-output binding must match a connected role's operation and output type.

Relationship validation rejects invalid endpoints and self-edges. `plays_role` is constrained by the role and player kinds, and does not carry cardinality. `references` links business facts and resources; compensation forks cannot turn an intra-contract pairing into a cross-contract one. Optional `flowKind` defaults in interpretation to primary without modifying stored input. Clause classification (business, domain or boilerplate) is an ingestion vocabulary; optional document provenance and snippets have strictly checked UTF-16 ranges and are private author material, not public contract fields.

## CEL rules and authored stories

A derivation supplies a value and must claim the matching `derivedByRuleRef` target in the same context; it has no decision trigger. Preconditions and eligibility run before emission, invariants and completions on emission, and breach rules on emission or deadline. A completion or on-emission breach ties its confirmation to the request. Bindings are either entity references with optional cardinality or typed inputs, never both.

FM v11 supports `primary` stories and `breach_branch` stories, with a fork anchor required only on the latter. `prerequisites` reference prior story facts with optional aliases; read-only fixtures seed Domain resources. Steps bind roles and work objects, use explicit clocks and unique IDs, and may reference prior facts through `basedOn` and path parameters. Assertions use JSONPath keys. Expected HTTP rejections belong on a rule's typed counterexamples (anchor story and step, optional overrides, expected 4xx status), not on a third negative-story kind. Automatic defenses are derived separately by the acceptance compiler.

## Validation boundary

TypeScript types are inferred from Zod and generated JSON Schemas ship for external consumers. Syntax parsing is suitable for incremental desktop persistence; `strictValidateDomainModel` adds graph semantics, emits stable deduplicated codes with paths and optional object IDs, and does not normalize caller input in place. CLI compilation and lineage, FM checks, API projection and editor validation reuse this check. Scope completeness and traceability live in model-core, while evaluating a story or a real HTTP backend is a separate stage.

See [source formats](../model/source-formats.md), [key-data provenance](./key-data-and-provenance.md) and [FM checks and simulation](../model/checks-and-simulation.md).
