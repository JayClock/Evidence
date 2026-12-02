# API delivery (FM v8, projection v8)

FM source documents, API snapshots and export manifests use schema version 8.0.
The generated contract uses OpenAPI 3.1 with the business model's version in
`info.version` and `x-evidence-model-version`.

## Business resource addresses

Public paths start at the aggregate's business noun, derived from its entity ID.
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
parents are invalid. Declare independently addressable resources as roots and use
`related:<entityRef>` links between roots. A parent detail links to each child's
collection or singleton GET.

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
the entrance POST as `next:<entityRef>`. The entrance detail links back with
`subject:<thingRef>` or `party:<partyRef>`. The `references` cardinality at the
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

## HAL and caller discipline

Every POST's 201 `Location` and `_links.self` identify a GET operation. A collection
GET returns `_links.self`, `_embedded.<business-collection>` summaries with their
own primary links, and a nonnegative `total`. Entity and collection schemas are
separate OpenAPI components. Reference edges produce templated `next:<entityRef>`
links. Evidence referencing a domain Thing or Party uses `subject:<thingRef>`
or `party:<partyRef>`, respectively. Confirmation items can link back to requests via `request:<requestRef>`;
request items can link to shared-confirmation collections via
`confirmations:<confirmationRef>`. These are contract templates, not claims that
an instance is ready, associated, or authorized at runtime.

A modeled breach yields a compensation creation entrance beneath the original
request and a separate canonical resource URI for later reads and confirmations.
A typed escalation yields a hand-off record, not a filing with a court or
arbitrator. Conditional branch templates carry their relationship identity and
are omitted from generic example responses. To render actual affordances use
`resolveRuntimeHalLinks` with the service's decisions for this caller, condition
and resource instance. Unknown conditions or missing URI bindings do not produce
links. Write handlers must recheck eligibility. A story step that executes an
exception command identifies the breached request step through `basedOn` or a path parameter’s `stepRef`. The compiler
rejects ambiguous branches.

Only caller-owned attributes appear in POST input, with
`additionalProperties: false`. Derived and service-time response fields are
`readOnly`; derivations retain their `RuleAST` references in `x-evidence-derived`.
All five Role kinds have zero resource operations. The domain and third-party
role kinds cannot be played by any model entity. Contract callers must play
`role.party` through `participant.party`. A fulfillment confirmation can also
delegate its POST to a local `role.third_party` by naming that role in
`callbackRoleRefs`. Each delegate may record that confirmation. The responsible
contract party owns the obligation. OpenAPI lists the delegates in
`x-evidence-allowed-callback-roles`. The service authenticates and authorizes each caller.

An overlay can move a creation entrance independently of its primary GET. Moving
the primary GET updates all corresponding creation `Location` and self templates.
Overlays must retain the operation's identity parameters; collisions are errors.

## Asynchronous fulfillment requests

`asyncAcceptance: true` applies only to a `fulfillment_request`. Its POST returns
`202 Accepted`, not `201`, with `Location` and HAL `self` indicating the request
item to poll. The request records **acceptance**, not completion. A later
confirmation POST still returns `201` and its own canonical URI. The request's GET
advertises a `result:<confirmationRef>` link template; the service should expose a
concrete result link only once the result exists. The contract projects read
access to that local result for the bound requesting role, not permission to
record it. The service must still check the request–result instance association.

## Service ownership and delivery

A service has `routePrefixes` and `routes` (exact route IDs). Topology, OpenAPI
service extensions, desktop previews and MCP return the same ownership. A contract
service may own a proposal-signing URI under the channel's business root, so a
prefix alone is not sufficient to decide ownership.

`evidence export --openapi` exports the aggregate `openapi.json`. For standalone
`services/<serviceId>/openapi.json`, `topology.json` and projection artifacts, use
`renderOutputs` from `@evidence-poc/evidence-api`. Each operation appears unchanged in
exactly one service view, including its hypermedia templates to other services.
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

Desktop sync and CLI `--watch` write the same draft paths; run only one for a workspace at a time. Full export writes the aggregate and per-service contracts under `.evidence/delivery/release/`, the HTTP suite under `.evidence/acceptance/`, and managed workflows under `.github/workflows/`. Draft sync is not a release compatibility gate.

## API overlays

The projection library reads JSON overlays using the 6.0 schema. The CLI
commands `evidence export` and `evidence diff` do not take overlay arguments.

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
