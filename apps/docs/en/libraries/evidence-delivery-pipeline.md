---
title: evidence-delivery-pipeline
description: Node workspace orchestration for OpenAPI releases, acceptance suites, and managed CI.
docType: library
nxProjects:
  - evidence-delivery-pipeline
nxTargets:
  - evidence-delivery-pipeline:build
  - evidence-delivery-pipeline:test
  - evidence-delivery-pipeline:typecheck
  - evidence-delivery-pipeline:lint
covers:
  - libs/evidence-delivery-pipeline/src/index.ts
  - libs/evidence-delivery-pipeline/src/renderDeliverables.ts
  - libs/evidence-delivery-pipeline/src/syncWorkspacePipeline.ts
  - libs/evidence-delivery-pipeline/src/syncDeliverables.ts
  - libs/evidence-delivery-pipeline/src/githubActionsProjector.ts
  - libs/evidence-delivery-pipeline/github-actions/*.yml
---

# `evidence-delivery-pipeline`

`@evidence/delivery-pipeline` is the Node-only workspace orchestration layer used by the CLI and desktop services. It composes [OpenAPI projection](/en/libraries/evidence-api) with the [acceptance compiler](/en/libraries/evidence-acceptance-compiler) and the [suite renderer](/en/libraries/evidence-acceptance).

- `renderDeliverables(model, options)` validates and returns the OpenAPI release, offline Scalar reference, workspace navigation, and the selected acceptance assets. These include the HTTP plan, Bruno collection and mapping, capability cards, task plan and interaction guides. The host writes the publication. [Markdown rendering](../reference/cli#render) reads only JSON from that publication.
- `planWorkspaceDeliverables` resolves effective configuration and prepares a plan; `verifyWorkspaceDeliverables` compares planned and existing bytes and `commitWorkspaceDeliverables` publishes through model I/O.
- `syncWorkspacePipeline` uses `createWorkspaceRevisionGuard` to prevent stale OpenAPI and acceptance outputs from replacing newer revisions. `compileWorkspaceAcceptanceBaseline(effectiveConfig, model)` applies the same contract validation to an in-memory baseline.
- `scaffoldWorkspace` initializes a workspace. `githubActionsProjector` generates managed GitHub Actions workflows from bundled native YAML templates. The templates call `evidence verify` to run the gates. `renderWorkspaceIndex` and `renderAgentsEntryBlock` generate workspace navigation.

On the command line, use `pnpm evidence export` to publish or `pnpm evidence export --watch` for the same full autosync as desktop, and `pnpm evidence export --verify` to check for drift. Browser code must use the compiler or call desktop services over IPC.

Both outputs use the same model revision. `delivery/release/delivery-status.json` records `pendingAssumptions` without putting review details in OpenAPI or Bruno or cutting off a rehearsal.

```sh
pnpm nx run-many -t lint,typecheck,test -p evidence-delivery-pipeline
```
