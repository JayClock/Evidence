---
type: architecture
title: Typed model commands, sessions and history
description: The model-session write boundary, guarded typed operators, host-generated patches, and grouped undo and review behavior.
tags: [model-session, operators, patches, history, mcp]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-14T00:42:48.498Z
sources:
  - id: openwiki-source-87e5669496e1e215691f3e0c
    resource: repo://apps/desktop/src/renderer/state/useLiveModelBridge.ts
  - id: openwiki-source-328c614bffde722fa42535e8
    resource: repo://libs/desktop/services/src/artifactPipelineService.ts
  - id: openwiki-source-9562cc245051b15bca4909e4
    resource: repo://libs/evidence-mcp/src/runtime/inProcessMcpSession.ts
  - id: openwiki-source-6db87350ef40c875bad87b29
    resource: repo://libs/evidence-mcp/src/server/modelTools.spec.ts
  - id: openwiki-source-163f356449e089049d99ef38
    resource: repo://libs/evidence-mcp/src/server/modelTools.ts
  - id: openwiki-source-bab9cd022cd0c06c4edacf32
    resource: repo://libs/evidence-model-core/src/diff/modelDiff.ts
  - id: openwiki-source-c6f998270d30fac839dc0715
    resource: repo://libs/evidence-model-core/src/model/graph.ts
  - id: openwiki-source-36b616eafb8331e3eddb8d31
    resource: repo://libs/evidence-model-core/src/purity.spec.ts
  - id: openwiki-source-92d9535b049b771d8c571f12
    resource: repo://libs/evidence-model-session/src/mutations/attributeMutations.spec.ts
  - id: openwiki-source-bc5e5b83c04382f942dca4bd
    resource: repo://libs/evidence-model-session/src/mutations/attributeMutations.ts
  - id: openwiki-source-e2574ee1d9f3e629d5332d20
    resource: repo://libs/evidence-model-session/src/mutations/capabilityMutations.ts
  - id: openwiki-source-0e6479d67675f933f75f698e
    resource: repo://libs/evidence-model-session/src/mutations/derivationMutations.ts
  - id: openwiki-source-e75b54493b964669a4b8096b
    resource: repo://libs/evidence-model-session/src/mutations/entityMutations.spec.ts
  - id: openwiki-source-c8d3c6a806d923dd4d0d88c5
    resource: repo://libs/evidence-model-session/src/mutations/entityMutations.ts
  - id: openwiki-source-1f2dde28379051c5aacb0f87
    resource: repo://libs/evidence-model-session/src/mutations/errors.ts
  - id: openwiki-source-907b1e30217f8fbb6d57ca7a
    resource: repo://libs/evidence-model-session/src/mutations/evidenceGrowth.ts
  - id: openwiki-source-e6486731de7e719a114b7196
    resource: repo://libs/evidence-model-session/src/mutations/fieldSource.ts
  - id: openwiki-source-a867089a5a95f4131fcc1a8c
    resource: repo://libs/evidence-model-session/src/mutations/fulfillmentPairMutations.ts
  - id: openwiki-source-0e41e5bf532a5d1ef2294a2d
    resource: repo://libs/evidence-model-session/src/mutations/guards.ts
  - id: openwiki-source-18320cced44a19773cbfdfbc
    resource: repo://libs/evidence-model-session/src/mutations/relationshipMutations.ts
  - id: openwiki-source-abefe3a006aac4aa616f2d94
    resource: repo://libs/evidence-model-session/src/mutations/ruleMutations.ts
  - id: openwiki-source-2e77116a97f6f9b77ca6bb5b
    resource: repo://libs/evidence-model-session/src/mutations/storyMutations.ts
  - id: openwiki-source-3daf927edf6296751c702763
    resource: repo://libs/evidence-model-session/src/operators/execute.ts
  - id: openwiki-source-051cce6dbaa1b2e6ae901036
    resource: repo://libs/evidence-model-session/src/operators/registry.ts
  - id: openwiki-source-312a2742aff45a7acf5a6fe5
    resource: repo://libs/evidence-model-session/src/purity.spec.ts
  - id: openwiki-source-8bff1d28b6f6217237be826f
    resource: repo://libs/evidence-model-session/src/session/createModelSession.ts
  - id: openwiki-source-c47e3e6a5f463e3e80a733a1
    resource: repo://libs/evidence-model-session/src/session/jsonPatches.ts
  - id: openwiki-source-ac4831eb9fb95278b76bee99
    resource: repo://libs/evidence-model-session/src/session/transactions.ts
  - id: openwiki-source-3fcd978645eeae020acad023
    resource: repo://libs/evidence-schema/src/contracts/evidenceGrowthToolInputs.ts
  - id: openwiki-source-8b53e11e448e84683dfc92bb
    resource: repo://libs/evidence-schema/src/model/entity.ts
  - id: openwiki-source-8572b31fbe187e48bcd01b7a
    resource: repo://libs/evidence-schema/src/primitives/jsonPatch.ts
generated: { by: "pi", at: "2026-12-14T00:42:48.498Z" }
---

# Typed model commands, sessions and history

`@evidence/model-session` owns guarded writes and the editor session; `@evidence/model-core` supplies the read-only graph and analysis. A session holds a frozen document, memoized graph, selection, subscriptions, document lock and turn checkpoints. Graph indexes are built once per document and fulfillment pairs are computed lazily. Replacing a document repairs selection: removed entities or edges clear their selection; losing only an attribute still leaves its entity selected.

## Operator execution

The registry pairs operator names with strict input schemas, mutators and optional summaries. UI and MCP use the same registered operators. The executor applies a command to an isolated Immer draft, checks the result, and emits standard RFC 6902 forward and inverse operations. Failure or no net change creates no history entry. `ModelMutationError` carries stable codes and details. The session default history limit is 100; transactions retain their patches, but undo and redo move between the entry’s before and after documents rather than replaying patches or operators. Commit, undo and redo each emit a document change followed by history state. Reload replaces the document and resets history. Subscribers run synchronously after the corresponding state change; a thrown listener cannot roll back the already committed document.

Guarded mutations enforce placement and role rules, restrict identity updates, reject malformed relationship endpoints, and prevent a rule from targeting a deleted or blindly renamed attribute. Cascading deletion cleans only removable dependencies. Compound commands maintain associated roots, derivation links or fulfillment pairs in one transaction, including required key-data business timestamps for modeled pairs. A batch can create a complete fulfillment pair atomically. Supply the contract context, a request with a responsible role, and either a confirmation with its own responsible role or `proof_role` pointing to a local evidence role. A foreign or wrong-kind slot rejects the batch. Existing evidence can be split into a pair, and compensation and provider bindings have their own guarded mutations. Boundary roles use typed capability operators, while capability-backed attributes use the dedicated source-binding command. Story mutations validate the authored primary or breach-branch story before publishing it. What-If is read-only until a separate typed write is authorized.

The `bind_key_data_source` operator uses the same source schema as entity attributes. In a `direct` decision, send `fact` for a fact established by an eligible evidence record, `reference` with `entityRef` and `attribute` for an upstream field, or `capability-output` with `roleRef`, `operation` and `output` for a boundary operation result.

## Host commit and renderer replay

External callers submit a typed `command`, `operator` and full baseline document, not a raw patch. The host requires names to match and checks baseline equality against the current revision before re-running the registry on its own document. Only the host produces the forward and inverse patches. The internal patch replay validates RFC 6901 pointers, blocks prototype path segments and invalid array indexes, and does not partially update state on a failed patch.

Desktop main returns diagnostics and change metadata and publishes committed transactions to the owner. The renderer live bridge waits for synchronization before a turn, publishes only advancing snapshots, and merges and replays transactions by revision without echoing them upstream. `applyCommittedTurn` applies agent or MCP transactions to a local candidate first. Empty patches are skipped. A batch extends the previous checkpoint only when its turn ID matches and that checkpoint is still at the undo tip. Otherwise it starts a new entry. Restoring before or after a checkpoint creates a new history write. Model diffs cover entities, relationships, rules and key data. The initial baseline does not change merely because the mirror refreshes, and older sensor results cannot replace checks for the new revision. Automatic checks use persisted snapshots.

Purity tests reject Node built-ins in the browser-safe model packages. Session tests cover no-ops, failed commands, history round-trips, selection repair and the external replay boundary. See [MCP integration](../agents/mcp-integration.md), [renderer synchronization](../desktop/renderer-state.md) and [FM checks](./checks-and-simulation.md).
