# API delivery (FM v10, projection v12)

FM source documents use schema version 10.0. API snapshots and their export
manifests use 12.0. Generated HTTP acceptance suites use version 12.
The generated contract uses OpenAPI 3.1 with the business model's version in
`info.version`. The aggregate and all slices contain zero `x-evidence-*` extensions.

## Business resource addresses

Public paths start at the aggregate's business noun, derived from its business key. Entity UUIDs remain internal references.
Each operation belongs to its model Context UUID. Deployment choices preserve the public URI.

| Resource               | Creation                            | Primary GET                                         |
| ---------------------- | ----------------------------------- | --------------------------------------------------- |
| Open inquiry           | `/product-inquiries`                | `/product-inquiries/{inquiryId}`                    |
| Anchored inquiry       | `/ads/{adId}/promotion`             | same path for a singleton                           |
| Contract               | `/product-procurements`             | `/product-procurements/{contractId}`                |
| Singleton payment      | `…/{contractId}/payment`            | same path                                           |
| Repeated payment       | `…/{contractId}/payments`           | `…/{contractId}/payments/{paymentId}`               |
| Payment confirmation   | `…/payment/confirmation`            | `…/{contractId}/confirmations/payments/{paymentId}` |
| Read-only domain root  | —                                   | `/products/{productId}`                             |
| Read-only domain child | —                                   | `/publishers/{publisherId}/columns/{columnId}`      |

### Persistent domain resources

Each Domain Context owns persistent `participant.thing` resources and any
`participant.party` that declares its `contextRef`. A global Party has no resource
route. Domain roots are the participants in `rootRefs`, or participants with no
outbound same-domain parent reference when `rootRefs` is absent. A non-root Thing
can reference one aggregate parent in the same Domain Context. Cycles and multiple
parents are invalid. Independently addressable roots link to each other with
`ev:related`. A parent detail links to each child's collection or singleton GET
through `ev:child-<segment>`.

The child endpoint's `references` cardinality determines singleton versus
collection, whichever direction the relationship points. Missing or contradictory
cardinalities imply a collection. The projection exposes only internal `GET`
contracts for domain resources. The domain service owns resource writes, state
changes and authorization. A global Party can identify the real subject when
checking ownership across services. Business `role.party` grants apply inside
their business Context. Draft issues in an independent domain contract can be
reported separately while its consumers continue to publish.

Story `fixtures` declare domain data already available when the business flow
starts. The acceptance compiler stores them in `domainSeeds`. A local stub
loads them before the HTTP requests begin. For the house `house-18`, for example,
the first business request can go directly to `POST /houses/house-18/design-briefs`.
Use `pathParameters` to bind the URI from a seed's `values` or from an earlier
business response. A unique upstream seed or receipt with the modeled `id` can
also supply the parameter.

### Pre-contract entrances and fulfillment

An RFP or a standalone proposal can use `anchorRef` to open under the detail URI
of a Thing or Party resource in a Domain Context. The anchor detail advertises
the entrance with an `open-<segment>` or `propose-<segment>` action. The entrance
detail links back through `ev:subject` or `ev:party`. The `references` cardinality at the
entrance determines its shape. A singleton uses the anchored URI for both POST
and GET, as with `/novels/{novelId}/adaptation-proposal`. A collection keeps the
anchored creation POST, such as `/houses/{houseId}/design-briefs`, and gives each
instance a top-level detail URI, such as `/design-briefs/{briefId}`. Both
`201 Location` and HAL `self` point to that canonical URI. When the Pre-contract Context declares
`rootRefs`, include the anchored entrance there to expose it. Open and
multi-subject entrances use top-level collections by omitting `anchorRef`.

A proposal that answers an RFP nests under the RFP's canonical detail URI
through its `references` edge and must omit `anchorRef`. A contract that references a proposal gets a
signing POST under the proposal's canonical detail URI. The Contract Context owns that
operation. For example, `/adaptation-proposals/{proposalId}/contracts`
returns `201` with `Location: /contracts/{contractId}` and the same HAL `self`
URI. An anchored RFP can lead to `/ads/{adId}/promotion/proposal/order` with
`Location: /orders/{orderId}`. Direct signing and all proposal entrances share
the contract's primary URI.

Fulfillment operations use the contract item URI as their root. Confirmation
creation depends on the relationship topology:

- **Exclusive singleton:** POST at the request item's `/confirmation` action.
- **Exclusive collection:** POST to the confirmation collection under the request
  item, or under the contract item when the request is itself a singleton. A GET
  on the same collection is a ledger view, not the authority for each item.
- **Shared:** one POST at the contract's `/confirmations/<confirmation-plural>`
  collection accepts a `request_ids` array of request instance IDs. Each request
  item exposes a reverse collection GET at
  `…/{request-item}/{confirmation-plural}`; it does not expose another POST.

Each contract's confirmation items have primary GETs at
`…/{contract-id}/confirmations/{confirmation-plural}/{confirmation-id}`. Clients
should follow the `201 Location`
header or HAL `self` instead of constructing a detail URI from the write entrance.

Primary references can lead through a chain of confirmations within one Contract
Context. A direct request reference determines the confirmation's write entrance.
An indirect confirmation can append to a collection, as in sprint delivery, or
serve multiple requests through one shared creation entrance, as in performance
assessment. A request that references a local evidence role can receive its result
from a provider in another contract. That provider owns the confirmation operation.

Independent `other_evidence` with a modeled `id` value type gets a top-level
read-only collection and primary GET. Other supporting evidence is not assumed to
have a globally addressable identity.

Names are allocated globally among public roots and locally among child siblings.
Same-name roots receive deterministic identity suffixes. Allocation does not depend
on enumeration order, scoped export, Context names or unrelated roles. Creating a
new root that actually collides with an existing business name is a contract
change and should be checked with `evidence diff`.

## Hypermedia formats

OpenAPI declares the response media type on each operation. The projection records
`hypermediaFormat`. Both formats share the same operations, roles, contexts and journeys. Successful creation and
acceptance responses identify the canonical GET through `Location` and
`_links.self`. Collection GETs return linked summaries in
`_embedded["ev:<collection>"]` and a nonnegative `total`.

| Format          | Success media type               | POST discovery                                                                                                                                                |
| --------------- | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hal` (default) | `application/hal+json`           | `_links["ev:<actionKey>"].href` identifies the target. The OpenAPI operation supplies the method and input schema.                                            |
| `hal-forms`     | `application/prs.hal-forms+json` | `_templates["<actionKey>"]` supplies the `POST` method, `target`, JSON `contentType` and caller-owned `properties`. The `_links` map contains GET navigation. |

The action key combines the operation purpose and evidence segment, for example
`confirm-payment`. When keys collide on a resource, the projector adds a
deterministic suffix. `projection.json` records route-keyed `hypermedia` links and `affordances`.
The HTTP stubs render these as HAL links or HAL-FORMS action templates.
Error example bodies use `application/json`.

Both formats declare the `ev` CURIE in `_links.curies` using
`https://evidence.local/rels/{rel}`. `self` is the standard single canonical link.
`ev:subject`, `ev:party`, `ev:related`, `ev:request` and `ev:confirmations` are
arrays. The target entity ref appears in `name`. Request detail GETs trace local
and cross-contract confirmations with `ev:result`. A modeled single local result
uses a Link Object. Multiple or repeatable results and results supplied through
an evidence role use an array, including when one result is visible. Other
evidence references to a socket use `ev:capability-<socketSegment>`, always an
array. Changing the provider changes `href` and `name` while preserving the rel.

A modeled breach yields a compensation creation entrance beneath the original
request and a separate canonical resource URI for later reads and confirmations.
A typed escalation models a hand-off record for the named remedy.
Each conditional affordance carries its `breachBranch` in the projection. Response examples omit those actions. Use
`resolveRuntimeHypermedia` with separate availability and URI binding decisions
for navigation and commands. An action appears when the owner confirms its
availability and resolves its URI variables. Write handlers must recheck
eligibility. A story step that executes an exception command identifies the
breached request step through `basedOn` or a path parameter's `stepRef`. The
compiler rejects ambiguous branches.

## Read and write roles

Only caller-owned attributes appear in POST input, with
`additionalProperties: false`. Derived and service-time response fields are
`readOnly`. The domain model records derivation rules and their targets.
All five Role kinds have zero resource operations. Contract resource GETs admit
both bound Party Roles played by participants. Fulfillment and breach POSTs
require the bound `responsibleRoleRef`. Signing admits the bound parties when
no responsible role is declared, including when the URI is nested under a
proposal.

Pre-contract resource GETs admit the Party Roles in that Pre-contract Context
that are played by participants. Opening an RFP or submitting a proposal admits
its local `responsibleRoleRef` when declared and played, or the context's played
Party Roles when omitted. The same rules apply to entrances under domain
resources. Domain-context authorization follows the actors in domain stories.

When migrating a channel that used contract roles, define channel roles and link
their players with `plays_role`. Update its evidence `responsibleRoleRef` and
the channel steps' `actorRef` in each story.

A fulfillment confirmation can delegate its POST to a local `role.third_party`
through `callbackRoleRefs`. Projected routes list `allowedPartyRoleRefs` and `allowedCallbackRoleRefs`. Implementations
authenticate the caller and enforce the role and instance policy on every request.

An overlay can move a creation entrance independently of its primary GET. Moving
the primary GET updates all corresponding creation `Location` and self templates.
Overlays must retain the operation's identity parameters; collisions are errors.

## Asynchronous fulfillment requests

`asyncAcceptance: true` applies only to a `fulfillment_request`. Its POST returns
`202 Accepted` with `Location` and HAL `self` indicating the request item to
poll. A later confirmation POST returns `201` and its own canonical URI. The
request GET exposes `ev:result` once the associated result exists. The runner
selects the result link by `name` and reads it with a role bound to the result's
contract. The service checks the request–result instance association.

## Published contracts and context ownership

`evidence export --openapi` writes the authoritative `openapi.json` under
`.evidence/delivery/release/`. Each active context gets `contexts/<contextId>/openapi.json`
and a README. Operations are selected by identity and retain the exact HTTP method,
URI, request and response schemas, examples and hypermedia of the aggregate.
A proposal-signing URI can sit under the channel's business root and still belong
to the Contract Context.

`topology.json` lists contexts, their routes and links. `projection.json` supplies
route ownership, the navigation graph and generated metadata to the tools. Use the
model in `.evidence/model/` for rules, roles and stories. The desktop's context
boundary view and the MCP tool `read_context_topology` use the same context IDs.
The separate MCP tool `parse_service_blueprint` parses a business blueprint table.

### Migrating FM v9 workspaces to FM v10

Update the model manifest to version 10.0. Remove `lifecycle` from participants
and remove `actorRef` and `asOf` from story `fixtures`. Keep the seed values and
any `dependsOn` or `pathParameters` bindings. Remove any explicit business `stage`
from supporting evidence owned by a Domain Context. Remove references to registration
operations from route selections and deployment overlays. Select the internal
read operations you want to publish for domain resources.

Regenerate the release, acceptance suite and managed workflows with
`evidence export`. Compare the prior and current aggregate `openapi.json` files
with `evidence diff` to review the removed operations. A scoped comparison of
published workspaces uses `--context <contextId>` and the same context UUID on
both sides.

### Optional deployment overlay

Save `.evidence/deployment.overlay.json` in the workspace, or pass
`evidence export --deployment-overlay <path>`. An explicit file takes precedence.
This example assigns the inquiry context and a single payment confirmation from
`examples/commodity-rfp` to separate units. All other operations belong to `core`.

```json
{
  "schemaVersion": "1.0",
  "defaultUnit": "core",
  "units": [
    { "id": "core" },
    { "id": "inquiry", "includeContexts": ["ea3e7c8c-c206-54ff-9e24-23a1437d3789"] },
    { "id": "payment-callback", "includeRoutes": ["route.confirm.bbe6000e-09f7-5523-bd9c-5882059d572f"] }
  ]
}
```

`includeRoutes` takes precedence over `includeContexts`, followed by `defaultUnit`.
Each effective operation must have exactly one owner. Unknown references produce
`DEPLOYMENT_TARGET_NOT_FOUND`, overlapping claims produce `DEPLOYMENT_ROUTE_CONFLICT`,
and missing assignments produce `DEPLOYMENT_ROUTE_UNASSIGNED`. Validation precedes
publication. The [overlay schema](../libs/evidence-api/schemas/deployment-overlay.schema.json)
defines the accepted fields and unit IDs.

Configured releases also contain `deployments/<unitId>/openapi.json` and
`deployments/deployment-topology.json`. The topology records route membership and
cross-unit `signs`, `capability`, `reads` and `subject` dependencies. A release
without an overlay contains only the aggregate, context views and their metadata.

To test a unit, run `evidence test --scope <unitId> --target <url>` against its
implementation. The runner selects its story steps and prerequisites, including
polling and result reads. `--stub-map` accepts a JSON object or file mapping
context UUIDs or deployment unit IDs to HTTP URLs. A mapped unit takes precedence
over its context for external calls. Unmapped prerequisites use local contract
stubs. The full suite can also run against one deployment URL.

## Automatic API draft sync

The desktop automatically syncs drafts from the latest verified disk revision.
The main process debounces editor writes by 400 ms; edits that are still waiting
to be written are not inputs to draft sync. The same public URI rules apply to
monoliths and multiple deployment units.

The export locks each bound story operation, its canonical detail GET and each
story seed's domain detail GET. An asynchronous request also locks its polling
GET and the canonical GETs reached through `ev:result`. Collection lists and
operations outside the story flow remain optional. Domain support routes remain
read-only and publish independently of the business contexts that reference them.

- Draft output is fixed at `<projectRoot>/.evidence/delivery/`.
- A business Context is the unit of validation and sync. Contract files contain
  the exact operations owned by that Context, not everything under a URI prefix.
  A blocked Context's existing `contexts/<contextId>/` files are retained.
  Contexts with required HTTP dependencies in blocked scopes also wait; optional
  navigation to excluded routes is not emitted.
- The generated `openapi.json` includes the currently ready subset. `delivery-status.json` identifies any blocked contexts. On recovery
  it automatically includes the repaired Context. An ambiguous model-level
  failure, such as duplicate IDs, leaves the previous output intact.
- Desktop sync uses the format declared by the published aggregate contract when
  present. CLI draft sync accepts the `--hypermedia` export option.
- `delivery-status.json` records the model digest, included/blocked/empty
  contexts, and `aggregateDigest`. Context manifests record their file digests.
  Files are replaced atomically one by one, with the context manifest and status
  placed last. Consumers that need a consistent multi-file read should verify
  the digests and retry on mismatch. No history or backup is generated.

For the equivalent **saved-model** CLI workflow:

```bash
pnpm evidence export --only-unblocked
pnpm evidence export --only-unblocked --verify
pnpm evidence export --watch
```

Desktop changes to the API checklist write `.evidence/delivery/selection.json`
and regenerate the draft contracts immediately. All exports allocate the full
candidate URI space before applying the selection. A missing selection file
exports the locked routes. CLI `--only-unblocked` and `--watch` also refresh the
release tree with the selected operations from ready contexts. Full export writes
the aggregate and context contracts under `.evidence/delivery/release/`, the HTTP
suite under `.evidence/acceptance/`, and managed workflows under `.github/workflows/`.

## API overlays

The projection library reads JSON overlays using the 6.0 schema. The optional
`hypermediaFormat` overlay field overrides the format supplied to `buildProjection`.
The CLI selects the format through `evidence export --hypermedia`.

## Verification and generated documents

```bash
pnpm api:setup
pnpm boundaries:drill
pnpm exec nx run-many -t lint,typecheck,test
pnpm nx build cli
pnpm evidence export --workspace examples/commodity-rfp --verify
pnpm examples:verify
```

Use Node 22 as described in [ENVIRONMENT.md](../ENVIRONMENT.md). Local HTTP fixtures exercise HAL navigation, asynchronous results, rejected inputs, clocks and response schemas. CI verifies released OpenAPI contracts, HTTP acceptance suites and managed workflows for all seven examples. See the [example index](../examples/README.md).

OpenWiki is maintained through the pinned OpenWiki 0.9.0 generation lifecycle or
`.github/workflows/openwiki-update.yml`; the workflow currently requires manual
triggering. Changes to Markdown pages and their Claim credentials are finalized
by OpenWiki together, rather than by changing evidence hashes manually.
