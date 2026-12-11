---
title: DSL & JSON Schemas (FM v13)
description: Reference for FM v13 workspace AST files (model.json, entities, relationships, rules, stories, journeys) and the 8 published JSON Schema contracts.
docType: reference
nxProjects:
  - evidence-schema
nxTargets:
  - evidence-schema:test
covers:
  - libs/evidence-schema/schemas/*.schema.json
  - libs/evidence-schema/src/model/*.ts
---

# DSL & JSON Schemas (FM v13)

Evidence captures business agreements in a language-independent JSON AST (`schemaVersion: "13.0"`, `ruleLanguage: "CEL"`). All 8 official JSON Schema Draft 2020-12 specifications live in `libs/evidence-schema/schemas/`:

- [`model.schema.json`](https://github.com/JayClock/Evidence/blob/main/libs/evidence-schema/schemas/model.schema.json)
- [`entity.schema.json`](https://github.com/JayClock/Evidence/blob/main/libs/evidence-schema/schemas/entity.schema.json)
- [`relationship.schema.json`](https://github.com/JayClock/Evidence/blob/main/libs/evidence-schema/schemas/relationship.schema.json)
- [`rule.schema.json`](https://github.com/JayClock/Evidence/blob/main/libs/evidence-schema/schemas/rule.schema.json)
- [`story.schema.json`](https://github.com/JayClock/Evidence/blob/main/libs/evidence-schema/schemas/story.schema.json)
- [`journey.schema.json`](https://github.com/JayClock/Evidence/blob/main/libs/evidence-schema/schemas/journey.schema.json)
- [`compiled-model.schema.json`](https://github.com/JayClock/Evidence/blob/main/libs/evidence-schema/schemas/compiled-model.schema.json) (compiled document snapshot emitted by `evidence compile`)
- [`traceability.schema.json`](https://github.com/JayClock/Evidence/blob/main/libs/evidence-schema/schemas/traceability.schema.json) (attribute lineage graph emitted by `evidence lineage`)

## 1. Model Manifest (`model.json`)

Declares the model ID, name, version, rule language, and required verification entry contexts (`entryContextRefs`):

```json
{
  "type": "fm_model",
  "schemaVersion": "13.0",
  "id": "commodity-rfp",
  "name": "商品询价与订单签约",
  "version": "1.0.0",
  "ruleLanguage": "CEL",
  "entryContextRefs": ["c4ba2d7b-cf05-58b9-95e4-d24365c36c34"]
}
```

## 2. Entities (`entities/*.json`)

Every entity carries a permanent UUID `id`, a globally unique business `key` (used for file names and derived API routes), an English business `name`, and a Chinese display `label`.

| `category`    | Allowed `kind` Values                                                                              | Notable Fields                                                                                                                                                              |
| ------------- | -------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `context`     | `contract`, `pre_contract`, `domain`                                                               | Cannot carry `contextRef`                                                                                                                                                   |
| `participant` | `party`, `thing`                                                                                   | `thing` requires `contextRef`                                                                                                                                               |
| `role`        | `party`, `domain`, `third_party`, `context`, `evidence`                                            | Requires `contextRef`; cannot carry `responsibleRoleRef` or `roleRefs`; `domain`/`third_party` may declare `capabilities`                                                   |
| `evidence`    | `rfp`, `proposal`, `contract`, `fulfillment_request`, `fulfillment_confirmation`, `other_evidence` | `responsibleRoleRef`, `stage`, `fulfillmentAction` (request only), `asyncAcceptance`, `callbackRoleRefs` (confirmation only), `entryPlacement`, `subjectMatter`, `roleRefs` |

### Role Capabilities & Advanced Semantics

- **Boundary Capabilities (`capabilities`)**: `role.domain` and `role.third_party` can declare operations with `name`, `label`, `description`, `inputs`, `outputs` (min 1), plus optional `errors` (`code`, `label`, `httpStatus: 409 | 422 | 502 | 503`, `retryable`) and `idempotency` (`none` / `natural-key` / `idempotency-key`).
- **Channel entrances**: A unique primary `references` edge with `targetCardinality: { "min": 1, "max": 1 }` nests an entry under its Domain participant. `entryPlacement: "top_level"` overrides nesting. Multiple or repeatable subjects stay top-level and supply instance IDs in the body. A service-only entry may declare `subjectMatter: "service"`.
- **Negotiation**: A later RFP or Proposal references its predecessor of the opposite kind within the same `pre_contract` Context. The references must be acyclic. A Contract can sign from a terminal RFP or Proposal, never the reverse. On that entrance, a matching `preceding-evidence` source inherits terms server-side; direct signing still accepts those fields.
- **Async Acceptance & Callbacks**: Only `fulfillment_request` may declare `asyncAcceptance: true` (`202 Accepted` with `ev:result` polling on GET); `fulfillment_confirmation` may set `callbackRoleRefs` to authorize a local `role.third_party` callback caller.

### Attribute Time Roles & Provenance Rules

- **`timeRole`**: `started_at` (`start`) and `expired_at` (`deadline`) on `rfp` / `proposal` / `fulfillment_request`; `signed_at` (`occurrence`) on `contract`; `confirmed_at` (`occurrence`) on `fulfillment_confirmation`; `created_at` (`occurrence`) on `other_evidence`. Any attribute with a `timeRole` must use `valueType: "timestamp"`, `required: true`, and `keyData: true`.
- **Mutual exclusion & explicit sources**: An attribute cannot declare both `source` and `derivedByRuleRef`. `source.kind` accepts `request-input` (requests only), `result-fact` (confirmations / `other_evidence` only), `contract-term` / `domain-source` / `preceding-evidence` (`entityRef` + `attribute` required), and `capability-output` (`{ kind: "capability-output", roleRef, operation, output }` where the evidence references the capability role via `references` or `callbackRoleRefs` with matching `valueType`).

## 3. Relationships (`relationships/*.json`)

| `kind`       | Purpose                                                                                                           | Constraints                                                                                                                                                                                                                                    |
| ------------ | ----------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `references` | Links between evidence, contracts and subject matters, requests and confirmations, or cross-contract dependencies | Supports `flowKind` (`primary` / `breach_compensation` / `escalation`) and endpoint cardinalities (`min`, `max: number \| "many"`). `terminalRemedyKind` (`lawsuit`, `arbitration`, `contract_termination`) requires `flowKind: "escalation"`. |
| `plays_role` | Binds `Party → role.party` or `Evidence → role.evidence`                                                          | Disallows `sourceCardinality` and `targetCardinality`; `flowKind` (if present) must be `primary`.                                                                                                                                              |

Example `plays_role` binding from `examples/video-vip-membership`:

```json
{
  "type": "relationship",
  "id": "relation.confirmation.auto-debit-role.recharge-confirmation",
  "kind": "plays_role",
  "sourceRef": "89f27bf7-47a6-595b-b50a-8ece8b1cc9ed",
  "targetRef": "5a519521-61de-5f6d-8198-97ac3ef6ab99",
  "label": "自动代扣回执作为主协议当期的充值确认"
}
```

## 4. CEL Rules (`rules/*.json`)

Supported `kind` values: `derivation`, `precondition`, `invariant`, `eligibility`, `completion`, `breach`. `derivation` rules require a `target` (`entityRef` + `attribute`). `bindings` map CEL identifiers to either single (`one`) or collection (`many`) entities or typed values. Supported `resultType`s: `bool`, `int`, `uint`, `double`, `decimal`, `string`, `bytes`, `timestamp`, `duration`, `date`, `money`, `enum`, `id`, `list`, `map`, `dynamic`.

Rules can declare `counterexamples` with `id`, `title`, `storyId`, `atStepId`, and `expectedStatus` (400–499). Optional `inputs`, `basedOn`, and `expect` define the input overrides, causal dependencies, and response assertions. Acceptance replays the positive prefix and verifies the target rule rejected the attempt.

## 5. Domain Stories (`stories/*.json`)

- `primaryContextRef` identifies a single contract or pre-contract context. Every local `workObjectRef` must belong to it. The same restriction applies to `breach_branch`; `forkedFrom` anchors a branch in its own context.
- `prerequisites` contains `{ storyId, stepId?, alias? }`. A step anchor limits replay to a prefix; an alias isolates another instance. Use `storyId#stepId` or `alias#stepId` for preceding evidence.
- Use a local `role.evidence` as a delegation slot. A provider declares `inputs: [{ id, entityRef }]` and references the input ID in `basedOn` or `pathParameters.stepRef`.
- `fixtures` seed Domain participants before replay. `values`, `asOf`, and `expect` describe the business example and successful response; they do not define technical rejections.

## 6. Journeys (`journeys/*.json`)

A journey names a `rootStoryId`. Each `roleBindings` entry identifies `slotStepRef`, `providerStoryId`, `returnStepId`, and an `inputBindings` map from input IDs to preceding facts. The returned evidence must play the slot's role. An optional `alias` isolates the provider instance. `prerequisiteOverrides` replaces a root prerequisite by its alias or story ID; references keep their original prefix. Use `evidence story --flow <id>` to inspect either type. Unbound fragments do not export standalone acceptance flows.

## Related Reading

- [`evidence-schema` Library](/en/libraries/evidence-schema) — TypeScript SDK types, two-stage static validation API, and read-only domain queries.
- [Validation Codes & Stage Gate Diagnostics](/en/reference/diagnostics) — lookup table for `ValidationCode`, scope completeness blockers, and CEL lineage errors.
- [Module 1: Schema Contracts & Workspace IO](/en/architecture/schema-and-io) — architectural boundaries between the schema ring and disk persistence.
