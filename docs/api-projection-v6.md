# API delivery (FM v10, projection v14)

FM source documents use schema version 10.0. API snapshots use schema version
14.0. Refresh an older release snapshot with `evidence export`. Generated HTTP
acceptance suites use version 15. The manifest records the execution tier and
parent for each flow. Select authored flows with
`--tier smoke --tier happy --tier authored_negative` and derived flows with
`--tier derived_negative`. The Bruno collection places derived requests under
`30-derived-neg/` (Derived negative).

`evidence export` writes `.evidence/INDEX.md`, a map to the model, story
reports, OpenAPI release, and acceptance artifacts. It also creates or
updates the Evidence sentinel block in root `AGENTS.md`, and does the same
for `CLAUDE.md` only if that file already exists. Text outside the block is
left untouched. Set `delivery.agentsMd: false` in `.evidence/config.json`
or pass `--no-agents-md` to skip both agent files. This does not disable the
workspace index.

With Bruno enabled, `.evidence/acceptance/index/manifest.json` records the
model digest, shared protocol, domain resources, slice dependencies and
acceptance gates. Read the one `index/slices/<sliceKey>.json` card relevant
to your change for its contract and project-root-relative Bruno commands.
Keys normally come from the operation ID, with a path-based fallback. The
index does not prescribe implementation order. Open `index/triage.json`
only when a check fails.

For incremental changes, compare the old and new `slices[].digest` values
by `sliceKey` and follow reverse `dependsOn` edges to find affected downstream
slices. Check both graphs for removed slices. The digest covers the canonical
JSON card, including its Bruno references; use `evidence diff` separately
for API compatibility. Run each affected slice's `bruno.prefixCommand` and
`bruno.inPlaceDerived[].command`, then `gates.smoke` before committing and
`gates.full` for release checks. Keep each flow isolated when running Bruno.

`evidence export --verify` checks the exact bytes of the workspace index and
selected generated artifacts, and compares only the managed sections of the
agent files. Re-export with Bruno enabled to replace older collections with
the contract index and remove retired files reported as `EXTRA`. `--no-bruno`
leaves existing `.bru` files, `bruno.json`, and `index/` untouched and skips
them during verification.

The generated contract uses OpenAPI 3.1 with the business model's version in
`info.version`. The aggregate and all slices contain zero `x-evidence-*` extensions.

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
| Read-only domain child          | —                                                           | `/publishers/{publisherId}/columns/{columnId}`   |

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
cardinalities imply a collection. The projection exposes only internal `GET`
contracts for domain resources. The domain service owns resource writes, state
changes and authorization. A Domain Party can play roles in several business
Contexts through `plays_role`. Business `role.party` grants apply in the context
that declares the role. Domain reads are optional in a release. Story fixtures
lock the reads they depend on, and `selection.json` enables additional reads. Draft issues in an independent domain contract can be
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
of a Thing or Party in a Domain Context. The anchor detail advertises the entrance
with an `open-<segment>` or `propose-<segment>` action. The evidence detail links
back through `ev:subject` or `ev:party`. When the Pre-contract Context declares
`rootRefs`, include the anchored entrance there to expose it. Open and multi-subject
entrances use top-level collections by omitting `anchorRef`.

The `references` cardinality determines the creation shape. A singleton POST
returns `409` with `state.conflict` when the fact already exists for its parent.
Downstream POSTs continue under the singleton entrance, as in
`/ads/{adId}/promotion/proposal/order`. For a collection, downstream POSTs use the
individual upstream evidence's canonical URI. For example, a proposal under
`/design-briefs/{briefId}/designs` is signed at `/designs/{designId}/renovations`.
A proposal that answers an RFP identifies it through `references` and omits
`anchorRef`. The Contract Context owns signing from a proposal, and its direct
and proposal-based signing operations share the same canonical contract URI.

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

## Hypermedia formats

OpenAPI declares the response media type on each operation. The projection records
`hypermediaFormat`. Both formats share the same operations, roles, contexts and navigation. Successful creation and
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

## Field ownership

Only caller-owned attributes appear in POST input, with
`additionalProperties: false`. The service allocates the modeled resource key
`id` (`service-id`) before evaluating guards and derivations. The response marks
`id` as required and `readOnly`. Its value matches the identity in `Location`
and HAL `self`. Supplying `id` in a POST body returns `422 input.forbiddenField`.
An operation with no caller-owned fields accepts `{}` and advertises an empty
HAL-FORMS `properties` array.

Business references such as `column_id` remain caller-owned when the caller
chooses the referenced resource. Derived references and service-owned values
and timestamps remain `readOnly`. Domain participant attributes default to
domain-owned read-only fields, and fixtures use IDs from their domain service.

Story `values.id` documents the identity used for offline replay and example
responses. Omit it from `inputs` except in a test that explicitly probes the
rejection. HTTP and Bruno acceptance bind the story's identity to the service's
actual response ID and reuse it in subsequent references and assertions.

## Read and write roles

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
`examples/commodity-rfp` to separate units. The unit owns both the callback POST
and the independent payment confirmation GET. All other operations belong to `core`.

```json
{
  "schemaVersion": "1.0",
  "defaultUnit": "core",
  "units": [
    { "id": "core" },
    { "id": "inquiry", "includeContexts": ["ea3e7c8c-c206-54ff-9e24-23a1437d3789"] },
    {
      "id": "payment-callback",
      "includeRoutes": ["route.confirm.bbe6000e-09f7-5523-bd9c-5882059d572f", "route.read.bbe6000e-09f7-5523-bd9c-5882059d572f"]
    }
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
- Draft and release projections use `.evidence/config.json` for the hypermedia format and deployment switch. A legacy workspace falls back to the published aggregate format and an existing deployment overlay. CLI `--hypermedia` and `--deployment-overlay` flags override those settings.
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
suite under `.evidence/acceptance/`, and enabled workflows under `.github/workflows/`. When a workspace declares an explicit hypermedia or deployment setting, successful desktop synchronization refreshes those release contracts as well. Run `evidence export --verify` to compare the generated bytes with the current settings.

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
