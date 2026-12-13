---
type: concept
title: Key data, derivation and provenance
description: How Evidence tracks business field providers, key-data decisions, and CEL lineage.
tags: [key-data, lineage, provenance, cel, model]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-13T02:06:15.365Z
sources:
  - id: openwiki-source-000b39f31699cab4b8d68ff9
    resource: repo://libs/desktop/feature-inspector/src/inspector/AttributeDataGrid.tsx
  - id: openwiki-source-1bcdd5bda2c60a0dc3de3aef
    resource: repo://libs/evidence-api/src/projection/modelDelivery.ts
  - id: openwiki-source-b0e375f7daff08ad608bc15f
    resource: repo://libs/evidence-model-core/src/diagnostics/sensorReport.ts
  - id: openwiki-source-bab9cd022cd0c06c4edacf32
    resource: repo://libs/evidence-model-core/src/diff/modelDiff.ts
  - id: openwiki-source-3eab2ef500227664eb92f072
    resource: repo://libs/evidence-model-core/src/keyData/attributeSources.ts
  - id: openwiki-source-f4983b717b76eb5f0cfd69e1
    resource: repo://libs/evidence-model-core/src/keyData/keyDataLedger.spec.ts
  - id: openwiki-source-affb6c00c48ce99fa8d2ada0
    resource: repo://libs/evidence-model-core/src/keyData/keyDataLedger.ts
  - id: openwiki-source-6ae112c0484c9c5489334ff5
    resource: repo://libs/evidence-model-core/src/story/flowStoryProjector.ts
  - id: openwiki-source-9008514a60858ff717f539ab
    resource: repo://libs/evidence-model-core/src/validation/fmCheck.ts
  - id: openwiki-source-bb6561cac02f8a21961ea926
    resource: repo://libs/evidence-model-core/src/validation/scope.ts
  - id: openwiki-source-94d8041b675559a722964cce
    resource: repo://libs/evidence-model-core/src/validation/traceability.ts
  - id: openwiki-source-25b1b611aedd0cd58919fa02
    resource: repo://libs/evidence-model-session/src/mutations/fieldSource.spec.ts
  - id: openwiki-source-e6486731de7e719a114b7196
    resource: repo://libs/evidence-model-session/src/mutations/fieldSource.ts
  - id: openwiki-source-ebae7169c4c86b4368b9d4c7
    resource: repo://libs/evidence-schema/src/model/document.ts
  - id: openwiki-source-8b53e11e448e84683dfc92bb
    resource: repo://libs/evidence-schema/src/model/entity.ts
  - id: openwiki-source-e68739f406cbfc417aa82256
    resource: repo://libs/evidence-schema/src/queries/keyDataSource.spec.ts
  - id: openwiki-source-6417a58871bb0404de4baae3
    resource: repo://libs/evidence-schema/src/queries/keyDataSource.ts
  - id: openwiki-source-7aed25111123fce300757a93
    resource: repo://libs/evidence-schema/src/schemaArtifacts.ts
  - id: openwiki-source-ab63beeba62d91fbb6eefa47
    resource: repo://libs/evidence-schema/src/validation/strictValidate.capabilities.spec.ts
  - id: openwiki-source-44f2685b1c7e74b441f87486
    resource: repo://libs/evidence-schema/src/validation/validateAttribute.ts
  - id: openwiki-source-a95bfdec9319d9f3e59bd06e
    resource: repo://libs/evidence-schema/src/validation/validateAttributeSource.spec.ts
  - id: openwiki-source-6a3699c1d51070355b8c55a1
    resource: repo://libs/evidence-schema/src/validation/validateAttributeSource.ts
  - id: openwiki-source-8403875fa55bb4a80fcc5445
    resource: repo://libs/evidence-sensors/src/native/nativeKeyDataAudit.ts
  - id: openwiki-source-6158767bcaa9474b5a41084f
    resource: repo://libs/evidence-sensors/src/native/nativeSensors.ts
generated: { by: "codex", at: "2026-12-13T02:06:15.365Z" }
---

# Key data, derivation and provenance

`keyData: true` determines whether a field enters the ledger. A provider category explains how a modeled value is obtained. Lineage checks the references and rules that produce it; neither demonstrates backend behavior.

## Ledger and readiness

The shared vocabulary defines ten source categories: `derived`, `capability-output`, `contract-term`, `domain-source`, `negotiation-source`, `preceding-evidence`, `result-fact`, `request-input`, `needs-decision` and `other`. Classification prefers a derivation, then a verified explicit source, then modeled defaults. It infers the business meaning of `fact` from the host evidence and the meaning of `reference` from the target entity. A reference to a contract is a contract term, a reference to a domain participant is a domain source, and a reference to other evidence or a signing channel is preceding evidence. For example, a contract field can default to a term, a participant field to a domain source, and request start time to request input. A confirmation's standard occurrence time can default to a result fact, but other confirmation fields are not assumed to have providers. Invalid explicit sources or cycles produce `ATTRIBUTE_SOURCE_UNVERIFIED` and lower the classification to `needs-decision`. `other` is neither a resolved provider nor a decision-owed item.

A derived ledger item carries the rule, expression and provider bindings (entity and cardinality or runtime type). The native audit lists encountered categories and unresolved `entity#attribute` paths with types and context, and pairs derived entries with the fields their rules read. The inspector uses the same ledger; the typed source-binding operator checks the replacement before deleting a previous derivation, and can create a missing field from a capability output. Baseline model diffs compare source, rule and expression drift as well as decisions owed on both sides.

The report counts all decisions but limits the listed warnings to 40. Missing decisions are not blocking report findings, yet they prevent `isStageGateReady`: readiness also requires an explicit passing gate, zero blocking findings and clean API coverage and compatibility. A zero owed count is not proof that every provider is known. Business time roles have defined names and require timestamp key-data fields; missing required time fields are a scope-completeness issue.

## CEL lineage

Traceability walks the scoped CEL AST rather than searching expression strings. It resolves static member and index reads to modeled properties; many-valued bindings need collection macros and dynamic indexes cannot prove field-level lineage. It joins rule reads and writes with validated direct source edges, rejects unknown reads, conflicting or mismatched derivations and dependency cycles, and sorts the graph deterministically. Derivation edges carry `ruleRef`, and direct source edges carry `sourceKind: "reference"`. A key-data derivation must actually read a model attribute; a used type-only scalar must be modeled as a provider, without banning literal constants. Lineage errors block FM checks, unlike an open provider decision in the ledger.

## Source material

Contracts, interviews, and blueprints inform the initial story and stay outside persisted model fields. That is distinct from field provenance, which records how a modeled value is obtained. Sensors analyze model inputs, including live snapshots when supplied, not the accuracy of the interview record.

Focused ledger, source validation, lineage and sensor tests cover precedence, explicit marker filtering, capability output, dependency cycles and report summaries. See [FM language](./fm-dsl.md), [sensors](../agents/sensor-orchestration.md) and [canvas inspector](../desktop/canvas-and-inspector.md).
