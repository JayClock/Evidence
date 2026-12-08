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

`@evidence-poc/evidence-model-session` owns model edits. It uses the read-only graph from [`evidence-model-core`](/en/libraries/evidence-model-core) and canonical route addresses from [`evidence-fulfillment`](/en/libraries/evidence-fulfillment) to keep story path parameters aligned when an entity key changes. It never writes files or calls IPC.

- **Local edits:** `createModelSession` owns the active document, lazy graph, selection, and undo/redo history. Dispatch a typed `OperatorCommand` through `session.dispatch`, not through a private mutator.
- **External writes:** the host uses `prepareCommittedTransaction` with a command, rationale, baseline, and external source (`agent` or `mcp`). It checks the baseline and creates forward and inverse patches. The renderer replays the committed transaction into the same session history. If the baseline is stale, read the latest model and review the change before resubmitting.
- **Selection:** `describeSelectionContext`, `selectedEntityDetails`, and `selectionOperators` adapt an ordered selection to graph facts and typed commands. Pure graph queries stay in core.

```ts
import { createModelSession } from '@evidence-poc/evidence-model-session';
import { createPaymentStory, createProcurementModel } from '@evidence-poc/evidence-model-core/testing';

const session = createModelSession({ document: createProcurementModel() });
session.dispatch({ operator: 'create_story', input: { story: createPaymentStory() } });
session.undo();
```

`MODEL_OPERATORS` and `executeOperator` are for service-side orchestration and tests. Private mutators and `testing/runMutation.ts` are not package exports.

```sh
pnpm nx run-many -t build,typecheck,lint,test -p evidence-model-session
```

See [Model Building, CEL & Static Gates](/en/architecture/model-and-derivation) for the UI and MCP write flow.
