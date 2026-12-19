---
title: Integrate CI Contract & Acceptance Gates
description: Export and verify OpenAPI 3.1 and managed GitHub workflows, run Regression/DoD HTTP acceptance gates, scoped stub maps, and Schemathesis fuzzing.
docType: how-to
nxProjects:
  - cli
  - evidence-acceptance
nxTargets:
  - cli:build
  - evidence-acceptance:test
covers:
  - apps/cli/src/commands/export.ts
  - apps/cli/src/commands/test.ts
  - apps/cli/src/commands/diff.ts
  - libs/evidence-delivery-pipeline/src/githubWorkflows.ts
---

# Integrate CI Contract & Acceptance Gates

<script setup>
import DemoFilm from '../../.vitepress/theme/DemoFilm.vue'
</script>

Evidence exports managed GitHub Actions workflows alongside OpenAPI specs and acceptance manifests so static checks, contract compatibility, and post-deploy black-box tests run automatically.

## Step 1: Export and Commit Deliverables

Use the [installed CLI](../guide/installation) to export your business repository (`$MODEL_DIR`). For a source checkout, replace `evidence` with `pnpm evidence`.

```sh
evidence export --workspace "$MODEL_DIR"
```

Review and commit these paths together in your business repository:

- `.evidence/model/` — domain model sources;
- `.evidence/delivery/release/` — the OpenAPI entry, its referenced files, and business topology;
- `.evidence/acceptance/` — compiled HTTP acceptance manifest with Bruno collection and index;
- `.github/workflows/evidence-*.yml` — managed CI workflows (use `--github-only` to refresh workflows alone).

### Managed Contract Gate (`evidence-contract-gate.yml`)

Runs automatically on pushes and pull requests:

1. `evidence check --strict` (static consistency and no pending assumptions);
2. `evidence export --verify --strict` (byte-for-byte parity and no pending assumptions);
3. One pull-request `oasdiff` compatibility check on the published OpenAPI entries, with relative references enabled.

Pending assumptions warn during local development; they do not prevent OpenAPI or Bruno generation. Confirm them in the desktop review or let the main conversation apply the new business choice before running the strict gate.

On the first migration from a bundled release, use `evidence diff` to review the legacy entry against the split entry, or regenerate the baseline in the split layout. The CLI normalizes mixed layouts so reference names do not look like schema changes.

::: tip Pin the Toolchain Version
Set the target repository variable `EVIDENCE_CLI_VERSION` to the exact npm version used to generate the artifacts, not `latest` or a version range. The pinned version must support `--strict` before you upgrade to the new contract gate. Contract and acceptance workflows install that version, cache npm downloads, and skip the framework checkout and build.

With no npm version set, the workflow keeps the source build. An explicit `EVIDENCE_FRAMEWORK_REF` (branch, tag, or commit) always takes precedence over the npm pin. `EVIDENCE_FRAMEWORK_REPOSITORY` selects the source repository and defaults to `JayClock/Evidence`. To upgrade existing workflows, run `evidence export --github-only` and commit the regenerated files.
:::

Compare two workspaces or contract files locally (`pnpm api:setup` is required only for source checkouts):

```sh
evidence diff "$BASE_DIR" "$MODEL_DIR" --format markdown
```

## Step 2: Run Regression and DoD Gates Against a Test Deployment

Deploy your backend to a resettable test environment (`$TEST_URL`) and run both gates against your baseline workspace (`$BASE_DIR`):

```sh
pnpm evidence test --workspace "$MODEL_DIR" --gate regression --baseline-workspace "$BASE_DIR" --target "$TEST_URL"
pnpm evidence test --workspace "$MODEL_DIR" --gate dod --baseline-workspace "$BASE_DIR" --target "$TEST_URL"
```

| Gate                           | Flows Executed                                                                                                                   | Purpose                                                                                          |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| **`regression`**               | Baseline flows carried forward from `$BASE_DIR`.                                                                                 | Protects existing end-to-end journeys against regressions.                                       |
| **`dod` (Definition of Done)** | Runs new or modified flows plus flows tagged `dod`. Within each tier, changes run ahead of unchanged flows when ancestry allows. | Checks that the deployment meets the new requirements. Pending items stay visible in the report. |

Both gates first compare the full current export with the saved model. With a baseline, regression uses the baseline assertions, contract and stubs. DoD executes the current selection. Both use the configured test target. Provide explicit stub URLs when the executing side has no contract for a required dependency.

Handle preparation errors before inspecting the business verdict. No health probe or HTTP step runs on these errors, and existing reports remain untouched.

- `ACCEPTANCE_INPUT_STALE` means the manifest or published contract is missing or out of date. Review the changes and run `pnpm evidence export --workspace "$MODEL_DIR"` explicitly.
- `ACCEPTANCE_INPUT_CHANGED` means an input changed during preparation. Wait for saving and delivery to finish before starting a new task.
- `ACCEPTANCE_INPUT_INVALID` means an input cannot be validated. Check settings, role profiles, the manifest, local references and stub dependencies.

Once HTTP has started, check the service for side effects before retrying a timeout or disconnect. Replaying events never repeats a request.

> [!WARNING]
> Omitting `--baseline-workspace` switches both gates to tag-based selection (`regression` / `dod` tags on stories). Reset your test ledger between flows that reuse the same initial document IDs.

The generated `evidence-acceptance.yml` supports manual dispatch and reuse from a deployment workflow. Pass `target_url` and optional `scope`, `stub_map`, `gate`, `tier`, `bail`, `baseline_ref`, and `concurrency`. Set `bail` to `true` or `false` to override the manifest's stage policies.

Set the repository variable `EVIDENCE_ACCEPTANCE_TARGET_URL` to run the PR gate against a test deployment. It runs smoke with `--bail` and then runs DoD against the PR base. A full run against the aggregate deployment completes all authored tiers before running the derived tier and then calls `evidence-contract-fuzz.yml`. A single-tier run limits the HTTP suite to that tier, with a smoke prerequisite for DoD.

## Step 3: Per-Service Testing, Stub Maps, and Reports

- **Targeted Scope (`--scope` + `--stub-map`)**:
  Test one business context against `--target`, mapping dependency context IDs to HTTP stub URLs in JSON:
  ```json
  {
    "85fe38d7-592d-58c1-b742-015d970fd273": "http://127.0.0.1:8081"
  }
  ```
  ```sh
  pnpm evidence test --workspace "$MODEL_DIR" --scope 3cfa87d0-ea5c-5e09-8f99-f72ccd3f5bc6 --stub-map ./stubs.json --target "$TEST_URL"
  ```
- **Relaxation Flags**: By default, response contract drift (status, media type, headers, or body schema) fails the gate. Pass `--allow-drift` to report drift as warnings, or `--allow-pending` (DoD only) to report unfinished flows as pending without turning execution errors green.
- **Auth Profiles**: For Bearer/API Key endpoints or strict ownership checks, provide `primary` and `foreign` subject credentials via the `EVIDENCE_ACCEPTANCE_AUTH_PROFILES` secret or `--auth-profiles /path/to/local.json`. Never commit credentials or pass them as command-line literals.
- **Reports**: Pass `--report junit` for CI-ready XML on stdout, or `--write-reports` to save JSON, Markdown, and JUnit XML under `.evidence/reports/`.

From a source checkout, run `pnpm example:order-evolution:accept` for both gates or `pnpm example:freight-dispatch:accept-scoped` for the custom HTTP stub. See the [engineering workflows](/en/guide/examples#engineering-workflows).

## OpenAPI contract fuzzing

Run Schemathesis directly against an authorized test deployment and the published OpenAPI contract.

```sh
uvx schemathesis run "$MODEL_DIR/.evidence/delivery/release/openapi.json" --url "$TEST_URL" --mode negative --seed 42
```

Use the single OpenAPI entry; `--mode all` also includes valid inputs. The managed `evidence-contract-fuzz.yml` uses `schemathesis/action@v3`, takes `target_url` and optional `max_examples`, `seed`, and `mode`, and uploads JSON and JUnit reports. Set `EVIDENCE_FUZZ_AUTH_HEADER` to `Authorization: Bearer …` for an authenticated deployment.

## Bridging Frontend & Backend Coding: From OpenAPI 3.1 to the E2E Repair Loop

Evidence intentionally does not write application code; instead, it connects parallel client/server development and backend verification into a single automated pipeline:

1. **Shared Types & Mock Starting Points**: `.evidence/delivery/release/openapi.json` is a **standard OpenAPI 3.1 specification with zero `x-evidence-*` extensions**, pre-populated with story-derived request and read-only response examples. Until native generators on the [Roadmap](https://github.com/JayClock/Evidence/blob/main/ROADMAP.md) land, teams can plug `openapi.json` straight into standard OpenAPI ecosystem tools such as `openapi-typescript`, `orval`, Prism, or MSW to derive frontend/backend types and mock servers—unblocking UI work before backend persistence exists.
2. **Hurl-Inspired Black-Box HTTP E2E Pipeline**: `.evidence/acceptance/evidence-acceptance.json` (paired with the generated Bruno `.bru` collection and endpoint slice index) compiles domain stories into a repeatable HTTP pipeline. Sharing the declarative spirit of tools like Hurl, `evidence test` adds dynamic `Location` and HAL hypermedia link following, async `ev:result` polling, `readOnly` override rejections (`422` / `409`), and response schema drift checks. For incremental slice-based local coding, see [Driving AI Coding with Evidence](./ai-coding-workflow).

<span id="walkthrough-·-sync-check-overdue-payment-rejection"></span>

## Test the purchase contract endpoint

<DemoFilm scene="http-acceptance" title="Can a buyer override the calculated total?">
  In the procurement example, test against the built-in stub first, then switch to the local reference service. Direct signing returns 201 and 4,500 minor units. Supplying the read-only total returns 422 with a pointer to /total_amount_minor.
</DemoFilm>

The recording checks two requests against the local service. Keep the target, status, error pointer and executed assertions for each request separate from the stub results.
