# API delivery

Evidence generates delivery artifacts from the workspace sources and verifies
them byte for byte with `evidence export --verify`.
`.evidence/acceptance/evidence-acceptance.json` stores the HTTP `AcceptancePlan`.
Read `data.flows` for execution tiers and flow lineage. Select authored flows with
`--tier smoke --tier happy` and derived flows with
`--tier derived_negative`. The Bruno collection places derived requests under
`30-derived-neg/` (Derived negative).

`evidence export` writes `.evidence/INDEX.md`, a map to the model, story
reports, OpenAPI release, and acceptance artifacts. It also creates or
updates the Evidence sentinel block in root `AGENTS.md`, and does the same
for `CLAUDE.md` only if that file already exists. Text outside the block is
left untouched. Set `delivery.agentsMd: false` in `.evidence/config.json`
or pass `--no-agents-md` to skip both agent files. This does not disable the
workspace index.

Find the capability in `.evidence/delivery/implementation/manifest.json` by
slice key or operation ID. Follow the entry’s `file` to its card and read
`protocol.json` for shared HTTP conventions, `domain-resources.json` for reads
and seeds, and `triage.json` for failure lookup. For a saved model query before
export, run `evidence context <capability> --audience frontend`.

Start with `tasks.md` beside the manifest. Each client task links to the
corresponding entry in `interactions.md`. Tools can read the batches and task
references in `plan.json`. Frontend tasks use `operationRefs` to identify calls.
Use story prerequisites, request field ownership, role-specific readable results
and current HAL links to write UI tests in your product repository. The product
team decides when and how to display values. Service and verification tasks
reference HTTP obligations in `.evidence/acceptance/evidence-acceptance.json`.
Verify the service on an authorized test deployment with isolated data.

Keep the publication JSON at its original relative paths. The scope and input
digests in `.evidence/markdown.json` identify what `evidence render --workspace <dir>`
can rebuild offline. Story and journey Markdown comes from `.evidence/stories/stories.json`.
Use `evidence render --workspace <dir> --report <stage>` for a saved report.

For incremental changes, compare `data.slices[].semanticDigest` by `sliceKey`
and follow reverse `dependsOn` edges in both manifests. `verificationDigest`
tracks verification inputs, `toolDigests["bruno.collection"]` tracks Bruno bindings, and
`byteDigest` identifies the published file bytes. Use `evidence diff` to check
API compatibility separately.

From the project root, copy the selected case’s command from the mapping’s
`data.bySlice[sliceKey].prefixCommands`, keyed by the JSON-encoded pair
`[flowId, occurrenceId]`. Find negative cases in `data.bySlice[sliceKey].negatives`
and map requests to obligations in `.evidence/acceptance/bruno-tool-binding.json`.
Keep each flow isolated. Use `evidence test` for formal acceptance, including
idempotency replay and concurrent requests. See the
[one-card workflow](../apps/docs/en/how-to/ai-coding-workflow.md) for handoff and troubleshooting.

`evidence export --verify` checks the exact bytes of the workspace index and
selected generated artifacts, and compares only the managed sections of the
agent files. To upgrade an older publication, follow the
[workspace migration instructions](../apps/docs/en/reference/workspace-layout.md#migrate-an-existing-workspace)
before enabling autosync.

## Client migration

Set `delivery.development.types` to `["typescript"]` and run `evidence export`
to publish `.evidence/delivery/development/types/api.d.ts`. The [procurement
walkthrough](../apps/docs/en/guide/examples.md#procurement-with-typescript-http-and-msw) shows how to
consume the declarations and replay published scenarios over HTTP or MSW.
OpenAPI examples illustrate request and response shapes. For sequence, clock
and prerequisites, use `mock/scenarios.json` from that development directory.
[Plan readers](../apps/docs/en/libraries/evidence-acceptance.md) select the flow
and occurrence before resolving a step’s `exampleRef` in `data.examples`.

External generators such as `openapi-typescript` or Orval can always read
`.evidence/delivery/release/openapi.json` directly. Its `$ref` targets are
within the same file. The OpenAPI 3.1 contract sets `info.version` to `0.0.0` and
uses standard `tags` with `name` and `description`. It has no `x-*` extensions.
Remove dependencies on Redoc tag groups and affordance field metadata. Use the
operation's request schema for form fields, validation and required inputs.

Use a property's `title` for the short business name and `description` for the
full meaning. When both come from the same label, the export keeps both.
Send `int` and `uint` as JSON integers within the runtime's safe integer range.
Numeric strings fail validation. The schema omits JavaScript safety limits.
`uint` starts at zero. Direct comparisons against numeric literals in a mandatory
CEL precondition, eligibility check or invariant can tighten these bounds. For
example, `item.quantity > 0 && item.quantity <= 10` yields `minimum: 1` and
`maximum: 10` for integers. Disjunctions, cross-instance comparisons and
completion conditions do not constrain every input. A literal numeric derivation
supplies a read-only `default` annotation. It does not insert a missing input.
Money has exactly two fields, integer
`minorUnits` and nonempty `currency`. Byte strings use JSON Schema 2020-12
`contentEncoding: base64`.

The default authentication scheme is `BearerAuth`. Supply the caller's bearer
token through `Authorization` and configure the corresponding `token` values
in local acceptance profiles. Gateways that supply trusted role and actor
headers can opt into `delivery.auth.scheme: "header"`. Keep caller identity and
authorization checks on the server. Idempotency on collection writes is opt-in.
When enabled, reusing a key with a different body defaults to HTTP 422.

To retain the former defaults during migration, use these settings in
`.evidence/config.json`.

```json
{
  "delivery": {
    "auth": { "scheme": "header" },
    "pagination": { "style": "none" },
    "idempotency": { "payloadMismatchStatus": 409 },
    "hypermedia": {
      "exposeApiRoot": false,
      "exposeTopLevelCollections": false
    }
  }
}
```

These switches do not restore legacy error bodies or string integers.

## Business resource addresses

Each addressable evidence fact has a canonical top-level detail URI derived
from its own business key. A POST follows the business relationship that authorizes
creation and returns the new fact's URI in `Location` and `_links.self`. Domain
participants retain the hierarchy of their owning aggregate. Entity UUIDs remain
internal references. Each operation belongs to its model Context UUID, and
deployment choices preserve its public URI.

| Resource                        | Creation                                                    | Canonical GET                                    |
| ------------------------------- | ----------------------------------------------------------- | ------------------------------------------------ |
| Open inquiry                    | `/product-inquiries`                                        | `/product-inquiries/{inquiryId}`                 |
| Anchored inquiry (singleton)    | `/ads/{adId}/promotion`                                     | `/promotions/{promotionId}`                      |
| Anchored inquiry (collection)   | `/houses/{houseId}/design-briefs`                           | `/design-briefs/{briefId}`                       |
| Responding proposal             | `/design-briefs/{briefId}/designs`                          | `/designs/{designId}`                            |
| Contract from a proposal        | `/designs/{designId}/renovations`                           | `/renovations/{contractId}`                      |
| Contract from a singleton chain | `/ads/{adId}/promotion/proposal/order`                      | `/orders/{contractId}`                           |
| Singleton fulfillment request   | `/product-procurements/{contractId}/payment`                | `/payment-requests/{paymentRequestId}`           |
| Repeated fulfillment request    | `/product-procurements/{contractId}/payments`               | `/payment-requests/{paymentRequestId}`           |
| Exclusive payment confirmation  | `/payment-requests/{paymentRequestId}/confirmation`         | `/payment-confirmations/{paymentConfirmationId}` |
| Shared payment confirmation     | `/product-procurements/{contractId}/confirmations/payments` | `/payment-confirmations/{paymentConfirmationId}` |
| Escalation hand-off             | `…/{requestId}/handoffs/arbitration-notice`                 | `/arbitration-notices/{arbitrationNoticeId}`     |
| Read-only domain root           | —                                                           | `/products/{productId}`                          |
| Writable domain child           | `/publishers/{publisherId}/columns`                         | `/publishers/{publisherId}/columns/{columnId}`   |

### Persistent domain resources

Every persistent `participant.party` and `participant.thing` declares its owning
Domain Context in `contextRef`. Domain roots are the participants in `rootRefs`,
or participants with no
outbound same-domain parent reference when `rootRefs` is absent. A non-root Thing
can reference one aggregate parent in the same Domain Context. Cycles and multiple
parents are invalid. Independently addressable roots link to each other with
`ev:related`. A parent detail links to each child's collection or singleton GET
through `ev:child-<segment>`.

The child endpoint's `references` cardinality determines singleton versus
collection, whichever direction the relationship points. Missing or contradictory
cardinalities imply a collection. A business story consumes these resources
through reads. A participant can play several business roles without granting
those roles permission to edit the participant.

#### Fixture reads and protocol checks

The compiler keeps business `fixtures` as `flow.domainSeeds` and issues a
`domain_read` GET for each selected detail route in dependency order. The stub
loads the seeds first. A backend must already have these records or supply them
through a journey prerequisite. For example, `GET /houses/house-18` must return
200 with the expected fields before `POST /houses/house-18/design-briefs` can
run. `pathParameters` can use the captured `$.id`. Missing data fails the
preflight at the fixture URI. A public read omits authentication.

`.evidence/delivery/implementation/domain-resources.json` lists the reads in
`data.reads`, with their operation IDs, card keys and derived checks. For each
exercised detail GET the compiler checks
missing IDs (404), disabled methods (405 with `Allow`), missing credentials
(401 for protected routes) and conditional reads (304 where ETags are enabled).
Bruno sends the initial GET and reuses its ETag in `If-None-Match`. The native
runner checks both responses in one step. Read coverage counts selected detail
and collection routes separately.

#### Publishing aggregate writes

Declare the aggregate in `context.domain.rootRefs` and connect children to
parents with `references`. Grant writes using `participant.roleRefs` from that
same domain. An explicit root and a unique parent chain are required. A role
played by a Party root, or by the single local Party that a Thing root
references with a required 1..1 edge, is limited to its own aggregate and
descendants. A role without a player is global on the participants
that grant it. Map each role to a trusted subject in the backend. The primary
and foreign profiles for an owner role must identify different subjects.

Each lifecycle in `model/domain-stories/` publishes its operations and the
aggregate reads needed for discovery and version checks. The API root exposes
`ev:create-<root>`. A parent item can expose `ev:create-<child>` and an item
can offer `ev:update-<entity>`, `ev:replace-<entity>` and `ev:delete-<entity>`.
Look up the relation in `interaction-map.json` and use OpenAPI 3.1 for the
method, request body and `If-Match` requirement. Each action link supplies
`href` and `title`. The acceptance runner reads as the command actor, follows
the link and sends the strong ETag from discovery when required. A foreign
owner must see no action link and receive 403 on a direct write.

Find a published write in the implementation manifest by its method and path.
The interaction map lists the allowed operations,
root and owner roles. An unpublished method on an existing path returns
`405 route.methodNotAllowed` with its available methods in `Allow`.

| Operation             | Request                                            | Success            | Version required         |
| --------------------- | -------------------------------------------------- | ------------------ | ------------------------ |
| Create root           | `POST /publishers`                                 | 201 and `Location` | None                     |
| Add child             | `POST /publishers/{publisherId}/columns`           | 201 and `Location` | Latest root version      |
| Read                  | `GET /publishers/{publisherId}/columns/{columnId}` | 200                | Optional `If-None-Match` |
| Partial update        | `PATCH` to the detail URI                          | 200                | Latest root version      |
| Replace caller fields | `PUT` to the detail URI                            | 200                | Latest root version      |
| Delete                | `DELETE` to the detail URI                         | 204, empty body    | Latest root version      |

Use the latest strong `ETag` from **any item in this aggregate** in `If-Match`,
including its quotes. Every successful write advances that version. A stale or
missing version returns `412 request.preconditionFailed`. After a conflict,
read the current item and reconsider the change. Cache tags on collection
pages identify the page and cannot authorize writes.

Create and replacement requests require all required caller fields. A patch
can omit unchanged fields. An `immutable` caller field is set on creation and
preserved on every update. The request schemas reject extra fields, `id`,
server-owned values and attempts to write an immutable field after creation
(`422 input.forbiddenField`).
A `before_write` precondition checks `previous` and `next` (`409 guard.rejected`).
An `on_write` invariant sees the proposed tree, including child collections.
Failure returns `409 invariant.violated` and preserves the entire previous tree
and ETag. The compiler also probes disallowed roles and foreign owners (403).

For a singleton child, POST, GET and selected item writes share a URI without a
child ID segment. A successful POST returns that URI as `Location` and
`_links.self.href`. Capture `$.id` from the response. Creating the same child
again under that parent returns `409 state.conflict`.

The [publishing example](https://github.com/evidence-modeling/example-column-subscription) uses
`prerequisites: ["column-lifecycle"]` on the third-party subscription journey.
Its new publisher, column and chapter IDs replace the fixture IDs in preflight
URIs and downstream requests. The subscription slice depends on the publish
slice. Running just the business context with `--scope` keeps the fixture GETs
and skips aggregate creation. Business evidence and What-If histories remain
independent of aggregate edits.

### Pre-contract entrances and fulfillment

An RFP or proposal with no negotiation predecessor is a channel entry. A single
primary `references` edge to a Domain Thing or Party with target cardinality
1..1 defaults to a creation route under that participant's detail URI. Use
`entryPlacement: "top_level"` to keep a collection at the API root; explicit
`"anchored"` requires the 1..1 reference. Multiple participants, optional
references, and 1..many references do not anchor the URI. A top-level write
accepts scalar `*_id` or array `*_ids` fields for those references, with
IDs resolved as domain instances. The stable route metadata lists them as
`subjectInputs`. HAL links back through `ev:subject` or `ev:party`. A channel
entry without a Thing requires `subjectMatter: "service"` for scope completion.

Within one channel, the newer RFP or Proposal references the previous,
opposite type. Those references must form a DAG. A response can be created
from each modeled predecessor, with the chosen one recorded as
`channelBasisRef`. HAL links use `ev:rfp` and `ev:proposal` for lineage and
actions for the next round. For example, a counter-inquiry opens at
`POST /quotations/{quotationId}/counter-inquiries`. The source cardinality
of the edge determines whether the response is a singleton or a collection.
A singleton POST returns `409 state.conflict` if it already exists for its
parent. Descendant writes use the singleton entrance or the collection item's
canonical URI.

Only a terminal Proposal in a `pre_contract` Context can sign a Contract in a
`contract` Context. Model this as `proposal --signs--> contract`. A Proposal is
terminal when no later negotiation round responds to it. An RFP, including a
counter-inquiry, cannot sign. A Contract cannot reference any evidence in a
channel or use the channel or its evidence as an attribute source.

The channel owns the signing POST under the Proposal's item URI. The route ID
is `route.sign-from-<proposalId>.<contractId>` and `channelBasisRef` identifies
the Proposal. The target cardinality of `signs` determines whether the signed
Contract is a singleton or a collection item under that Proposal. HAL exposes
`ev:contracts` on the Proposal and an optional `ev:proposal` audit link on the
Contract. Direct signing, canonical contract reads and fulfillment belong to
the Contract Context. Both signing paths return the canonical contract URI in
`Location`.

The caller supplies negotiated terms by value in the signing request. For
example, a quoted order records the agreed SKU, quantity and unit price as a
snapshot. The service still computes the total and supplies fields that
reference domain participants. Neither signing path accepts overrides for
these service-owned values.

Fulfillment requests are created under the contract item. Confirmation creation
uses the modeled relationship topology.

- **Exclusive singleton.** POST to `/confirmation` under a singleton request's
  creation entrance or a repeated request's canonical detail.
- **Exclusive collection.** POST to the confirmation collection under the
  canonical request detail. When the request is a singleton, POST to the
  confirmation collection under the contract item. The contextual collection GET
  serves as a ledger.
- **Shared.** POST to the contract's `/confirmations/<confirmation-plural>`
  collection with a `request_ids` array of request instance IDs. Each request has
  a contextual reverse collection GET for its associated confirmations.

A confirmation detail always uses its own top-level resource address. The same
rule applies to hand-off facts recorded under a breached request. Contextual
ledgers link their embedded items to the canonical details. Previously exported
nested evidence details must be regenerated with their consumers, path captures,
and overlays updated to use the canonical routes.

Primary references can lead through a chain of confirmations within one Contract
Context. A direct request reference determines the confirmation's write entrance.
An indirect confirmation can append to a collection, as in sprint delivery, or
serve multiple requests through one shared creation entrance, as in performance
assessment. A request that references a local evidence role can receive its result
from a provider in another contract. That provider owns the confirmation operation.

Independent `other_evidence` with a modeled `id` value type gets a top-level
read-only collection and primary GET. Other supporting evidence is not assumed to
have a globally addressable identity.

Names are allocated globally among resource roots and locally among child siblings.
Evidence root segments start with the plural of their own business noun. Collisions
receive semantic qualifiers such as `-requests` and `-confirmations`. Names that
still collide receive deterministic suffixes based on each full business key.
Choose distinct business keys when the API needs distinct readable names.
Allocation is stable across enumeration order, scoped export, and the addition of
noncolliding channels. Instance parameters follow the allocated business noun and
its semantic qualifier. Contracts use `contractId`, and unqualified inquiries
retain the parameter named for the final word of their business noun. A new root
that actually collides with an existing business name changes the contract and
should be checked with `evidence diff`.

## HAL hypermedia

Send `Accept: application/hal+json, application/problem+json`. A successful
resource representation uses `application/hal+json`. Start at `GET /` to find
the caller's available top-level collections and entry actions. Follow
`service-desc` to `/openapi.json` (`application/json`). Set `serviceDocUrl`
and `statusUrl` under `delivery.hypermedia` to advertise `service-doc` and
`status`. The service root is independent of business contexts and write slices.

For a button, read `_links["ev:<actionKey>"].title` and follow its `href`.
Hide the button when that relation is absent. The server checks the role and
current resource state again on POST. Expand links marked `templated: true`
using RFC 6570. Creation responses supply `Location` and `_links.self`.
Use `start` to return to the root and `collection` to reach a published list.
Issued evidence is immutable. Its contract exposes no PATCH operation.

`exposeApiRoot` and `exposeTopLevelCollections` both default to true. The latter
controls whether `story sync-reads` adds a collection read alongside a top-level
POST. A read story can also publish a collection independently.
Collection responses always include `_embedded["ev:<collection>"]`, an empty
array when the page has no items. Use `search` for the query template and follow
the returned page links directly.

Each embedded record follows a strict `*Summary` schema. Keep `_links`, `id`,
required identifiers and the published preview fields. These include key scalar
facts, business times, amounts, quantities and `requestState` where applicable.
The rules use modeled types and time roles, plus conventional field names such
as `product_code`, `quantity` and `payable_minor`. Details such as free text,
optional references and arbitrary lists stay on the full representation. Use
`_links.self.href` to retrieve it. A proposal's contract index only exposes
identity and links. The generated Bruno flows read matching collections after
successful writes and validate each embedded record against the summary schema.

| `delivery.pagination.style` | Response fields                      | Page links                                           |
| --------------------------- | ------------------------------------ | ---------------------------------------------------- |
| `offset` (default)          | `total`, `offset`, `limit`           | `first`, `last`, and `prev` or `next` when available |
| `cursor`                    | `nextCursor`, null on the final page | `first` and `next` when available                    |
| `none`                      | `total`                              | No page links                                        |

The default page size is 20 and the maximum is 100. Invalid limits, offsets
and cursors return HTTP 400. Treat cursors as opaque values.

The action key combines the operation purpose and evidence segment, for example
`confirm-payment`. When keys collide on a resource, the projector adds a
deterministic suffix. The in-memory projection records route-keyed links and affordances.
The HTTP stubs render these as HAL links.

HAL declares the `ev` CURIE in `_links.curies`. Set
`delivery.hypermedia.curieHrefTemplate` to the relation documentation URL
template. Its default is `https://evidence.local/rels/{rel}`.
`self` is the standard single canonical link.
The scalar `ev:contract` on fulfillment and hand-off details links to the owning
contract. `ev:rfp` on a responding proposal links to its inquiry, and `ev:proposal`
on a contract links to the proposal used for signing when present. The service
binds these links to the actual causal instances. For a contract with multiple
possible proposal entrances, static HAL examples omit `ev:proposal` until the
signing source is known.
`ev:subject`, `ev:party`, `ev:related`, `ev:request` and `ev:confirmations` are
arrays. The target entity ref appears in `name`. Request detail GETs trace local
and cross-contract confirmations with `ev:result`. A modeled single local result
uses a Link Object. Multiple or repeatable results and results supplied through
an evidence role use an array, including when one result is visible. Other
evidence references to a socket use `ev:capability-<socketSegment>`, always an
array. Changing the provider changes `href` and `name` while preserving the rel.

### Downstream reads

| From                             | Relation                                 | Read target                                                                                            |
| -------------------------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Contract                         | `ev:child-<requestSegment>`              | The contract's request ledger, or its singleton request once created                                   |
| Domain anchor                    | `ev:child-<segment>`                     | The anchor's RFP or standalone proposal collection or singleton                                        |
| RFP                              | `ev:proposals`                           | The proposal list or singleton scoped to the RFP; an array if several proposal types are modeled       |
| Proposal                         | `ev:contracts` (array)                   | Read indexes for contracts actually signed from the proposal                                           |
| Request                          | `ev:confirmations` (array)               | Confirmation lists or existing local singletons; `ev:result` links to the canonical confirmation items |
| Breached request                 | `ev:remedy` (array)                      | Canonical compensation requests and hand-offs that were actually created                               |
| Compensation request or hand-off | `ev:breached-request`                    | The original breached request                                                                          |
| Chained evidence                 | `ev:downstream` / `ev:upstream` (arrays) | Concrete downstream evidence and its causal predecessors                                               |

A contextual `GET` is published with its creation operation when the model
exposes a local singleton or collection. Collections are filtered by the parent instance and
can be empty; an uncreated singleton returns `404 resource.missing`, not
`route.missing`. Created items still advertise their canonical `self` URI.
Proposal-scoped contract indexes are readable by the channel's played parties
and expose only the contract ID and canonical link. Full contract details
still require a role in the Contract Context.

For example, read a contract, follow `ev:child-payments`, and select an item
with `requestState: "open"` in the ledger. Read that item's `self` as the
confirming party and follow `ev:confirm-payment` to POST the confirmation.
The contract never exposes the request's confirm action itself.

A modeled breach exposes compensation and hand-off reads under the original
request through `ev:child-compensations-<segment>` and `ev:child-handoffs-<segment>`.
The conditional `ev:compensate-*` and `ev:escalate-*` actions appear only if the
request is breached and the caller can execute that action. Static response
examples omit those actions. POST handlers still recheck eligibility. Story
steps identify the breached request through `basedOn` or a path parameter's
`stepRef`; the compiler rejects ambiguous branches.

Acceptance manifests assert both required and forbidden HAL relations.
For a role change or newly available breach action, the compiler inserts a GET
as the acting party before the POST. `follow-hal` fails if its link is missing;
Bruno and the HTTP runner do not reconstruct a missing action URI. A delegated
callback with no readable predecessor uses its explicitly modeled entry instead.

### HTTP negotiation and lifecycle

`OPTIONS` returns 204 with `Allow`. An unsupported method on a known path returns
405 and the same method list. Unknown paths return 404. `HEAD` follows GET
without sending the body. A client that excludes HAL receives 406. The default
`Vary` includes `Accept`. For GETs with validators, `If-None-Match` can produce
304 and a failed `If-Match` produces 412. A weak ETag cannot satisfy a strong
`If-Match` comparison. Use HTTP `Link` for discovery on HEAD, 204 and 304.
Use the HAL body's `_links` for navigation when a representation is present.

`delivery.hypermedia.deprecation` and `sunset` accept ISO 8601 timestamps
with time zones. Sunset cannot precede deprecation. The corresponding headers
use an `@`-prefixed Unix timestamp for `Deprecation` and an HTTP date for
`Sunset`. A HAL link's `deprecation` property holds a migration document URL.

### Problem details

Read all 4xx and 5xx bodies as RFC 9457 `application/problem+json`.
`ProblemDetails` replaces `ErrorResponse`. Match `code` for program logic and
show `detail` to the user. `failedRuleRef` identifies a failed business rule.
`capabilityRef` identifies a dependency failure. Map `errors[].pointer` to
the submitted JSON using RFC 6901, decoding `~1` as `/` and `~0` as `~`.
An empty pointer refers to the whole input. A rejected override can look like this.

```json
{
  "type": "https://evidence.local/problems/input.forbiddenField",
  "title": "Unprocessable Content",
  "status": 422,
  "detail": "The service calculates the total.",
  "instance": "/commodity-orders",
  "code": "input.forbiddenField",
  "errors": [{ "pointer": "/total_amount_minor", "code": "input.forbiddenField" }]
}
```

## Field ownership

Only caller-owned attributes appear in POST input, with
`additionalProperties: false`. The service allocates the modeled resource key
`id` (`service-id`) before evaluating guards and derivations. The response marks
`id` as required and `readOnly`. Its value matches the identity in `Location`
and HAL `self`. Supplying `id` in a POST body returns `422 input.forbiddenField`.
An operation with no caller-owned fields accepts `{}` as declared by its OpenAPI
request schema.

Business references such as `column_id` remain caller-owned when the caller
chooses the referenced resource. Derived references and service-owned values
and timestamps remain `readOnly`. Read-only participants take their IDs and
values from the domain service. For writable participants, ordinary fields
without a source accept caller input unless marked `immutable`.

Story `values.id` documents the identity used for offline replay and example
responses. Omit it from `inputs` except in a test that explicitly probes the
rejection. HTTP and Bruno acceptance bind the story's identity to the service's
actual response ID and reuse it in subsequent references and assertions.

## Read and write roles

All five Role kinds have zero resource operations. Contract resource GETs admit
both bound Party Roles played by participants. Fulfillment and breach POSTs
require the bound `responsibleRoleRef`. Direct signing admits the bound
contract parties when no responsible role is declared.

Pre-contract resource GETs admit the Party Roles in that Pre-contract Context
that are played by participants. Opening an RFP or submitting a proposal admits
its local `responsibleRoleRef` when declared and played, or the context's played
Party Roles when omitted. To sign from a proposal, use a played channel Party
Role other than the proposal's `responsibleRoleRef`. If there is no responsible
role or no other played party, all played channel parties may sign. The same
rules apply to entrances under domain resources. Domain writes use same-context
`roleRefs` and aggregate ownership.

When migrating a channel that used contract roles, define channel roles and link
their players with `plays_role`. Update its evidence `responsibleRoleRef` and
the channel steps' `actorRef` in each story.

A fulfillment confirmation can delegate its POST to a local `role.third_party`
through `callbackRoleRefs`. Projected routes list `allowedPartyRoleRefs` and `allowedCallbackRoleRefs`. Implementations
authenticate the caller and enforce the role and instance policy on every request.

## Asynchronous fulfillment requests

`asyncAcceptance: true` applies only to a `fulfillment_request`. Its POST returns
`202 Accepted` with `Location`, HAL `self` and `status` indicating the request item to
poll. A later confirmation POST returns `201` and its own canonical URI. The
request GET exposes `ev:result` once the associated result exists. The runner
selects the result link by `name` and reads it with a role bound to the result's
contract. The service checks the request–result instance association.

## Frontend navigation and journeys

Start with `.evidence/INDEX.md`. For each task, combine the operations in
`delivery/release/openapi.json`, the possibilities in
`delivery/release/interaction-map.json` and the examples in `stories/journeys.md`.
These paths are relative to `.evidence/`.

- `roles` groups selected operations by `roleRef`, including delegated callbacks.
  `entryRels` lists possible root entries. `anonymous` covers operations that
  require neither authentication nor a business role. When the root itself
  requires authentication, public reads remain accessible by their own URLs.
  An operation may have several source relations or a null `halRel`
  when the contract has no incoming business link.
- `resources` lists states, outgoing links, rule-triggered transitions and a
  Mermaid diagram for each resource. `recorded` describes a fact without a
  `requestState` property. A request starts `open`. A completion rule can move
  it to `completed`, and a breach rule can move it to `breached` on receipt or
  at a deadline. A confirmation alone need not close a request. Always check
  live `_links` for permissions, timing, prior receipts and available remedies.
- `problems` associates every `ProblemDetails.code` with a category. Use
  `field_validation` with `errors[].pointer`, `state_conflict` to re-read the
  resource, `auth_required` for authentication, `permission_denied` for access
  restrictions and `not_found` for missing resources. `business_rule` may include
  `failedRuleRef`. For `transient_error`, inspect the status and any capability
  `retryable` flag before retrying.

`model/journeys/*.json` contains the authored composition. Its `rootStoryId`,
`prerequisiteBindings` and `roleBindings` determine the expanded call sequence.
`stories/story.md` links to the relevant journey steps. `stories/journeys.md`
shows each handoff, the resolved story instances and the actual operation IDs
and HAL relations for explicit journeys only. Journeys containing a breach
branch are grouped under exceptions and remedies. Fixed prerequisites remain
part of short-story replay. Both reports are generated and checked
with the OpenAPI release. Other reports in `stories/` are left alone.

## Published contract and business topology

`evidence export --openapi` publishes a self-contained OpenAPI 3.1 contract at
`.evidence/delivery/release/openapi.json` and an offline Scalar reference at
`.evidence/delivery/docs/index.html`. Keep the Scalar assets beside its entry
page. The release directory also contains these business maps.

- `interaction-map.json` records role capabilities, resource states and the problem catalog.
- `topology.json` records business contexts and links, `asyncSeams` for fulfillment
  and inquiry/proposal handoffs, and `variationPoints` for replaceable capabilities
  (evidence roles supplied via `plays_role`) and signing channels. A business
  seam is not a deployment decision; `httpAsyncAcceptance` separately marks HTTP 202.

Start at `.evidence/INDEX.md` to find a capability card. Its operations point
into `openapi.json` by JSON Pointer, and its rules link back to the model.

Run `evidence diff` on two exported workspaces or two self-contained OpenAPI
files. For a scoped HTTP acceptance run, use `evidence test --scope <contextId>`
with an optional `--stub-map` of dependency context IDs to HTTP URLs. Built-in
stubs use the same OpenAPI projection and the current model.

## Story-driven publication

The projection allocates canonical addresses before binding stories. Primary and
breach stories publish business writes. Domain lifecycles publish aggregate
operations. A `read_story` in `.evidence/model/read-stories/` describes a detail,
a contextual or top-level collection, or an asynchronous result. The delivery
hub groups these four sources and shows uncovered operations only on active
entities. Check `data.operations[].activatedByStories` on the capability card
to trace a published operation back to its sources.

Run `evidence story sync-reads` to refresh `ai_derived` companions after editing
sources by hand. The desktop maintains companions in the same transaction as story edits.
Set `origin` to `authored` to keep a custom scenario and its role constraints.
Run `evidence export`, then `evidence export --verify` to check the result.

A prerequisite names a `storyId`. Optional `stepId` ends the copied prefix at
that step, and `alias` disambiguates references such as `order#signed`. Each
read step supplies `actorRef`, `targetEntityRef` and `readKind`. `sourceStepRef`
can select a captured resource, and `halRel` selects a link. Use `queryParams`
and `expect` for query values and response assertions. The compiler derives
conditional GET checks for cacheable resources and 403 probes for
`deniedActorRefs`. An explicit denial requires authentication, even for a domain
listed in `publicReadContexts`. Conflicting role grants and denials block
publication. In the delivery hub, choose a read story, then a GET and edit its
readers. Removing a reader records a denial and promotes the story to `authored`.
Open the Bruno preview to check the prerequisite steps and response assertions.

Review dependent stories, unbound journeys, unused entities and disappearing
operations before confirming deletion. The desktop keeps independent support
domains unless the reviewer chooses to recycle them. A journey marked
`NEEDS_REBIND` needs a new provider. A remaining request without a confirmation
raises `UNPAIRED_FULFILLMENT_REQUEST`.

## Automatic delivery sync

The desktop and `evidence export --watch` synchronize the latest verified disk
revision, including draft, release and acceptance artifacts.
Both publish the self-contained contract, offline reference, capability cards,
and acceptance artifacts.
If the new draft removes a published operation, `API_CONTRACT_STORY_REMOVED`
blocks automatic replacement. Run `evidence diff --review-removals` to review
the exact method and path list. Use `evidence export --confirm-removal <digest>`
to approve that specific change. The digest expires when either contract changes.
For a transition period, `evidence export --deprecate-removed <ISO-date>` keeps
the removed operations in OpenAPI with `deprecated: true`, `Deprecation` and
`Sunset` response headers. Live HAL links omit these operations. The server
implementation still needs to serve the deprecated operations until retirement.

- Any blocking issue retains the last valid draft and writes `delivery-status.json`
  with `status: blocked`, the current model digest and diagnostics.
- A successful sync stages all changes, then replaces files atomically one by
  one, with the file digest/size manifest and status last. Consumers that need a
  consistent multi-file read should verify the digests and retry on mismatch.
- Release and acceptance artifacts are refreshed by `evidence export` and both
  autosync paths. A blocked sync retains the last release and acceptance suite.
  Automatic replacement verifies the complete previous acceptance tree against
  its recorded digests; external edits, extra files and older trees block replacement.
  The hypermedia representation is fixed to HAL.

## Verification and generated documents

```bash
pnpm api:setup
pnpm boundaries:drill
pnpm exec nx run-many -t lint,typecheck,test
pnpm nx build cli
pnpm evidence export --workspace ./my-workspace --verify
```

Use Node 22 as described in [ENVIRONMENT.md](../ENVIRONMENT.md). Local HTTP fixtures exercise HAL navigation, asynchronous results, rejected inputs, clocks and response schemas. The Docs workflow checks and builds the bilingual site. The [independent example workflow](https://github.com/evidence-modeling/Evidence/actions/workflows/examples.yml) checks published artifacts against locked models. Application verification belongs to each example repository. [Example index](examples.en.md)

A full export generates three GitHub Actions workflows for the business repository. Commit the exact published CLI version in the repository root’s `.evidence-cli-version`. They run `evidence verify contract` for strict checks and applicable baseline compatibility, `evidence verify acceptance --target <url>` for HTTP acceptance, and `evidence verify contract-fuzz --target <url>` for conformance against the published OpenAPI. Use `evidence export --github-only` to regenerate the workflows alone. See the [CI gates guide](https://evidence-modeling.github.io/Evidence/en/how-to/ci-gates) for inputs, permissions, and reports.

OpenWiki is maintained through the pinned OpenWiki 0.9.0 generation lifecycle or
`.github/workflows/openwiki-update.yml`; the workflow currently requires manual
triggering. Changes to Markdown pages and their Claim credentials are finalized
by OpenWiki together, rather than by changing evidence hashes manually.
