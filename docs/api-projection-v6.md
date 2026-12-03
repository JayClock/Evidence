# API delivery (FM v9, projection v10)

FM source documents use schema version 9.0. API snapshots and their export
manifests use 10.0. Generated HTTP acceptance suites use version 10.
The generated contract uses OpenAPI 3.1 with the business model's version in
`info.version` and `x-evidence-model-version`.

## Business resource addresses

Public paths start at the aggregate's business noun, derived from its business key. Entity UUIDs remain internal references.
A Context supplies a logical service owner, never a deployment-specific URI prefix.

| Resource               | Creation                            | Primary GET                                         |
| ---------------------- | ----------------------------------- | --------------------------------------------------- |
| Open inquiry           | `/product-inquiries`                | `/product-inquiries/{inquiryId}`                    |
| Anchored inquiry       | `/ads/{adId}/promotion`             | same path for a singleton                           |
| Contract               | `/product-procurements`             | `/product-procurements/{contractId}`                |
| Singleton payment      | `…/{contractId}/payment`            | same path                                           |
| Repeated payment       | `…/{contractId}/payments`           | `…/{contractId}/payments/{paymentId}`               |
| Payment confirmation   | `…/payment/confirmation`            | `…/{contractId}/confirmations/payments/{paymentId}` |
| Read-only domain root  | —                                   | `/products/{productId}`                             |
| Creatable domain child | `/publishers/{publisherId}/columns` | `/publishers/{publisherId}/columns/{columnId}`      |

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
cardinalities imply a collection. The default lifecycle is `readonly`. Set
`lifecycle: "creatable"` to add `POST` registration with a `201 Location` and HAL
`self` pointing at the detail GET. No update or delete operation is projected.
An authored story binds a domain operation to its acting Party Role if a Party
plays that role. Domain routes without such a binding have internal exposure.
Use `pathParameters` or an unambiguous `basedOn` ID capture to compose registration
and inquiry steps in an acceptance story.

### Pre-contract entrances and fulfillment

An RFP or a standalone proposal can use `anchorRef` to open under the detail URI
of a Thing or Party resource in a Domain Context. The anchor detail advertises
the entrance with an `open-<segment>` or `propose-<segment>` action. The entrance
detail links back through `ev:subject` or `ev:party`. The `references` cardinality at the
entrance determines whether the address is a singleton such as
`/novels/{novelId}/adaptation-proposal` or a collection such as
`/novels/{novelId}/adaptation-proposals`. When the Pre-contract Context declares
`rootRefs`, include the anchored entrance there to expose it. Open and
multi-subject entrances use top-level collections by omitting `anchorRef`.

A proposal that answers an RFP nests under that RFP through its `references`
edge and must omit `anchorRef`. A contract that references a proposal gets a
signing POST under the proposal's detail URI. The contract service owns that
operation. For example, `/novels/{novelId}/adaptation-proposals/{proposalId}/contracts`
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

OpenAPI declares the format in `x-evidence-hypermedia-format`. Both formats share
the same operations, roles, services and journeys. Successful creation and
acceptance responses identify the canonical GET through `Location` and
`_links.self`. Collection GETs return linked summaries in
`_embedded["ev:<collection>"]` and a nonnegative `total`.

| Format          | Success media type               | POST discovery                                                                                                                                                |
| --------------- | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hal` (default) | `application/hal+json`           | `_links["ev:<actionKey>"].href` identifies the target. The OpenAPI operation supplies the method and input schema.                                            |
| `hal-forms`     | `application/prs.hal-forms+json` | `_templates["<actionKey>"]` supplies the `POST` method, `target`, JSON `contentType` and caller-owned `properties`. The `_links` map contains GET navigation. |

The action key combines the operation purpose and evidence segment, for example
`confirm-payment`. When keys collide on a resource, the projector adds a
deterministic suffix. `x-evidence-link-templates` describes possible links for
each successful response. HAL-FORMS also publishes `x-evidence-action-templates`.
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
`x-evidence-conditional-templates` associates each conditional action
with its branch metadata. Response examples omit those actions. Use
`resolveRuntimeHypermedia` with separate availability and URI binding decisions
for navigation and commands. An action appears when the owner confirms its
availability and resolves its URI variables. Write handlers must recheck
eligibility. A story step that executes an exception command identifies the
breached request step through `basedOn` or a path parameter's `stepRef`. The
compiler rejects ambiguous branches.

## Read and write roles

Only caller-owned attributes appear in POST input, with
`additionalProperties: false`. Derived and service-time response fields are
`readOnly`; derivations retain their `RuleAST` references in `x-evidence-derived`.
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
through `callbackRoleRefs`. OpenAPI lists the allowed parties and delegates in
`x-evidence-allowed-party-roles` and `x-evidence-allowed-callback-roles`. Services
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

## Service ownership and delivery

A service has `routePrefixes` and `routes` (exact route IDs). Topology, OpenAPI
service extensions, desktop previews and MCP return the same ownership. A contract
service may own a proposal-signing URI under the channel's business root, so a
prefix alone is not sufficient to decide ownership.

`evidence export --openapi` exports the aggregate `openapi.json` and service
contracts. `evidence export --hypermedia hal-forms` exports HAL-FORMS contracts
and matching acceptance artifacts. Use the same format with `export --verify`.
`renderOutputs` from `@evidence-poc/evidence-api` also emits `topology.json` and
projection artifacts. Each operation appears unchanged in its service view,
including hypermedia templates that point to other services.
`topology.json` describes modeled subject references, signing and capability
outcomes; it does not prescribe containers, transports or runtime dependencies.
There is no generated Compose or broker configuration.

Compare two workspaces before release:

```bash
pnpm evidence diff ./baseline-workspace ./candidate-workspace --format markdown
```

The CLI also compares two published OpenAPI JSON files at the same scope. Use
that form to compare a v7 release against a v8 release without reprojecting the
old model. Exit code `1` reports breaking changes. Invalid inputs or tool failures
also exit nonzero. `oasdiff` checks the declared interface.

## Automatic API draft sync

The desktop automatically syncs drafts from the latest verified disk revision.
The main process debounces editor writes by 400 ms; edits that are still waiting
to be written are not inputs to draft sync. The same public URI rules apply to
monoliths and multiple deployment units.

- Draft output is fixed at `<projectRoot>/.evidence/delivery/`.
- A business Context is the unit of validation and sync. Contract files contain
  the exact operations owned by that Context, not everything under a URI prefix.
  A blocked Context's existing `services/<contextId>/` files are retained.
  Contexts with required HTTP dependencies in blocked scopes also wait; optional
  navigation to excluded routes is not emitted.
- The generated `openapi.json` includes only the currently ready subset and is
  marked `x-evidence-delivery-state: partial` when there are blockers. On recovery
  it automatically includes the repaired Context. An ambiguous model-level
  failure, such as duplicate IDs, leaves the previous output intact.
- Desktop sync uses the format declared by the published aggregate contract when
  present. CLI draft sync accepts the `--hypermedia` export option.
- `delivery-status.json` records the model digest, included/blocked/empty
  contexts, and the gateway digest. Context manifests record their file digests.
  Files are replaced atomically one by one, with the context manifest and status
  placed last. Consumers that need a consistent multi-file read should verify
  the digests and retry on mismatch. No history or backup is generated.

For the equivalent **saved-model** CLI workflow:

```bash
pnpm evidence export --only-unblocked
pnpm evidence export --only-unblocked --verify
pnpm evidence export --watch
```

Desktop changes to the API checklist write `.evidence/delivery/selection.json` and regenerate the draft contracts immediately. All exports allocate the full candidate URI space before including story-bound operations, their required asynchronous polling/result reads, and explicitly selected optional route IDs. A missing selection file selects only the required operations. CLI `--only-unblocked` and `--watch` also refresh the release tree with the selected operations from ready contexts. Full export writes the aggregate and per-service contracts under `.evidence/delivery/release/`, the HTTP suite under `.evidence/acceptance/`, and managed workflows under `.github/workflows/`.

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
