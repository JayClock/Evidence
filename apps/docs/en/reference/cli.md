---
title: Evidence CLI Commands & Flags
description: Evidence CLI reference for modeling, story simulation, delivery, HTTP testing and local AI services.
docType: reference
nxProjects:
  - cli
nxTargets:
  - cli:build
  - cli:test
covers:
  - apps/cli/src/router.ts
  - apps/cli/src/commands/*.ts
---

# Evidence CLI Commands & Flags

After [installing the CLI from npm](../guide/installation), run `evidence --help` and `evidence --version`. To use a built CLI from the Evidence source root, substitute `pnpm evidence` and pass `--workspace` explicitly.

Examples use an installed CLI. Run each command from the workspace root or pass `--workspace` with the directory that contains `.evidence/`. Use `evidence inspect --json` to find context IDs and `evidence story` to see available flows. Commands using procurement or membership IDs assume the corresponding model from the [example index](../guide/examples).

## Global Options

- `--workspace <dir>`: Target project root containing `.evidence/` (defaults to auto-discovery from current working directory).
- `--help` / `help`: Display command usage and options.
- `--version`: Print the installed CLI version as `evidence/<version>`.

> [!NOTE]
> Commands exit `0` on success and `1` on error or a blocking gate result. `test` and `verify` follow the verification policy, so permitted zero execution or pending DoD can also exit `0`. Read the report for the acceptance verdict.

## Command Summary

| Command                | Key Options                                                             | Purpose                                                                                         |
| ---------------------- | ----------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `init`                 | `--name <name>`, `--no-github`                                          | Initialize `.evidence/` in an existing directory (fails if already initialized).                |
| `check`                | `--scope <id>` (repeatable), `--json`, `--strict`                       | Run in-memory static model consistency and scoped responsibility checks.                        |
| `story`                | `--flow <id>`, `--format markdown\|json\|text`, `--export`, `--compact` | Project declared stories, narration, and `plays_role` metadata offline.                         |
| `test`                 | See [`test`](#test)                                                     | Execute the published acceptance plan against `--target`.                                       |
| `verify <stage>`       | See [`verify`](#verify)                                                 | Run formal verification and write applicable reports.                                           |
| `export`               | See [`export`](#export)                                                 | Generate or byte-verify the published contract, offline reference, cards and acceptance assets. |
| `mock`                 | `--flow <id>`, `--port <number>`                                        | [Replay one published flow](#mock) on the loopback interface.                                   |
| `render`               | See [`render`](#render)                                                 | Rebuild Markdown offline from publication JSON or a single report JSON file.                    |
| `context <capability>` | See [`context`](#context)                                               | Query one capability against the saved model.                                                   |
| `impact`               | `--baseline-workspace <dir>`                                            | Compare implementation and regression scope across saved models.                                |
| `diff <base> <target>` | `--format markdown\|json`                                               | Compare two workspaces or OpenAPI specs using pinned `oasdiff`.                                 |
| `compile`              | `--compact`                                                             | Check and write `.evidence/derived/model.json`.                                                 |
| `inspect`              | `--json` / `--digest`                                                   | Print model name and entity, relationship, and rule counts.                                     |
| `lineage`              | `--compact`                                                             | Write `.evidence/derived/lineage.json` attribute provenance report.                             |
| `model apply`          | `--input <file>` `--if-digest <sha>` `--json`                           | Apply a single operator or a JSON batch and print receipts.                                     |
| `assumption resolve`   | `--input <file>` `--if-digest <sha>` `--json`                           | Record decisions about pending assumptions.                                                     |
| `journey run`          | `--flow <id>`                                                           | Run an authored journey from saved data.                                                        |
| `story simulate`       | `--flow <id>` `--step <ref>` [`--trigger <id>`]                         | Preview a change without saving.                                                                |
| `agent` / `agent exec` | `--prompt <text>`                                                       | Chat interactively with Pi or run one prompt.                                                   |
| `mcp`                  | `--stdio` and either `--workspace <dir>` or `--bridge`                  | Serve tools independently or connect to an authorized editor.                                   |
| `app-server`           | `--stdio`                                                               | Serve app-server protocol 4.0 with Content-Length framed JSON-RPC over local pipes.             |

## Editing a saved workspace

The desktop ships its own CLI. It needs no global CLI or system Node installation. Close the editor for this project before running a separate writer. Read commands see saved data. If a digest changes, inspect the current model before deciding whether to reapply an edit.

Try the following in a disposable copy of an existing project. Save this array as `ops.json`.

```json
[{ "operator": "update_model_manifest", "input": { "name": "终端起草的采购订单" } }]
```

```sh
digest=$(evidence inspect --digest)
evidence model apply --input ops.json --if-digest "$digest" --json
evidence check
evidence story
evidence export
evidence export --verify --strict
```

Use `persistedRevision` to confirm a save. Batch steps can use `model.undo`, `model.redo`, `checkpoint.create` and `checkpoint.restore` as their `method`. Checkpoints have a `name` local to the batch. To confirm a real pending assumption, pass a file like `{"resolutions":[{"id":"replace-with-id","action":"confirm"}]}` to `assumption resolve --input`.

## Running Pi from the terminal

Set `EVIDENCE_PI_AGENT_DIR` to the absolute path of the Pi configuration directory and `EVIDENCE_PI_HARNESS_CONFIG` to a JSON object with `providerId`, `modelId`, and optionally `apiKey` and `thinkingLevel`. Keep credentials out of committed files. Run `evidence agent` to chat, or `evidence agent exec --prompt "Review the contract"` for one turn. Provider charges can apply. See [MCP registration and migration](../how-to/ai-and-mcp) for connecting external clients.

## App-server protocol

App-server clients must send `{"version":{"major":4,"minor":0}}` to `initialize`. Configure the Pi model outside app-server: `agent.configure` was removed, and the `agent.state` response's `data` has `rootPath`, `phase`, and an optional `error`. The phases are `unconfigured`, `warming`, `ready`, and `error`. Use the CLI bundled with the desktop build rather than mixing versions.

---

## `check`

```sh
evidence check --scope "$CONTEXT_ID"
```

- `--scope <id>`: Repeatable Context UUID specifying the boundary that must pass full responsibility closure checks.
- `--json`: Print a machine-readable report including `modelDigest`, rules, and diagnostics.
- `--strict`: Also require no pending business assumptions anywhere in the workspace, even with `--scope`. By default, pending assumptions only warn. JSON reports include `pendingAssumptions`.

---

## `story`

```sh
evidence story --workspace ./video-vip-membership --flow purchase-and-activate
evidence story --export
```

- `--flow <id>`: Filter by exact story ID.
- `--format <type>`: Output format (`markdown` default, `json`, or `text`).
- `--export`: Write rendered story files into `.evidence/stories/`.
- `--compact`: Emit single-line JSON when `--format json` is selected.

---

### Read scenarios and removal review

Run `evidence story sync-reads` to refresh generated scenarios and preserve `authored` stories in `.evidence/model/read-stories/`.

If `API_CONTRACT_STORY_REMOVED` blocks export, run `evidence diff --review-removals` in the workspace. Review each method and path, then use `evidence export --confirm-removal <digest>` to retire them or `evidence export --deprecate-removed <ISO-date>` to retain deprecated operations with `Deprecation` and `Sunset` headers. HAL omits those actions.

## `context`

Query the saved model before or after export. The positional argument is an operation ID or slice key. Use `--flow <id>` to look up an occurrence ID within a flow, or `--obligation` to look up a full obligation ID. Use one selector per invocation. Output is JSON.

```sh
evidence context signContractCommodityOrder --audience frontend
evidence context 'order-from-quotation#sign' --flow order-from-quotation --audience testing
```

The default `full` view returns the complete card and associated tasks. `frontend` returns integration tasks, field ownership, results the current role can read and possible next actions. `backend` returns service tasks, calculations and HTTP obligations. `testing` returns occurrences, HTTP obligations and business gaps. Views share the same `selection` and `verificationDigest`. Use `omitted` to see which fields were left out and follow the `full` query for more detail. An `uncompiled` result preserves the step and its reason. The desktop Delivery Center and MCP `get_implementation_context` tool query their captured revisions. For offline handoff, follow `tasks.md` from `.evidence/INDEX.md`. Action availability depends on the current HAL representation.

## `impact`

Run this example from the order evolution repository root. [Order evolution README](https://github.com/evidence-modeling/example-order-evolution#readme)

```sh
evidence impact --workspace ./v2 --baseline-workspace ./v1
```

Build both manifests in memory from the saved models and settings. This reads no exported cards, writes no files and sends no HTTP requests. The JSON result lists additions, removals and semantic changes in `direct`, downstream capabilities in `dependents`, and changes to verification inputs in `verificationChanged`. Use `affectedTaskIds` for affected delivery work. `regressionCandidates` includes prerequisites for retesting. `byteChanged` and `assetBytesChanged` compare regenerated outputs. Use `export --verify` to check files on disk. Omitting the baseline or comparing different model IDs returns `unknown` and exits with `1`.

## `export`

The CLI reads delivery and acceptance defaults from the [shared workspace settings](workspace-layout.md#shared-settings). Run `evidence export --verify` to check artifacts against the saved configuration. Explicit flags take priority. `init --no-github` records `delivery.githubWorkflows: false`.

```sh
evidence export
evidence export --verify
```

| Flag                                         | Effect                                                                                                                                                                              |
| -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--verify`                                   | Read-only byte comparison against committed deliverables; exits `1` on missing, stale, or modified files.                                                                           |
| `--strict`                                   | Use with `--verify` to also require no pending business assumptions. Lists pending IDs, impacts and stories and exits `1`.                                                          |
| `--openapi` / `--tests`                      | Select the release or acceptance scope. By default export both.                                                                                                                     |
| `--agents-md` / `--no-agents-md`             | Enable or skip synchronizing and verifying the Evidence sections in root agent files (enabled by default).                                                                          |
| `--github` / `--no-github` / `--github-only` | Enable or skip managed workflows. Use `--github-only` to generate or verify workflows alone.                                                                                        |
| `--watch`                                    | Continuously sync the single OpenAPI contract and all acceptance artifacts using workspace settings; cannot combine with output selections, configuration overrides, or `--verify`. |

A full export publishes the self-contained OpenAPI contract, offline Scalar reference, the HTTP acceptance plan, the Bruno collection, capability cards, and three managed GitHub Actions workflows. `--tests` includes implementation and acceptance assets. Under `delivery/implementation/`, it writes `plan.json`, `tasks.md`, and `interactions.md`. Under `acceptance/`, it writes the HTTP plan, Bruno collection and mapping. `--openapi` publishes the release, story reports and Scalar reference and skips implementation and acceptance assets. `--verify` checks the selected scope by bytes and fails on missing files. Export, watch, and static verification only work with local files. See [workspace layout and migration](./workspace-layout) and start at `.evidence/INDEX.md`.

The export creates `AGENTS.md` if needed and syncs `CLAUDE.md` only when it already exists. `--verify` compares only the managed sections in these files; it still checks all of `.evidence/INDEX.md` with `--no-agents-md`.

---

A full export also updates [selected development outputs](./workspace-layout#optional-development-outputs). `--openapi` updates selected types with the contract. `--tests` leaves types alone. Neither partial scope rebuilds mock scenarios. A change to their inputs invalidates the old scenarios until a full export. `--github-only` leaves development files untouched.

## `mock`

```sh
evidence mock --flow direct-order --port 4010
```

Select `http` in `delivery.development.mock` and run a full export first. `--flow` is required. The service binds to `127.0.0.1` on port `4010` by default. Choose `--port 0` for a free port. Stop with `Ctrl+C`. Startup checks the manifest and the published contract, plan and scenarios. For missing or stale files, run `evidence export` again. If the flow is unsupported, inspect `data.unsupported` in `mock/scenarios.json` for the step and reason.

Use synthetic data only. Omit credentials, tokens and cookies. HTTP requires `X-Evidence-Session` (1–128 ASCII letters, digits, `.`, `_` or `-`). MSW defaults to the factory session. Send `X-Evidence-Role` for the step’s `roleRef`, omitting it on anonymous steps. `X-Evidence-Actor` selects an actor slot and defaults to `primary`. Bind each scenario idempotency key to a distinct nonempty key within the session and reuse it where the scenario repeats it. To start over, send `POST /__evidence/reset` with the session header.

If a step includes `initial`, replay `initial.request` immediately before `request` in the same session. This supplies the first exchange for a conditional read or an idempotent retry.

Replay matches the current step’s method, path, query, required headers and structured body with its recorded identity and clock. Unmatched requests to the mock API fail locally without advancing state or contacting a backend. Only declared rejections return modeled business errors. See the [HTTP and MSW walkthrough](../guide/examples#procurement-with-typescript-http-and-msw).

## `render`

```sh
evidence render --workspace <dir>
evidence render --workspace <dir> --report <stage>
```

Use the directory containing `.evidence/`. To rebuild in an empty directory, copy `.evidence/markdown.json` and all JSON inputs it lists from the same export, preserving their relative paths. The manifest records the export scope and input digests. Full, `--tests` and `--openapi` exports each supply the inputs for their own scope.

By default the command rebuilds the publication’s Markdown, including the index and managed navigation blocks. Stories and journeys come from `.evidence/stories/stories.json`. Task and interaction guides use the plan, cards and shared contracts. Bruno handoff notes use the HTTP plan and mapping. With the same version, language and configuration, output matches the export byte for byte. If an input is missing, has the wrong digest or references another publication, restore the reported path from the same export. Checks run before writes. Text outside managed blocks is preserved.

`--report` rebuilds a single report. Use the existing filename without its extension as the stage. For example, `evidence render --workspace . --report dod` writes `dod.md` from the redacted `.evidence/reports/dod.json` saved by that run. It sends no requests and produces no new verdict.

Neither mode reads or edits the source model or runs CEL. Use `export` to publish changed rules and `export --verify` to compare a publication with the saved model.

---

## `test`

A scoped or empty selection can still send an unauthenticated `HEAD` probe. When `test`, `verify acceptance` or `verify contract-fuzz` detects a response marked `X-Evidence-Mock: 1`, it reports an invalid target and exits nonzero without replacing saved reports.

Acceptance uses HTTP requests only and does not require Playwright browsers.

Before the first request the CLI [checks the complete inputs](../how-to/ci-gates). `--allow-drift` only relaxes response checks. With `export --tests` and an absent or empty release directory, the report records `manifest` validation. A partial release fails validation.

The JSON report’s `input` includes `current`, an optional `baseline`, `executedSide` and `selectionDigest`. Each side identifies the model, configuration and acceptance plan by SHA-256 digest. The `published` mode also includes a contract digest. Older reports without `input` have no recorded identity. A permitted empty selection runs zero flows, records the reason, and reports `passed: false`.

```sh
TEST_URL=http://127.0.0.1:8080
evidence test --target "$TEST_URL" --verbose
```

| Flag                                     | Effect                                                                                                                                                  |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--target <url>`                         | Base URL of the running backend under test (defaults to `acceptance.targetHost` in workspace settings when omitted).                                    |
| `--auth-profiles <json-or-file>`         | Role credentials by subject slot (`primary` / `foreign`); prefer a local JSON file or `EVIDENCE_ACCEPTANCE_AUTH_PROFILES`.                              |
| `--as-of <utc>`                          | Override request clock header (`x-evidence-asof`); compiled expectations still come from the story. Only trusted test servers should honor this header. |
| `--timeout <ms>`                         | Per-request timeout in milliseconds. Reads `acceptance.timeoutMs` (built-in default `5000`).                                                            |
| `--concurrency <n>`                      | Max concurrent flows. Reads `acceptance.concurrency` (built-in default `4`). Steps within a flow run in sequence.                                       |
| `--filter <pattern>`                     | Substring or glob matching whole flows (includes inherited prefix steps for branches).                                                                  |
| `--tag <label>`                          | Repeatable tag filter; flows must match all specified tags.                                                                                             |
| `--tier <tier>`                          | Repeatable acceptance tier filter (`smoke`, `happy`, `rule_counterexample`, `derived_negative`).                                                        |
| `--rule <rule>`                          | Repeatable derivation rule filter (for example `input.forbidden_field`, `state.deadline_expired`).                                                      |
| `--bail` / `--no-bail`                   | Override whether a failed stage stops later stages.                                                                                                     |
| `--gate <gate>`                          | Run `regression` or `dod` acceptance gate.                                                                                                              |
| `--baseline-workspace <dir>`             | Baseline workspace used with `--gate` to diff flow fingerprints; falls back to story tags when omitted.                                                 |
| `--scope <id>`                           | Test one business context against `--target`.                                                                                                           |
| `--stub-map <json-or-file>`              | Map dependency context IDs to HTTP stub URLs via inline JSON or a file.                                                                                 |
| `--allow-drift` / `--no-allow-drift`     | Report response schema drift without failing the gate.                                                                                                  |
| `--allow-pending` / `--no-allow-pending` | `dod` gate only: allow qualifying unfinished flows to report `pending`; execution errors and strict drift still fail.                                   |
| `--verbose` / `--json`                   | Print detailed step diagnostics or machine-readable JSON output.                                                                                        |
| `--report <format>`                      | Stdout report format: `markdown` or `junit` (mutually exclusive with `--json`).                                                                         |
| `--write-reports`                        | Write JSON, Markdown, and JUnit XML reports into `.evidence/reports/`.                                                                                  |

---

## `verify`

```sh
evidence verify contract --workspace "$MODEL_DIR" --baseline-workspace "$BASE_DIR" --require-baseline
evidence verify acceptance --workspace "$MODEL_DIR" --target "$TEST_URL"
evidence verify contract-fuzz --workspace "$MODEL_DIR" --target "$TEST_URL"
```

- `contract` runs strict model checks, verifies managed artifacts, and runs native `oasdiff` when a valid baseline is supplied. `--require-baseline` requires a published baseline. Use `--agents-md` or `--no-agents-md` to match the export's agent entry setting.
- `acceptance` requires an explicit `--target` and supports the `test` selection, baseline, credential, and execution options. Use `--baseline-workspace` with `--gate dod` or `--gate regression`. The CLI handles applicable prerequisites for smoke and derived stages. For detailed terminal diagnostics in local development, use `test --verbose`.
- `contract-fuzz` requires an explicit `--target`, a published self-contained OpenAPI contract, and the Schemathesis 4.35.0 `st` executable on `PATH`. It accepts `--mode negative|all` (default `negative`), `--max-examples <n>` (default 25 per operation), and `--seed <n>`. Set `EVIDENCE_FUZZ_AUTH_HEADER` to the full Authorization header for authenticated requests.

When a command produces a verification result, it writes `.evidence/reports/<stage>.json` and `.md`, plus `.xml` (JUnit) and `.sarif` (located static findings) where applicable. Acceptance gates use `dod` or `regression` as the report basename. `--write-reports` is still accepted. Stdout shows human-readable details by default. `--json` and `--report <markdown|junit|sarif>` are mutually exclusive. Every format uses the same conclusion. Under `validation.data`, check `conclusion`, `coverage.executed`, and `disposition.allowContinue` to distinguish an actual pass, permitted zero execution, pending DoD, or a blocking result. See the [CI gates guide](../how-to/ci-gates).

---

## `diff`

```sh
evidence diff ./baseline-workspace ./target-workspace --format markdown
```

The CLI and source checkout both use the native `oasdiff` installed by `@oasdiff/oasdiff` on supported platforms. You can override the executable with `EVIDENCE_OASDIFF_BIN` if it matches the version required by the CLI.

- Compares two workspace directories or two OpenAPI JSON files.
- `--format json|markdown`: Output format (default `markdown`).
- A workspace resolves to its published `openapi.json` when present, otherwise to its model. Re-export older split baselines from their saved model in a separate workspace before comparison.
