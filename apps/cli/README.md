# Evidence CLI

Model-driven API contracts and black-box HTTP acceptance for `.evidence/` workspaces.

```sh
npm install --global @evidence-modeling/cli@next
evidence --help
evidence --version
```

Requires Node.js 22.22.2 or later. Use the installed CLI from your workspace root. Business CI workflows read the exact published version from `.evidence-cli-version` in the repository root. To run without a global install, use
`npx @evidence-modeling/cli@next --help`.

`evidence test` uses Playwright for HTTP requests only; no browser installation
is needed. `evidence diff` uses `@oasdiff/oasdiff@1.46.0`, which installs its
native binary on macOS, Linux, and Windows (x64 and arm64). If you omitted
optional npm dependencies, reinstall with `--include=optional`. To supply your
own binary, including on other platforms, set `EVIDENCE_OASDIFF_BIN` to an oasdiff
1.46.0 executable; the CLI does not look for oasdiff on `PATH`.

From a directory containing `.evidence/model/`, run `evidence check`, `evidence story` and `evidence export`. The desktop app can save a project from a built-in template. The [example index](https://evidence-modeling.github.io/Evidence/en/guide/examples) links to public models and the full application repositories.

## Edit a project

Use an empty directory for `evidence init --name "My model" --no-github`.
For a project with existing stories, close its editor and save this example as `ops.json` in a disposable copy.

```json
[{ "operator": "update_model_manifest", "input": { "name": "Purchase orders" } }]
```

```sh
digest=$(evidence inspect --digest)
evidence model apply --input ops.json --if-digest "$digest" --json
evidence check
evidence story
evidence export
evidence export --verify --strict
```

Review `persistedRevision` in the receipt. If the digest changed, inspect the
current project before retrying. The desktop includes a matching CLI, so you
can open the same directory there and continue editing. Wait for delivery to
sync before closing the window and verifying again.

## Read the publication

Run `evidence export` and start at `.evidence/INDEX.md`. Give code generators
`.evidence/delivery/release/openapi.json`. Open `.evidence/delivery/docs/index.html`
with its Scalar assets for offline browsing. Find a capability in
`.evidence/delivery/implementation/manifest.json` and open its card and shared
protocol or triage file as needed. In the same directory, `tasks.md` groups work by
responsibility and links to `interactions.md`. Read `plan.json` for stable task IDs,
prerequisites and obligations. Regenerate these files from each revision's sources
before comparing revisions. Keep historical reports separate.

```sh
evidence context "$OPERATION_ID" --audience frontend
evidence export --verify
```

Set `OPERATION_ID` to the operation ID from OpenAPI before running the command. It queries the saved
model and also accepts `full`, `backend` and `testing`. For offline readers,
`.evidence/acceptance/evidence-acceptance.json` stores `AcceptancePlan` with
complete steps under `data.flows` and policy under `data.execution`. The generated
`.evidence/acceptance/README.md` explains how to run mapped cases with the official
Bruno CLI. See [workspace migration](https://evidence-modeling.github.io/Evidence/en/reference/workspace-layout#migrate-an-existing-workspace)
for upgrading existing releases and preserving local edits.

The frontend view identifies caller inputs, role-specific readable results and
next actions. Check the current HAL links before offering an action. Keep UI
tests for each story in your product repository. Service verification depends
on the service task and business prerequisites, independently of frontend work.

## Replay a published scenario

The procurement example enables HTTP replay, MSW and TypeScript. Development targets default to off in new projects. For HTTP alone, set `delivery.development` to `{"mock": ["http"]}` in `.evidence/config.json`.

```sh
evidence export --workspace ./example-commodity-rfp
evidence export --workspace ./example-commodity-rfp --verify
evidence mock --workspace ./example-commodity-rfp --flow direct-order --port 4010
```

Use `http://127.0.0.1:4010` with `X-Evidence-Session: demo` and the step’s `roleRef` as `X-Evidence-Role`. Send `POST /__evidence/reset` with the session header to reset. Keep credentials out of replay. Stop with `Ctrl+C` and point acceptance at an authorized test deployment. Responses marked `X-Evidence-Mock: 1` fail verification.

For the request body, TypeScript and MSW examples, see the [procurement walkthrough](https://evidence-modeling.github.io/Evidence/en/guide/examples#procurement-with-typescript-http-and-msw). Readers of older plans must switch to `data.examples[step.exampleRef]` for steps with a reference and run a full export, even when replay is disabled.

## Rebuild Markdown offline

```sh
evidence render --workspace <dir>
evidence render --workspace <dir> --report <stage>
```

Use the directory containing `.evidence/`. Copy `.evidence/markdown.json` and
all JSON inputs it records from one export, preserving relative paths. The
manifest identifies the export scope and input digests. Story and journey
reports use `.evidence/stories/stories.json`. Rebuilding updates managed Markdown
and navigation blocks, preserving surrounding text. If an input is missing or
mismatched, restore it from the same publication before retrying.

For a saved report, use its basename as the stage, for example `--report dod`.
This renders `.evidence/reports/dod.md` from the same run’s redacted `dod.json`.
Neither mode reads the source model or contacts a test service.

## Check acceptance inputs

`evidence test --target http://127.0.0.1:8080 --json` validates the saved model,
settings, the HTTP plan and the published OpenAPI contract before sending a request.
Review stale files and run `evidence export` explicitly. If inputs change during
preparation, wait for delivery to finish and start a new run. `--allow-drift`
only affects the service response. Inspect `input.executedSide` and
`input.selectionDigest` alongside the business verdict. Check the service for
side effects before retrying an interrupted request.

## Run verification gates

A scoped run or a selection with zero flows can still send an unauthenticated
`HEAD` probe. If `test`, `verify acceptance` or `verify contract-fuzz` detects
`X-Evidence-Mock: 1`, the CLI reports an invalid target and exits nonzero.
Saved reports remain unchanged and belong to previous runs.

```sh
evidence verify contract --baseline-workspace "$BASE_DIR" --require-baseline
evidence verify acceptance --target "$TEST_URL"
evidence verify contract-fuzz --target "$TEST_URL"
```

`verify contract` runs strict model and managed-artifact checks, then compares
published OpenAPI with native oasdiff when a baseline is available. Set `BASE_DIR`
to the checkout of the baseline publication when the comparison is required.
`verify acceptance` requires an explicit target URL for the test deployment.
`verify contract-fuzz` uses that deployment's URL, the workspace's published
OpenAPI, and Schemathesis 4.35.0 (`st` on `PATH`).

Use an authorized test deployment and fresh, isolated data for each HTTP run.
Both acceptance and fuzz testing may change service state.

`verify` saves JSON, Markdown, applicable JUnit XML and SARIF for located static
findings in `.evidence/reports/`. Use `--json` or `--report markdown|junit|sarif`
for a single stdout format. An allowed zero-execution result or pending DoD can
exit `0`. Read the report conclusion and executed count for the business result.

A full export generates the three GitHub Actions workflows by default. Refresh
only the YAML with `evidence export --github-only`. Review the regenerated files
and keep the CI toolchain version aligned with the exporter. See the
[CI gates guide](https://evidence-modeling.github.io/Evidence/en/how-to/ci-gates) for
workflow inputs, permissions, and upgrades.

## Local services

- `evidence app-server --stdio` uses JSON-RPC 2.0 over standard input and output. Precede each UTF-8 JSON message with `Content-Length: <byte count>\r\n\r\n`. Headers are limited to 1 KiB and each message to 4 MiB. Send `initialize` with `{"version":{"major":4,"minor":0}}` within five seconds. Incompatible frames and handshake versions report `PROTOCOL_VERSION_MISMATCH`. Pair Desktop with its bundled CLI. In 4.0, `agent.configure` is removed; the `agent.state` response's `data` has `rootPath`, `phase`, and an optional `error`.
- To receive a large workspace result, include a UUID as `params.transferId`. The server sends ordered `chunk` notifications with that UUID, the session and revision, the chunk count, a zero-based index, the SHA-256 digest, and base64 content. Verify the final result's `transfer` metadata and the digest before using the assembled UTF-8 JSON result. Transfers contain up to 128 chunks.
- Cancel an outstanding request with `$/cancelRequest` and cancel an acknowledged background task with `task.cancel` using its session and task IDs. After a lost connection, reopen the workspace and read its authoritative snapshot before deciding whether to issue another write.
- `evidence mcp --stdio --workspace .` owns a standalone session until EOF. Use `evidence mcp --stdio --bridge` with the authorized desktop endpoint and token to work with the open canvas.
- To use Pi from the terminal, set `EVIDENCE_PI_AGENT_DIR` to the absolute path of the Pi configuration directory and `EVIDENCE_PI_HARNESS_CONFIG` to a JSON object with `providerId`, `modelId`, and optionally `apiKey` and `thinkingLevel`. Run `evidence agent` interactively or `evidence agent exec --prompt "Review the contract"` for one turn. Provider charges can apply.

See the [Evidence documentation](https://evidence-modeling.github.io/Evidence/) and
[issue tracker](https://github.com/evidence-modeling/Evidence/issues).
