# DSL & JSON Schemas (FM v9)

Evidence captures business agreements in a language-independent JSON AST (`schemaVersion: "9.0"`, `ruleLanguage: "CEL"`). Official JSON Schema Draft 2020-12 specifications live in `libs/evidence-schema/schemas/`:

- [`model.schema.json`](https://github.com/JayClock/Evidence/blob/main/libs/evidence-schema/schemas/model.schema.json)
- [`entity.schema.json`](https://github.com/JayClock/Evidence/blob/main/libs/evidence-schema/schemas/entity.schema.json)
- [`relationship.schema.json`](https://github.com/JayClock/Evidence/blob/main/libs/evidence-schema/schemas/relationship.schema.json)
- [`rule.schema.json`](https://github.com/JayClock/Evidence/blob/main/libs/evidence-schema/schemas/rule.schema.json)
- [`story.schema.json`](https://github.com/JayClock/Evidence/blob/main/libs/evidence-schema/schemas/story.schema.json)

## 1. Model Manifest (`model.json`)

Declares the model ID, name, version, rule language, and required verification entry contexts (`entryContextRefs`):

```json
{
  "type": "fm_model",
  "schemaVersion": "9.0",
  "id": "commodity-rfp",
  "name": "商品询价与订单签约",
  "version": "1.0.0",
  "ruleLanguage": "CEL",
  "entryContextRefs": ["c4ba2d7b-cf05-58b9-95e4-d24365c36c34"]
}
```

## 2. Entities (`entities/*.json`)

Every entity carries a permanent UUID `id`, a globally unique business `key` (used for file names and derived API routes), an English business `name`, and a Chinese display `label`.

| `category`    | Allowed `kind` Values                                                                              | Notable Fields                                                                                                                                        |
| ------------- | -------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `context`     | `contract`, `pre_contract`, `domain`                                                               | Cannot carry `contextRef`                                                                                                                             |
| `participant` | `party`, `thing`                                                                                   | `thing` requires `contextRef`; optional `lifecycle` (`readonly` / `creatable`)                                                                        |
| `role`        | `party`, `domain`, `third_party`, `context`, `evidence`                                            | Requires `contextRef`; cannot carry `responsibleRoleRef` or `roleRefs`                                                                                |
| `evidence`    | `rfp`, `proposal`, `contract`, `fulfillment_request`, `fulfillment_confirmation`, `other_evidence` | `responsibleRoleRef`, `stage`, `fulfillmentAction` (request only), `asyncAcceptance`, `callbackRoleRefs` (confirmation only), `anchorRef`, `roleRefs` |

### Attribute Time Roles & Provenance Rules

- **`timeRole`**: `started_at` (`start`) and `expired_at` (`deadline`) on `rfp` / `proposal` / `fulfillment_request`; `signed_at` (`occurrence`) on `contract`; `confirmed_at` (`occurrence`) on `fulfillment_confirmation`; `created_at` (`occurrence`) on `other_evidence`. Any attribute with a `timeRole` must use `valueType: "timestamp"`, `required: true`, and `keyData: true`.
- **Mutual exclusion**: An attribute cannot declare both `source` and `derivedByRuleRef`. `source.kind` accepts `request-input`, `result-fact`, or (`entityRef` + `attribute` required) `contract-term`, `domain-source`, `preceding-evidence`.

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

## 5. Domain Stories (`stories/*.json`)

- **`kind`**: `primary`, `breach_branch` (requires `forkedFrom: { storyId, stepId }`), or `negative`.
- **`fixtures`**: Pre-created domain setup resources referenced by step `pathParameters` via `stepRef` + JSONPath (`$...`).
- **`steps`**: Each step holds `sequence`, `actorRef`, verb `activity`, concrete document `workObjectRef` (never split into abstract `role.evidence` steps), optional `targetActorRef`, business clock `asOf`, `basedOn`, `values`, and offline `narration`.
- **Negative Assertions**: Supplying adversarial `inputs` requires `expectedStatus >= 400`, optionally paired with JSONPath response assertions in `expect`.
