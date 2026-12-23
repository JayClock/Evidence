---
title: evidence-acceptance Library
description: Node-only acceptance manifests, Bruno collections, Playwright HTTP gates, Prism drift checks, and native oasdiff comparison.
docType: library
nxProjects:
  - evidence-acceptance
nxTargets:
  - evidence-acceptance:build
  - evidence-acceptance:test
  - evidence-acceptance:typecheck
  - evidence-acceptance:lint
  - evidence-acceptance:export-tests
  - evidence-acceptance:diff
covers:
  - libs/evidence-acceptance/src/index.ts
  - libs/evidence-acceptance/src/diff/compareDiffTargets.ts
  - libs/evidence-acceptance/src/runner/index.ts
  - libs/evidence-acceptance-compiler/src/acceptancePlanSchema.ts
---

# `evidence-acceptance` Library

The Node-only `@evidence/acceptance` library serializes HTTP acceptance manifests and Bruno collections, runs Playwright API gates without a browser, and compares OpenAPI contracts with native `oasdiff`. It owns `layer:orchestration`, `platform:node`, and `scope:acceptance`.

- The root exposes delivery helpers and contract comparison. The `./runner` entry exposes HTTP execution and validation.
- For in-memory compilation and renderer previews, use [`evidence-acceptance-compiler`](/en/libraries/evidence-acceptance-compiler). For joint OpenAPI and suite export, workspace setup, or managed workflows, use [`evidence-delivery-pipeline`](/en/libraries/evidence-delivery-pipeline).
- The runner can stub external prerequisite contexts in scoped runs. The system under test runs independently.

## 1. Run a Published Plan

Run `evidence export` from the workspace, start a resettable test deployment and use the same workspace entry point as the CLI and RPC host. Playwright sends HTTP requests without a browser.

```ts
import { acceptWorkspace } from '@evidence/runtime';

const report = await acceptWorkspace(process.cwd(), {
  targetUrl: 'http://127.0.0.1:8080',
  tiers: ['smoke'],
});
console.log(report.input?.executedSide, report.passed);
```

The runtime checks the saved model, effective settings, plan and self-contained OpenAPI release when present. The selected steps and validators stay fixed through execution. A later edit applies to the next task. A model-only baseline is compiled in memory.

> **Strict drift gate**: Prism validates the response against the released OpenAPI contract. When no release is available, the manifest resolves `responseSchemaRef` in `data.responseSchemas`. `strictDrift: false` makes drift advisory; business assertions remain mandatory.

## 2. Common Pitfalls (Do / Don't)

| Topic                           | Do                                                                                                   | Don't                                                                             | Guard / Error                              |
| :------------------------------ | :--------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------- | :----------------------------------------- |
| **Keep artifacts synchronized** | Re-run `evidence export` and verify with `evidence export --verify` after every model change         | Hand-edit `evidence-acceptance.json` or ship stale test suites                    | `evidence export --verify` mismatch        |
| **Validate strict UTC `asOf`**  | Validate story/override clocks with `validateAsOf` (strict UTC RFC 3339)                             | Omit `asOf` to depend on host timezone or pass impossible dates like `2026-02-30` | `validateAsOf` error                       |
| **Provision pinned `oasdiff`**  | Install `@oasdiff/oasdiff` with optional dependencies enabled                                        | Fall back to naive JSON comparison or mix incompatible `oasdiff` versions         | `OasdiffError` (fail-closed version check) |
| **Use targeted subpaths**       | Import `@evidence/acceptance-compiler` in browsers; use the root or `./runner` in Node               | Import root or `./runner` inside Electron renderer / browser bundles              | ESLint boundary & bundle errors            |
| **Scoped stubbing**             | Always pass `--scope <id>` whenever supplying `stubMap`, and reset target service state between runs | Supply `stubMap` without `scope` or reuse dirty target state across forked flows  | `--stub-map requires --scope`              |

## 3. Core API Quick Reference

### 3.1 Read a Published Acceptance Plan

`.evidence/acceptance/evidence-acceptance.json` is an `AcceptancePlan`. Read `data.flows` for flow selection and each flow’s complete `steps` for execution order. `data.execution` carries effective acceptance and authentication policy. Credentials come from the test environment. Use `data.obligations` and each step’s occurrence and provenance to trace planned checks, including negative cases in journeys that reuse the same story step.

```ts
import { readFile } from 'node:fs/promises';
import { validateAcceptancePlan } from '@evidence/acceptance-compiler';

const json = await readFile('.evidence/acceptance/evidence-acceptance.json', 'utf8');
const plan = validateAcceptancePlan(JSON.parse(json));
for (const flow of plan.data.flows) {
  console.log(
    flow.id,
    flow.steps.map((step) => step.occurrenceId),
  );
}
```

Readers in other languages can use the [AcceptancePlan JSON Schema](https://github.com/evidence-modeling/Evidence/blob/main/libs/evidence-acceptance-compiler/schemas/acceptance-plan.schema.json) and follow the same fields. Regenerate older derived files from the saved model. See the [Bruno handoff](../how-to/ai-coding-workflow) for the occurrence-to-request mapping.

After schema validation, a Python reader can resolve example facts as follows. Use a JSON decoder that rejects duplicate keys at the validation boundary. Plans with the retired `data.exampleValues` require a [full re-export](../reference/workspace-layout#migrate-an-existing-workspace).

```py
import json
from pathlib import Path

plan = json.loads(Path('.evidence/acceptance/evidence-acceptance.json').read_text(encoding='utf-8'))
data = plan['data']
examples = data['examples']
seen = set()
for flow in data['flows']:
    for step in flow['steps']:
        key = (flow['id'], step['occurrenceId'])
        if key in seen:
            raise ValueError(key)
        seen.add(key)
        if 'exampleRef' in step:
            fact = examples[step['exampleRef']]
            if fact['origin'] != step['provenance']:
                raise ValueError(key)
            print(key, fact['value'])
```

The same `occurrenceId` can appear in several flows. Keep each call’s dependencies in order even when two calls share a fact. An absent `exampleRef` means there is no fact. A dangling reference or a difference in provenance, including a delegated `callStack`, invalidates the plan. Read seed references, values and captures separately in `flow.domainSeeds`.

For offline replay, open `.evidence/delivery/development/mock/scenarios.json` from the same export. Check `kind` is `DevelopmentScenarios` and `source` matches the plan. Join `data.flows[].flowId` and each step’s `occurrenceId` to the pair above. Follow `dependsOnFlows` and ordered steps. Use `operationId` to find the schema, `origin` and `obligationRefs` to trace expectations, and `captures` for subsequent requests. Each `request.path` includes the query when present. Read the complete `response` instead of inferring a body from an assertion. Check `data.unsupported` for missing coverage. Any HTTP client can [replay the publication](../guide/examples#procurement-with-typescript-http-and-msw) without MSW.

For a conditional `GET` or a repeated idempotency key, check for `step.initial`. When present, send `step.initial.request` first and read `step.initial.response` for the expected initial result. Then send `step.request` in the same session. Both exchanges belong to one occurrence.

Treat `exampleRef` as an opaque lookup key. It identifies the digest of the complete `{origin, value}` pair, so two facts with equal values and different origins remain distinct. `acceptancePlanDigest` in manifests and reports covers the entire published plan. The execution revision excludes `data.examples` and step `exampleRef` fields. A change confined to those fields can change the publication digest while leaving the acceptance criteria unchanged.

### 3.2 HTTP Runner & Drift Detection (`@evidence/acceptance/runner` & `.`)

- **`runAcceptanceSuite(options)`**: Tier-ordered concurrent runner (default concurrency `4`, `--bail` ancestor/stage pruning), supporting `gate: 'regression' | 'dod'`, `scope` + `stubMap` contract stubs, `asyncPoll` polling, and HAL navigation.
- **`validateAsOf` / `validateTargetUrl`**: Strict UTC RFC 3339 timestamp validation and credential/query-free HTTP(S) target URL validation.

When the compiler skips a derived check, `suites[].skippedDerivations` in the JSON report records the `rule`, `reason`, and source. Look up `sourceFlowId` under `data.flows`, then find `sourceStepRef` within that flow. Multiple journeys can share a step. A skipped check provides no evidence of a pass. Run `evidence export` again if an older manifest lacks the source flow for a skipped check.

### 3.3 Contract Comparison (`.`)

```ts
import { compareDiffTargets } from '@evidence/acceptance';

const result = await compareDiffTargets({
  base: './baseline-workspace',
  target: './candidate-workspace',
  cwd: process.cwd(),
});
if (result.kind === 'compared') {
  console.log(result.diff.hasBreakingChanges, result.diff.changelog);
} else {
  console.log(result.diagnostics);
}
```

`compareDiffTargets({ base, target, cwd? })` reads workspace roots, saved model directories, or OpenAPI JSON entry files. A workspace resolves to its published contract when present and to its model otherwise. Each model uses its own workspace delivery settings. Supply `cwd` for relative operands.

- `compared` carries the full `diff`, including `hasBreakingChanges`, `changes`, the Markdown `changelog`, and native `details`. Model comparisons include both model digests.
- `invalid-model` carries the model validation `diagnostics`. Input and tool failures reject the promise. `OasdiffError` exposes the comparator's `stdout` and `stderr`.

`evidence diff` prints the changelog or full JSON comparison and exits with code `0` for compatible changes or `1` for breaking changes. For validation failures it prints `{ valid: false, diagnostics }` to stdout and exits with code `1`. Input and tool errors go to stderr with exit code `1`.

Use `compareContracts(baseSnapshot, targetSnapshot, runner?)` for in-memory model API snapshots and `compareOpenApiContracts(base, target, runner?)` for OpenAPI objects. `OasdiffRunner` also accepts a custom executable path and timeout.

## 4. Common Errors & Troubleshooting

| Error / Message                                                 | Typical Cause                                                                                   | How to Fix                                                                                    |
| :-------------------------------------------------------------- | :---------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------- |
| `Invalid generated acceptance suite`                            | Missing `evidence-acceptance.json`, invalid contract shape, or invalid capture ordering         | Regenerate the suite via `pnpm evidence export --tests`                                       |
| `validateAsOf` / `validateTargetUrl` error                      | Non-UTC timestamp, invalid calendar date, or URL with query/fragment/credentials                | Supply a valid UTC timestamp (`2026-03-31T10:00:00Z`) and clean base URL                      |
| `OasdiffError`                                                  | Missing native package, version mismatch or timeout                                             | Reinstall with optional dependencies or set `EVIDENCE_OASDIFF_BIN` to the required executable |
| `API_MODEL_MISMATCH` / `API_DIFF_INPUT_MISMATCH`                | Different model identities or operands that resolve to a model and an OpenAPI contract          | Use matching model IDs and two models or two OpenAPI contracts                                |
| `DriftIssue` (`extraneous_field` / `missing_required`)          | Backend returned undeclared fields, missed required properties, or violated JSON Schema types   | Inspect `DriftIssue.path` and align the backend response serialization                        |
| `--stub-map requires --scope` / `No acceptance steps for scope` | `stubMap` supplied without `scope`, or chosen `scope` contains zero executable acceptance steps | Pass `--scope <id>` and verify the context ID                                                 |

## 5. Development & Verification Commands

Install workspace dependencies, including optional packages, before running the tests:

```sh
pnpm install
pnpm nx build evidence-acceptance
pnpm nx test evidence-acceptance
pnpm nx typecheck evidence-acceptance
pnpm nx lint evidence-acceptance
pnpm nx run evidence-acceptance:export-tests
pnpm nx run evidence-acceptance:diff
```

## Related Reading

- [Module 4: Acceptance Compilation, Diffing & Black-Box Gates](/en/architecture/acceptance-and-gates) — pipeline architecture for compiler tiers, gates, and runners.
- [CI Contract & Acceptance Gates](/en/how-to/ci-gates) — wiring `oasdiff`, `regression`/`dod` gates, and Schemathesis into CI.
- [The Three Independent Gates](/en/concepts/three-gates) — why runtime HTTP black-box acceptance cannot be replaced by static checks or story replay.
