---
title: Validation Codes & Stage Gate Diagnostics
description: Searchable reference for model-core static ValidationCodes, evidence-model-core completeness and traceability blockers, and non-blocking ModelAdvisoryCodes.
docType: reference
nxProjects:
  - evidence-schema
  - evidence-model-core
nxTargets:
  - evidence-schema:test
  - evidence-model-core:test
covers:
  - libs/evidence-model-core/src/validation/errors.ts
  - libs/evidence-model-core/src/validation/scope/completeness.ts
  - libs/evidence-model-core/src/validation/traceability.ts
---

# Validation Codes & Stage Gate Diagnostics

Errors reported by `evidence check`, `strictValidateDomainModel`, or the Desktop Delivery Center come from two layers:

1. **`evidence-model-core` Static Validation (`ValidationCode`)**: enforces AST syntax, entity placement, canonical time attributes, `plays_role` endpoints, rule triggers, and story references.
2. **`evidence-model-core` Stage Gates & Lineage**: runs after static consistency to enforce CEL traceability, scope completeness (`completenessGaps`), breach compensation flows (`breachFlowGaps`), and non-blocking advisories (`ModelAdvisoryCode`).

> Use the built-in site search in the top bar to jump straight to any error code (such as `playsRole.momentOnly` or `nonCanonicalName`) or message keyword.

## 1. Identifiers, Entities & Context Ownership (`evidence-model-core`)

| Code                                                                      | Cause                                                                              | Minimal Wrong Example (Don't)                                                              | Minimal Right Example (Do)                                                       |
| :------------------------------------------------------------------------ | :--------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------- |
| `id.invalid`                                                              | Entity `id` is not a lowercase 36-char UUID                                        | `"id": "entity.order"`                                                                     | `"id": "7a1f3e20-9b44-4c68-8f12-1e3a9d5b6c01"`                                   |
| `id.duplicate` / `key.duplicate`                                          | Two objects share the same `id` or business `key`                                  | Two entities both use `"key": "evidence.order"`                                            | Assign unique `id` and `key` values; use `upsert_entities` to rename keys        |
| `entity.unknownField`                                                     | Object contains an undeclared property rejected by `.strict()`                     | Adding `"position": { "x": 100 }` onto `EntityAST`                                         | Remove ad-hoc UI fields; store layout metadata outside model JSON                |
| `entity.contextRef.missing` / `entity.contextRef.forbidden`               | A `participant` or `role` omits `contextRef`, or a `context` declares `contextRef` | Setting `"contextRef": "<uuid>"` on a `context` entity                                     | Point `participant`/`role` to its owning context; omit `contextRef` on `context` |
| `entity.responsibleRole.notPartyRole` / `entity.responsibleRole.foreign`  | `responsibleRoleRef` points to a non-party role or a role in another context       | Setting `responsibleRoleRef` to a `role.domain` or foreign role                            | Point to a `role.party` inside the **same** context                              |
| `entity.roleRefs.count`                                                   | `evidence.contract` does not declare two distinct local Party Roles                | Only 1 item in `contract.roleRefs`                                                         | Provide 2 distinct `role.party` UUIDs from the same contract context             |
| `entity.domainHierarchy.ambiguousParent` / `entity.domainHierarchy.cycle` | Domain `thing` has multiple aggregate parents or participates in a reference cycle | `A -> B` and `B -> A`, or `C` owned by both `A` and `B`                                    | Declare independent roots in the domain context's `rootRefs` and break cycles    |
| `entity.preContract.entryPlacement`                                       | Invalid entry placement                                                            | Apply it only to an entry; `anchored` needs one 1..1 primary Domain participant reference. |
| `relationship.negotiation.cycle`                                          | RFP/Proposal negotiation references form a cycle                                   | Point each new round to its earlier predecessor.                                           |
| `relationship.signs.duplicate`                                            | Duplicate signing edge                                                             | Two `signs` edges for the same pair                                                        | Keep one edge per Proposal and Contract pair.                                    |
| `relationship.signs.endpoints`                                            | Invalid signing endpoints                                                          | `rfp --signs--> contract`                                                                  | Use `proposal --signs--> contract`.                                              |
| `relationship.signs.crossContext`                                         | Incorrect context ownership                                                        | Proposal outside `pre_contract`                                                            | Place the Proposal in `pre_contract` and the Contract in a Contract Context.     |
| `relationship.signing.nonTerminal`                                        | A later negotiation round responds to the signing Proposal                         | A counter-inquiry follows the Proposal                                                     | Move `signs` to the final Proposal.                                              |

## 2. Attributes, Time Roles & Provenance (`evidence-model-core`)

| Code                                                                        | Cause                                                                                               | Minimal Wrong Example (Don't)                                                                        | Minimal Right Example (Do)                                                                                                                                           |
| :-------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `attribute.time.nonCanonicalName`                                           | Attribute with `timeRole` uses a non-canonical name for its evidence kind                           | `{ "name": "order_time", "timeRole": "occurrence" }` on a `contract`                                 | Use canonical names: `signed_at` (`contract`), `confirmed_at` (`fulfillment_confirmation`), `created_at` (`other_evidence`), `started_at` / `expired_at` (intervals) |
| `attribute.time.notKeyTimestamp`                                            | Attribute with `timeRole` is missing `valueType: "timestamp"`, `required: true`, or `keyData: true` | `{ "name": "signed_at", "timeRole": "occurrence", "valueType": "string" }`                           | Declare all three: `"valueType": "timestamp", "required": true, "keyData": true`                                                                                     |
| `attribute.source`                                                          | Attribute declares both `source` and `derivedByRuleRef`, or `source` has an invalid provider/type   | Setting both `"source": { "kind": "fact" }` and `"derivedByRuleRef": "rule.x"`                       | Pick one provenance mechanism; use a `derivation` rule for cross-type conversions                                                                                    |
| `attribute.capabilitySource.conflict`                                       | A `capability-output` attribute also declares `derivedByRuleRef`                                    | Both `source.kind: "capability-output"` and `derivedByRuleRef`                                       | Keep `capability-output` and remove `derivedByRuleRef`                                                                                                               |
| `attribute.capabilitySource.unlinked`                                       | Evidence reads a capability role output without linking to that role                                | Attribute has `capability-output`, but evidence lacks `references` or `callbackRoleRefs` to the role | Add a `references` edge (or `callbackRoleRefs`) from the evidence to the `role.domain` / `role.third_party`                                                          |
| `attribute.capabilitySource.unresolved` / `attribute.capabilitySource.type` | Referenced operation/output does not exist or its `valueType` mismatches the attribute              | Unknown `operation` name or mapping `int` output to `decimal` attribute                              | Match the role's `capabilities[].outputs[]` name and `valueType`                                                                                                     |

## 3. Relationships & Cross-Contract Collaboration (`evidence-model-core`)

| Code                                           | Cause                                                                                                                             | Minimal Wrong Example (Don't)                                   | Minimal Right Example (Do)                                                                                                            |
| :--------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------ |
| `relationship.playsRole.momentOnly`            | Interval evidence (`rfp`, `proposal`, `fulfillment_request`) attempts to play `role.evidence`                                     | `fulfillment_request --plays_role--> role.evidence`             | Connect **moment** evidence (`contract`, `fulfillment_confirmation`, `other_evidence`) to `role.evidence`                             |
| `relationship.playsRole.endpoints`             | Disallowed `plays_role` endpoint pair (e.g., targeting `role.domain` or `role.third_party`)                                       | `participant.thing --plays_role--> role.party`                  | Only bind `participant.party -> role.party`, `context.contract -> role.context`, or `moment evidence / role.context -> role.evidence` |
| `relationship.contractPair`                    | Direct relationship between two `evidence.contract` entities                                                                      | `contract A --references--> contract B`                         | Bridge contracts via `plays_role` onto `role.context` or `role.evidence`                                                              |
| `relationship.fulfillment.sameResponsibleRole` | Confirmation and its request share the same `responsibleRoleRef`                                                                  | Both request and confirmation owned by `role.buyer`             | Assign distinct `role.party` owners to enforce segregation of duty                                                                    |
| `relationship.references.crossContext`         | Cross-context `references` violates boundary rules (e.g., referencing a foreign boundary role or cross-context `proposal -> rfp`) | Evidence referencing a `role.domain` in another context         | Place boundary roles inside the owning context or bridge through valid cross-contract links                                           |
| `relationship.cardinality`                     | Cardinality declared on `plays_role` or a reference to a boundary role                                                            | `evidence --references--> role.domain` with `sourceCardinality` | Remove `sourceCardinality` / `targetCardinality` on boundary role refs and `plays_role`                                               |

## 4. CEL Rules & Domain Stories (`evidence-model-core`)

| Code                                                   | Cause                                                                                           | Minimal Wrong Example (Don't)                                    | Minimal Right Example (Do)                                                               |
| :----------------------------------------------------- | :---------------------------------------------------------------------------------------------- | :--------------------------------------------------------------- | :--------------------------------------------------------------------------------------- |
| `rule.derivation.mismatch` / `rule.derivation.context` | Derivation `target` and attribute `derivedByRuleRef` are asymmetric or cross an invalid context | Rule targets `total`, but attribute omits `derivedByRuleRef`     | Keep `rule.target` and `derivedByRuleRef` symmetric within the owning context            |
| `rule.trigger.required` / `rule.trigger.invalidEvent`  | A `completion` or `breach` rule omits a valid `trigger` or uses an unsupported event            | `completion` rule without `trigger`                              | Declare a valid `trigger` (e.g., `on_emit` / `on_deadline`) targeting an existing entity |
| `story.fork`                                           | A `breach_branch` omits a valid `forkedFrom: { storyId, stepId }`                               | `kind: "breach_branch"` with no `forkedFrom`                     | Point `forkedFrom` to the parent story and step where the branch diverges                |
| `story.reference`                                      | Step references a missing entity, local step, or parent step                                    | Referencing a parent step by bare `stepId` inside a child branch | Use bare `stepId` locally; use `storyId#stepId` for inherited parent steps               |

## 5. Stage Gate & Traceability Blockers (`evidence-model-core`)

Once static validation passes, `evidence check --scope <contextId>` runs **`analyzeTraceability`**, **`completenessGaps`**, and **`breachFlowGaps`**. Any finding below blocks scope completion and delivery export.

### 5.1 Scope Completeness Blockers (`completenessGaps`)

| Message Pattern                                                                                             | Cause                                                                                | How to Fix                                                                                |
| :---------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------- |
| `<contextId>: contract Context requires a root`                                                             | Contract or domain context omits `rootRefs`                                          | Set `rootRefs` on the context (pointing to its `evidence.contract` for contract contexts) |
| `<contractId>: Contract requires two distinct Party Roles`                                                  | Contract evidence lacks two distinct signing party roles                             | Populate `evidence.contract.roleRefs` with 2 distinct local `role.party` UUIDs            |
| `<entityId>: <kind> requires responsibleRoleRef`                                                            | Non-contract evidence has no responsible party role                                  | Assign a local `role.party` via `responsibleRoleRef`                                      |
| `<entityId>: <kind> requires business time role '<role>' on '<name>'`                                       | Evidence is missing its required canonical time attribute                            | Add `started_at`/`expired_at` or `signed_at`/`confirmed_at`/`created_at` per kind         |
| `<entityId>.<attr>: missing valueType` / `missing required`                                                 | Attribute omits `valueType` or `required`                                            | Explicitly declare both `valueType` and `required` on every attribute                     |
| `<contextId>: Contract Context requires its primary Fulfillment Request before scope completion`            | Contract context has no fulfillment request yet                                      | Add at least one `fulfillment_request` referencing the root contract                      |
| `<reqId>: Fulfillment Request requires a direct reference to its root Contract`                             | Request does not directly reference its context's root contract                      | Add a `references` edge from `fulfillment_request` to `contract`                          |
| `<reqId>: must be associated with at least one Fulfillment Confirmation or Evidence Role`                   | Fulfillment request has no closing confirmation or evidence role                     | Link at least one `fulfillment_confirmation` or `role.evidence` to close the obligation   |
| `<edgeId>: compensation source must be a new Fulfillment Request` / `compensation chain must not be cyclic` | Breach compensation edge does not start from a new request, or forms a cycle         | Point a new `fulfillment_request` to the breached request and keep compensation acyclic   |
| `<edgeId>: escalation requires an Evidence record, responsible role and notes naming the hand-off endpoint` | Escalation edge (`flowKind: "escalation"`) misses hand-off evidence, owner, or notes | Use `other_evidence` with `responsibleRoleRef` and document the hand-off in `edge.notes`  |

### 5.2 CEL Lineage & Traceability Errors (`analyzeTraceability`)

| Message Pattern                                                                | Cause                                                                          | How to Fix                                                                   |
| :----------------------------------------------------------------------------- | :----------------------------------------------------------------------------- | :--------------------------------------------------------------------------- |
| `CEL macro '...' iterates binding '...', which must declare cardinality: many` | Collection macro (`all`, `exists`, etc.) used on a `cardinality: one` binding  | Change the binding to `cardinality: "many"` or use direct property access    |
| `many binding '...' must be accessed through a CEL collection macro`           | Direct field access on a collection binding (e.g., `items.amount`)             | Iterate via a CEL collection macro such as `items.all(x, ...)`               |
| `CEL binding '...' reads unknown attribute '...'`                              | CEL expression references an attribute not declared on the bound entity        | Fix the attribute name or declare it on the target entity                    |
| `key derived attribute must trace to at least one modeled Entity attribute`    | A `keyData: true` derived attribute does not read any modeled entity attribute | Bind real modeled entities in `rule.bindings` and reference their attributes |
| `attribute lineage cycle: A -> B -> A`                                         | Derivation rules or direct source references form a circular dependency        | Break the cycle so attribute lineage remains a DAG                           |

### 5.3 Non-Blocking Modeling Advisories (`ModelAdvisoryCode`)

Advisories appear under `report.advisories` and do not fail `evidence check`, but highlight modeling improvements:

| `ModelAdvisoryCode`                    | Meaning & Recommendation                                                                                                                                                                                    |
| :------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ROLE_DOMAIN_NAME_NOT_ANTHROPOMORPHIC` | Domain role label describes an implementation/algorithm rather than a capability actor; rename it to an actor/service role (e.g., Calculator, Checker).                                                     |
| `ATTRIBUTE_SOURCE_UNVERIFIED`          | An attribute provenance reference could not be fully verified; inspect its `source` target entity and attribute.                                                                                            |
| `CONTRACT_CONTEXT_ISOLATED`            | In a multi-contract model, a contract context has no `plays_role`/evidence dependency or shared domain context with any other contract; verify whether a link is missing or it belongs in a separate model. |

## Related Reading

- [`evidence-schema` Library](/en/libraries/evidence-schema) — call `strictValidateDomainModel` and handle `ValidationIssue` programmatically.
- [Troubleshooting & FAQ](/en/how-to/troubleshooting) — resolve local environment, CLI, MCP, and desktop setup issues.
- [The Three Independent Gates](/en/concepts/three-gates) — understand how static checks, offline stories, and HTTP acceptance divide verification responsibilities.
