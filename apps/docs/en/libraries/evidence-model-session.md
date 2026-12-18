---
title: evidence-model-session Library
description: Typed model operators, atomic transactions, immutable editing state, undo and redo, and editor selection.
docType: library
nxProjects:
  - evidence-model-session
nxTargets:
  - evidence-model-session:build
  - evidence-model-session:test
  - evidence-model-session:typecheck
  - evidence-model-session:lint
covers:
  - libs/evidence-model-session/src/index.ts
  - libs/evidence-model-session/src/operators/registry.ts
  - libs/evidence-model-session/src/session/transactions.ts
---

# `evidence-model-session` Library

`@evidence/model-session` owns model edits. It uses the read-only graph from [`evidence-model-core`](/en/libraries/evidence-model-core) and canonical route addresses from [`evidence-fulfillment`](/en/libraries/evidence-fulfillment) to keep story path parameters aligned when an entity key changes. It never writes files or calls IPC.

- **Local edits:** `createModelSession` owns the active document, lazy graph, selection, and undo/redo history. Dispatch a typed `OperatorCommand` through `session.dispatch`, not through a private mutator.
- **External writes:** the host uses `prepareCommittedTransaction` with a command, rationale, baseline, and external source (`agent` or `mcp`). It checks the baseline and creates forward and inverse patches. The renderer replays the committed transaction into the same session history. If the baseline is stale, read the latest model and review the change before resubmitting.
- **Selection:** `describeSelectionContext`, `selectedEntityDetails`, and `selectionOperators` adapt an ordered selection to graph facts and typed commands. Pure graph queries stay in core.

```ts
import { createModelSession } from '@evidence/model-session';
import { createPaymentStory, createProcurementModel } from '@evidence/model-core/testing';

const session = createModelSession({ document: createProcurementModel() });
session.dispatch({
  operator: 'upsert_stories',
  input: { stories: [{ kind: 'fulfillment', story: createPaymentStory() }] },
});
session.undo();
```

`MODEL_OPERATOR_NAMES` contains 19 operators. Use `grow_domain`, `grow_contract`, and `grow_fulfillment` for domain aggregates, agreements, and fulfillment. Use `trace_evidence` to add upstream data and derivation to an existing record. Use `upsert_entities`, `delete_entities`, `upsert_relationships`, `delete_relationships`, `upsert_stories`, `delete_stories`, `mutate_rules`, and `update_model_manifest` for general editing. The business review operators are `record_assumptions`, `resolve_assumptions`, `upsert_dispute_playbacks`, `spawn_variation_story`, and `roleify_and_invert_dependency`. The desktop owns `review_dispute` and `rename_ubiquitous_term`.

Use `tracesTo` on a downstream record or domain `thing` to name the upstream `targetRef`, with an optional `label` and applicable `cardinality`. Set `playedBy` on a Party Role to a domain party, on a Context Role to a contract in another context, and on an Evidence Role to a moment record in another context or a local Context Role. Use the relationship operators to edit individual edges. `trace_evidence` identifies the existing record with `anchorEvidenceRef` and commits supporting records, boundary roles, references, derivation rules, and field sources atomically. A derivation is triggered by its target field and defaults to that field’s value type.

Entity references accept the key or UUID. A batch generates one transaction with forward and inverse patches. Editing a single entity or relationship uses a one-item array.

When editing a fulfillment story with `upsert_stories`, `steps.upsert` merges `values` by top-level field. Sending only `{ payment_proof_id: 'trace-88' }` preserves the existing `id`. An empty `values` object preserves all sample values. Supply complete values for object and array fields. Use `removeValues: ['memo']` to delete a field while updating other fields. To replace all sample values, send `replaceValues` alone. Use `replaceValues: {}` to clear them. Required inputs still apply. Submitting a full `story` still replaces the whole story.

`MODEL_OPERATORS` and `executeOperator` are for service-side orchestration and tests. Private mutators and `testing/runMutation.ts` are not package exports.

```sh
pnpm nx run-many -t build,typecheck,lint,test -p evidence-model-session
```

See [Model Building, CEL & Static Gates](/en/architecture/model-and-derivation) for the UI and MCP write flow.
