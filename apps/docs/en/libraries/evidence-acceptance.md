---
title: evidence-acceptance Library
description: Compilation of domain stories and five deterministic negative suites, concurrent black-box HTTP execution with JSON Schema drift detection, native oasdiff comparison, and Schemathesis fuzzing.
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
  - libs/evidence-acceptance/src/commands.ts
  - libs/evidence-acceptance/src/runner/index.ts
  - libs/evidence-acceptance/src/projection.ts
  - libs/evidence-acceptance/src/fuzz/index.ts
---

# `evidence-acceptance` Library

`@evidence-poc/evidence-acceptance` is the black-box acceptance orchestration and contract evolution library of Evidence Framework (`layer:orchestration`, `platform:node`, `surface:browser-safe`, `scope:acceptance`). It compiles domain models and OpenAPI 3.1 projections into **v14 HTTP acceptance manifests and optional Bruno debugging collections, a concurrent HTTP runner (with Regression/DoD gates and scoped contract stubs), native `oasdiff 1.38.0` compatibility diffing, and optional Schemathesis fuzzing**.

- **Subpath Architecture**: The root `.` entrypoint re-exports compiler, renderer, runner, and diff APIs; `./projection` isolates browser-safe compilation (zero disk I/O or subprocesses); `./runner` owns HTTP execution; `./commands` exposes typed `runDiff` and `runFuzz` CLI handlers; `./fuzz` provides Schemathesis runners and local OpenAPI fuzz stubs.
- **Source**: [`libs/evidence-acceptance`](https://github.com/JayClock/Evidence/tree/main/libs/evidence-acceptance) · public exports live at `.`, `./commands`, `./runner`, `./fuzz`, and `./projection`.

### Explicit Non-Goals

To preserve its role as an external black-box test suite, this package **deliberately excludes**:

- **Mutating domain model ASTs**: Only consumes validated `DomainModelDocument` inputs; never modifies `.evidence/model/`.
- **Built-in production backend or database mocks**: `./runner` provisions local HTTP contract stubs only for external prerequisite contexts in `--scope` mode; the system under test runs separately.
- **Implicit tool downloads or fallback diffs**: Native diffing requires running `pnpm api:setup` for pinned `oasdiff 1.38.0`, and OpenAPI fuzzing (`./fuzz`) is opt-in via `pnpm fuzz:setup`.

## 1. Minimal Runnable Loop

The self-contained example below compiles and renders deliverables (`compileAcceptanceBaseline` / `renderDeliverables`), validates a clock via `validateAsOf` and loads the generated suite with `readAcceptanceSuite`, then runs HTTP acceptance or compares OpenAPI contracts:

```ts
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { OasdiffRunner, compileAcceptanceBaseline, compareOpenApiContracts, readAcceptanceSuite, renderDeliverables, runAcceptanceSuite, validateAsOf } from '@evidence-poc/evidence-acceptance';
import { createPaymentStory, createProcurementModel } from '@evidence-poc/evidence-model-core/testing';

async function compileAndVerifyAcceptance() {
  const model = createProcurementModel();
  model.stories.push(createPaymentStory());

  // 1) Validate delivery and compile baseline (authored flows + 5 derived negative rules)
  const baseline = await compileAcceptanceBaseline(model);
  console.log('Compiled flows:', baseline.flows.length);

  // 2) Render OpenAPI release files, v14 manifest (evidence-acceptance.json), and Bruno files
  const deliverables = await renderDeliverables(model, {
    openapi: true,
    tests: true,
    bruno: true,
  });

  // 3) Materialize suite to a directory and validate manifest + UTC business clock
  const dir = mkdtempSync(path.join(tmpdir(), 'evidence-accept-demo-'));
  try {
    for (const [relPath, content] of Object.entries(deliverables.files)) {
      const target = path.join(dir, relPath);
      mkdirSync(path.dirname(target), { recursive: true });
      writeFileSync(target, content, 'utf8');
    }

    const suite = await readAcceptanceSuite(dir);
    const clock = validateAsOf('2026-01-01T00:00:00Z');
    console.log('Loaded suite flows:', suite.flows.length, 'Validated clock:', clock);

    // 4) Run black-box HTTP acceptance when a target deployment URL is available
    if (process.env['TEST_TARGET_URL']) {
      const report = await runAcceptanceSuite({
        suitePath: dir,
        targetUrl: process.env['TEST_TARGET_URL'],
        asOf: clock,
        concurrency: 4,
      });
      console.log('Acceptance passed:', report.passed, 'Tiers:', report.tiers);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }

  // 5) Optional: compare OpenAPI 3.1 contracts after running pnpm api:setup
  if (process.env['EVIDENCE_OASDIFF_BIN']) {
    const openapi = JSON.parse(deliverables.releaseFiles['openapi.json']!) as Record<string, unknown>;
    const diff = await compareOpenApiContracts(openapi, openapi, new OasdiffRunner());
    console.log('Breaking changes:', diff.hasBreakingChanges); // => false
  }
}

void compileAndVerifyAcceptance();
```

> **Strict Drift Gate**: `runAcceptanceSuite` defaults to `strictDrift: true`, checking every response payload against JSON Schema 2020-12 via `inspectPayloadDrift`. Missing required properties, type mismatches, or extraneous fields fail the step even when status codes pass.

## 2. Common Pitfalls (Do / Don't)

| Topic                           | Do                                                                                                                | Don't                                                                             | Guard / Error                              |
| :------------------------------ | :---------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------- | :----------------------------------------- |
| **Keep artifacts synchronized** | Re-run `renderDeliverables` (or `evidence export --verify`) after every model change                              | Hand-edit `evidence-acceptance.json` or ship stale test suites                    | `evidence export --verify` mismatch        |
| **Validate strict UTC `asOf`**  | Validate story/override clocks with `validateAsOf` (strict UTC RFC 3339)                                          | Omit `asOf` to depend on host timezone or pass impossible dates like `2026-02-30` | `validateAsOf` error                       |
| **Provision pinned `oasdiff`**  | Run `pnpm api:setup` (or set `EVIDENCE_OASDIFF_BIN`) for `oasdiff 1.38.0` before calling `compareContracts`       | Fall back to naive JSON comparison or mix incompatible `oasdiff` versions         | `OasdiffError` (fail-closed version check) |
| **Use targeted subpaths**       | Import `@evidence-poc/evidence-acceptance/projection` in browsers; use `./runner`, `./fuzz`, `./commands` in Node | Import root or `./runner` inside Electron renderer / browser bundles              | ESLint boundary & bundle errors            |
| **Scoped stubbing**             | Always pass `--scope <id>` whenever supplying `stubMap`, and reset target service state between runs              | Supply `stubMap` without `scope` or reuse dirty target state across forked flows  | `--stub-map requires --scope`              |

## 3. Core API Quick Reference

### 3.1 Browser-Safe Compiler (`@evidence-poc/evidence-acceptance/projection`)

- **`projectAcceptanceTests(model, routes?, storyId?, contract?, options?)`**: Expands `forkedFrom` story prefixes, computes `networkCoverage`, and derives the five negative test categories into `AcceptanceProjection`.
- **Constants & Types**: `acceptanceTiers` (`smoke`, `happy`, `authored_negative`, `derived_negative`), `negativeDerivationRules` (`auth.forbidden_role`, `input.missing_required`, `input.forbidden_field`, `state.duplicate_singleton`, `state.breach_not_open`), `AcceptanceFlow`, `AcceptanceStep`, `DomainSeed`, `NetworkCoverage`.

### 3.2 Suite Rendering & IO (`@evidence-poc/evidence-acceptance`)

- **`compileAcceptanceBaseline(model, hypermediaFormat?, selection?)`**: Runs `buildDelivery` + `assertOpenApiContract` before projecting the acceptance baseline for `regression` / `dod` gates.
- **`renderDeliverables(model, options)`**: Atomically compiles both `releaseFiles` (OpenAPI 3.1 deliverables) and `files` (v14 manifest + optional Bruno `.bru` collection), aborting on any error diagnostic.
- **`renderAcceptanceSuite` / `renderGithubWorkflows` / `readAcceptanceSuite` / `suiteManifest`**: Canonical v14 serialization (`evidence-acceptance.json`), managed `.github/workflows/evidence-*.yml` generation, and manifest validation.

### 3.3 HTTP Runner & Drift Detection (`@evidence-poc/evidence-acceptance/runner` & `.`)

- **`runAcceptanceSuite(options)`**: Tier-ordered concurrent runner (default concurrency `4`, `--bail` ancestor/stage pruning), supporting `gate: 'regression' | 'dod'`, `scope` + `stubMap` contract stubs, `asyncPoll` polling, and HAL / HAL-FORMS navigation.
- **`validateAsOf` / `validateTargetUrl`**: Strict UTC RFC 3339 timestamp validation and credential/query-free HTTP(S) target URL validation.
- **`inspectPayloadDrift(schema, payload)`**: AJV 2020-12 validator emitting structured `DriftReport` findings (`extraneous_field`, `missing_required`, `type_mismatch`, `schema_mismatch`).

### 3.4 Contract Diffing, Commands & OpenAPI Fuzzing (`.`, `./commands`, `./fuzz`)

- **Diffing (`.`)**: `compareContracts(baseSnapshot, targetSnapshot, runner?)` (checks matching `modelId`, clean diagnostics, and hypermedia media type changes), `compareOpenApiContracts(base, target, runner?)`, `OasdiffRunner`, `OasdiffError`, `OASDIFF_VERSION` (`'1.38.0'`).
- **CLI Handlers (`@evidence-poc/evidence-acceptance/commands`)**: `runDiff` (returns exit code `0` compatible / `1` breaking / `2` invalid input or tool error), `runFuzz`, `SchemathesisRunner`, `SCHEMATHESIS_VERSION`.
- **Fuzzing (`@evidence-poc/evidence-acceptance/fuzz`)**: `runFuzz`, `startLocalFuzzStub`, `SchemathesisRunner`, `SCHEMATHESIS_VERSION`, `FuzzOptions`, `FuzzResult`.

## 4. Common Errors & Troubleshooting

| Error / Message                                                 | Typical Cause                                                                                   | How to Fix                                                                 |
| :-------------------------------------------------------------- | :---------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------- |
| `Invalid generated acceptance suite`                            | Missing `evidence-acceptance.json`, wrong schema version, or invalid capture ordering           | Regenerate the suite via `pnpm evidence export --tests`                    |
| `validateAsOf` / `validateTargetUrl` error                      | Non-UTC timestamp, invalid calendar date, or URL with query/fragment/credentials                | Supply a valid UTC timestamp (`2026-03-31T10:00:00Z`) and clean base URL   |
| `OasdiffError`                                                  | `pnpm api:setup` not run, wrong `oasdiff` version (must be `1.38.0`), or process timeout        | Run `pnpm api:setup` or point `EVIDENCE_OASDIFF_BIN` to `oasdiff 1.38.0`   |
| `API_MODEL_MISMATCH` / `API_SCOPE_MISMATCH`                     | `compareContracts` / `runDiff` given snapshots from different models or mismatched scopes       | Verify both workspaces share `modelId` and use matching `--context` scopes |
| `DriftIssue` (`extraneous_field` / `missing_required`)          | Backend returned undeclared fields, missed required properties, or violated JSON Schema types   | Inspect `DriftIssue.path` and align the backend response serialization     |
| `--stub-map requires --scope` / `No acceptance steps for scope` | `stubMap` supplied without `scope`, or chosen `scope` contains zero executable acceptance steps | Pass `--scope <id>` and verify the context or deployment unit ID           |

## 5. Development & Verification Commands

Provision the pinned native `oasdiff` binary before running full tests:

```sh
pnpm api:setup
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
