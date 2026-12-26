---
title: DSL & JSON Schemas
description: Reference for FM workspace AST files (model.json, entities, relationships, rules, stories, domain-stories, journeys) and the 10 published JSON Schema contracts.
docType: reference
nxProjects:
  - evidence-schema
nxTargets:
  - evidence-schema:test
covers:
  - libs/evidence-schema/schemas/*.schema.json
  - libs/evidence-delivery-contracts/schemas/workspace-config.schema.json
  - libs/evidence-schema/src/model/*.ts
---

# DSL & JSON Schemas

Evidence captures business agreements in a language-independent JSON AST (`ruleLanguage: "CEL"`). `@evidence/schema` publishes the model schemas and `@evidence/delivery-contracts` publishes the workspace configuration schema.

- [`model.schema.json`](https://github.com/evidence-modeling/Evidence/blob/main/libs/evidence-schema/schemas/model.schema.json)
- [`entity.schema.json`](https://github.com/evidence-modeling/Evidence/blob/main/libs/evidence-schema/schemas/entity.schema.json)
- [`relationship.schema.json`](https://github.com/evidence-modeling/Evidence/blob/main/libs/evidence-schema/schemas/relationship.schema.json)
- [`rule.schema.json`](https://github.com/evidence-modeling/Evidence/blob/main/libs/evidence-schema/schemas/rule.schema.json)
- [`story.schema.json`](https://github.com/evidence-modeling/Evidence/blob/main/libs/evidence-schema/schemas/story.schema.json)
- [`domain-story.schema.json`](https://github.com/evidence-modeling/Evidence/blob/main/libs/evidence-schema/schemas/domain-story.schema.json)
- [`journey.schema.json`](https://github.com/evidence-modeling/Evidence/blob/main/libs/evidence-schema/schemas/journey.schema.json)
- [`workspace-config.schema.json`](https://github.com/evidence-modeling/Evidence/blob/main/libs/evidence-delivery-contracts/schemas/workspace-config.schema.json)
- [`compiled-model.schema.json`](https://github.com/evidence-modeling/Evidence/blob/main/libs/evidence-schema/schemas/compiled-model.schema.json) (compiled document snapshot emitted by `evidence compile`)
- [`traceability.schema.json`](https://github.com/evidence-modeling/Evidence/blob/main/libs/evidence-schema/schemas/traceability.schema.json) (attribute lineage graph emitted by `evidence lineage`)

## 1. Model Manifest (`model.json`)

Declares the model ID, name, rule language, and required verification entry contexts (`entryContextRefs`):

```json
{
  "type": "fm_model",
  "id": "commodity-rfp",
  "name": "商品询价与订单签约",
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

- **Boundary Capabilities (`capabilities`)**: `role.domain` and `role.third_party` can declare operations with `name`, `label`, `description`, `inputs`, `outputs` (min 1), plus optional `errors` (`code`, `label`, `httpStatus: 409 | 422 | 502 | 503`, `retryable`) and `idempotency` (`none` / `natural-key` / `idempotency-key`). For third-party operations, delivery adds missing retryable `502`/`503` responses and passes a generated idempotency key to the provider when the mode is omitted or `none`. The source model is unchanged.
- **Business state changes in offline rehearsal**: A capability operation can declare `storyStateChanges`. Each binding names `entityRef` (the business object's UUID), `field` (the target attribute), and three distinct outputs from the same operation: `instanceIdOutput` must be an `id` for that instance, and `beforeOutput` and `afterOutput` must match the attribute's type. Bind all three outputs to receipt attributes with `capability-output`, then supply the observed examples in the story step's `values`. Desktop shows a row only when all three samples are present and the value changed. This is an offline example, not a live HTTP acceptance result.
- **Channel entrances**: A unique primary `references` edge with `targetCardinality: { "min": 1, "max": 1 }` nests an entry under its Domain participant. `entryPlacement: "top_level"` overrides nesting. Multiple or repeatable subjects stay top-level and supply instance IDs in the body. A service-only entry may declare `subjectMatter: "service"`.
- **Negotiation and signing**. Within one `pre_contract` Context, each later RFP or Proposal references its predecessor of the opposite kind. The chain must be acyclic. Only a Proposal with no subsequent response can use `signs` to create a Contract. An RFP cannot sign, even if it ends the chain. The caller supplies the agreed terms by value at signing.
- **Async Acceptance & Callbacks**: Only `fulfillment_request` may declare `asyncAcceptance: true` (`202 Accepted` with `ev:result` polling on GET); `fulfillment_confirmation` may set `callbackRoleRefs` to authorize a local `role.third_party` callback caller.

### Attribute Time Roles & Provenance Rules

- **`timeRole`**: `started_at` (`start`) and `expired_at` (`deadline`) on `rfp` / `proposal` / `fulfillment_request`; `signed_at` (`occurrence`) on `contract`; `confirmed_at` (`occurrence`) on `fulfillment_confirmation`; `created_at` (`occurrence`) on `other_evidence`. Any attribute with a `timeRole` must use `valueType: "timestamp"`, `required: true`, and `keyData: true`.
- **Attribute sources**. An attribute cannot declare both `source` and `derivedByRuleRef`. `source.kind` accepts three values.
  - `fact` records a fact established by the evidence itself. It is valid on `fulfillment_request`, `fulfillment_confirmation`, and `other_evidence`.
  - `reference` uses `entityRef` and `attribute` to point to a type-compatible field on a contract, a domain participant, or another evidence record. A contract cannot use a channel or any of its evidence as `source.entityRef`. It also cannot link back to channel evidence via `references`.
  - `capability-output` uses `roleRef`, `operation`, and `output` to bind a type-compatible capability result. The evidence links to the role via `references` or `callbackRoleRefs`.

## 3. Relationships (`relationships/*.json`)

| `kind`       | Purpose                                                                                                           | Constraints                                                                                                                                                                                                                                    |
| ------------ | ----------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `references` | Links between evidence, contracts and subject matters, requests and confirmations, or cross-contract dependencies | Supports `flowKind` (`primary` / `breach_compensation` / `escalation`) and endpoint cardinalities (`min`, `max: number \| "many"`). `terminalRemedyKind` (`lawsuit`, `arbitration`, `contract_termination`) requires `flowKind: "escalation"`. |
| `signs`      | A terminal `proposal` in `pre_contract` signs a `contract` in a Contract Context                                  | Both endpoint cardinalities are optional. Only `primary` flow is allowed. Omit `terminalRemedyKind`.                                                                                                                                           |
| `plays_role` | Binds `Party → role.party` or `Evidence → role.evidence`                                                          | Disallows `sourceCardinality` and `targetCardinality`; `flowKind` (if present) must be `primary`.                                                                                                                                              |

Example `plays_role` binding from `video-vip-membership`:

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

Only the three rule kinds below accept `counterexamples`. Each example identifies an existing positive step with `storyId` and `atStepId` and has its own `id` and `title`. Use `inputs` to override values and `expect` only for additional business assertions.

By default, acceptance replays all operations before the target step. With `basedOn`, replay stops after the last referenced step in story order and then attempts the target operation. Fulfillment requests use the specified evidence, and domain writes use the aggregate version at that point. For example, cite only the signing step to verify that work cannot start before the deposit arrives.

Acceptance replays the prefix and checks that the named rule rejects the write. Both runtimes derive the HTTP status and `ProblemDetails.code` from `rule.kind`. The compiler supplies `$.status`, `$.code`, and `$.failedRuleRef` and rejects those keys in `expect`.

| `rule.kind`    | HTTP status | `ProblemDetails.code` |
| -------------- | ----------- | --------------------- |
| `eligibility`  | 422         | `guard.rejected`      |
| `precondition` | 409         | `guard.rejected`      |
| `invariant`    | 409         | `invariant.violated`  |

## 5. Business Stories (`stories/*.json`)

- `primaryContextRef` identifies a single contract or pre-contract context. Every local `workObjectRef` must belong to it.
- A `breach_branch` must fork within the same contract. Anchor `forkedFrom.stepId` to a fulfillment request or evidence with an outgoing `breach_compensation` or `escalation` reference. Role slots cannot be anchors. An optional `forkedFrom.asOf` must fall between the parent anchor and the first branch step, inclusively, including after clock shifts.
- A fork cuts off that instance at the anchor. Use separate aliases to rehearse both normal completion and breach. For cross-contract recovery, use a `primary` story and cite reachable evidence from each upstream breach branch in a local `basedOn` or `pathParameters.stepRef`.
- `prerequisites` contains `{ storyId, stepId?, alias? }`. A step anchor limits replay to a prefix; an alias isolates another instance. Use `storyId#stepId` or `alias#stepId` for preceding evidence.
- Use a local `role.evidence` as a delegation slot. A provider declares `inputs: [{ id, entityRef }]` and references the input ID in `basedOn` or `pathParameters.stepRef`.
- `fixtures` seed Domain participants before replay. `values`, `asOf`, and `expect` describe the business example and successful response; they do not define technical rejections.
- Role permissions and read stories describe who can read each result. Steps with the retired `observations` field fail validation. Follow the [migration guide](./workspace-layout#migrate-an-existing-workspace) to hand off UI requirements and obtain approval before editing source files.

## 6. Domain lifecycle stories (`domain-stories/domain-story--*.json`)

A file declares `type: "domain_story"`, a unique `id`, `title`, `contextRef`, `rootEntityRef` and ordered `steps`. The compiled document stores these files in `domainStories`. Only this story type can write domain participants. Keep transaction prices on business evidence and use capabilities for external services.

- The root must appear in the domain's `rootRefs`. Each child has one path to that root through same-domain `references`. Declare a non-empty `roleRefs` array on each writable participant. Use `role.party` IDs from this domain. A root's `plays_role` grants owner access down its tree. A role without a player has global access wherever granted.
- Every step has `id`, `actingRoleRef`, `entityRef` and `operation`. `actorSlot` defaults to `primary`. Use `foreign` to identify another subject. `asOf` is an optional UTC timestamp. `values` contains caller fields and defaults to `{}`. `expect` maps response JSONPaths to expected values.
- Use `create` for a root. To create a child, set `parentStepRef` to an earlier step for its parent. `read`, `update`, `replace` and `delete` take a `targetStepRef` to an earlier live instance. Reads and deletes have no inputs. `immutable: true` on a participant attribute excludes it from all request bodies. Evidence attributes cannot use it.
- A `precondition` with `trigger.event: "before_write"` compares `previous` and `next`. The former is null on create and the latter is null on delete. An `invariant` with `trigger.event: "on_write"` checks the candidate tree before commit. Both use the participant UUID as `trigger.subjectRef`. Bind `column` to the column UUID to require `column.status == 'published' ? size(column.chapters) >= 1 : true`.

See the [complete publishing lifecycle](https://github.com/evidence-modeling/example-column-subscription/blob/main/.evidence/model/domain-stories/domain-story--column-lifecycle.json). The compiler captures generated IDs and the latest strong aggregate ETag for subsequent writes.

## 7. Journeys (`journeys/*.json`)

A journey names a `rootStoryId` and supports two kinds of bindings. Optional `prerequisites` lists distinct domain story IDs in execution order, such as `["column-lifecycle"]`. A run scoped to the business context reads the original fixture URIs.

- In `prerequisiteBindings`, set `targetRef` to the root prerequisite key (`alias` if present, otherwise `storyId`) or `storyId#key` for a nested story. Specify at least one of `providerStoryId` to switch providers, `stepId` to set the cutoff, and `instanceOverrides` to configure the rehearsal. Replacements preserve the reference prefix. Duplicate targets and changes to `forkedFrom` are invalid.
- Each `roleBindings` entry identifies `slotStepRef`, `providerStoryId`, `returnStepId`, and an `inputBindings` map from input IDs to preceding facts. The returned evidence must play the slot's role via `plays_role`. An optional `alias` isolates the provider instance. Bind every reachable slot and omit slots beyond a fork cutoff.

Use `evidence story --flow <id>` to inspect a story or journey. Unbound fragments do not export standalone acceptance flows.

## Related Reading

- [`evidence-schema` Library](/en/libraries/evidence-schema) — TypeScript SDK types, two-stage static validation API, and read-only domain queries.
- [Validation Codes & Stage Gate Diagnostics](/en/reference/diagnostics) — lookup table for `ValidationCode`, scope completeness blockers, and CEL lineage errors.
- [Module 1: Schema Contracts & Workspace IO](/en/architecture/schema-and-io) — architectural boundaries between the schema ring and disk persistence.
