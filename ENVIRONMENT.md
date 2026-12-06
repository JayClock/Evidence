# Environment

Use Node.js 22 and pnpm. `pnpm install` installs the workspace dependencies. Run `pnpm api:setup`
separately to provision the pinned native `oasdiff` used by API compatibility
checks and their tests. The prebuilt binary needs neither a Go toolchain nor Docker.

```bash
pnpm install
pnpm api:setup
npx nx run-many -t test typecheck lint
npx nx start desktop
```

## What runs where

| Concern                                                      | Lives in                                   | Runs in                                 |
| ------------------------------------------------------------ | ------------------------------------------ | --------------------------------------- |
| model parsing, CEL example oracle, scope, static FM report   | `libs/evidence-model-core/src/validation/` | process                                 |
| compiled snapshot and lineage projection                     | `libs/evidence-model-core/src/derive/`     | process                                 |
| ACP client and built-in Pi harness                          | `libs/evidence-agent`                      | Electron main and stdio subprocess     |
| modeling tools and local bridge                            | `libs/evidence-mcp`                        | Electron main and stdio subprocess     |
| shared guarded model mutation tools                  | `libs/evidence-tools`                      | universal                               |
| API contract projection, OpenAPI, HTTP journeys              | `libs/evidence-api`                        | process + browser-safe delivery entry   |
| acceptance generation, HTTP gates, native compatibility diff | `libs/evidence-acceptance`                 | process + browser-safe projection entry |
| interview and modeling prompts                               | `libs/evidence-agent/src/prompts/`         | prompt layer                            |

There is no skill tree. The agent's instructions are code, and the data they
used to point at belongs to the library that consumes it:

| What the agent or a generator needs | Where it lives                                                |
| ----------------------------------- | ------------------------------------------------------------- |
| the prompt the session starts with  | `libs/evidence-agent/src/prompts/`                            |
| the FM and API JSON Schemas         | `libs/evidence-schema/schemas/`, `libs/evidence-api/schemas/` |

The built-in ACP agent asks Pi for `noSkills: true` and disables worktree prompt
and extension discovery. An external ACP agent uses its own CLI settings.

The checks, derived documents and generators share TypeScript libraries across
the CLI and desktop. For example:

```bash
pnpm exec nx build cli
pnpm evidence check --workspace examples/commodity-rfp --scope c4ba2d7b-cf05-58b9-95e4-d24365c36c34
pnpm evidence compile --workspace examples/commodity-rfp
pnpm evidence export --workspace examples/commodity-rfp --openapi
```

The API projection uses business aggregate roots rather than deployment Context
prefixes. See [API delivery](docs/api-projection-v6.md) for URI rules, HAL and
context ownership.

## Unified contracts and acceptance CLI

Build once, then use the same `evidence` entry point for model checks, contract
export, API evolution and HTTP acceptance:

```bash
pnpm exec nx build cli
pnpm evidence --help
pnpm evidence check --workspace examples/commodity-rfp --json
pnpm evidence export --workspace examples/commodity-rfp
# Set TEST_URL to a test service implementing this contract.
pnpm evidence test --workspace examples/commodity-rfp --target "$TEST_URL" --verbose
pnpm evidence diff ./baseline-workspace ./target-workspace --format markdown
```

`export` writes the aggregate and context OpenAPI contracts under
`.evidence/delivery/release/`, the HTTP acceptance suite under `.evidence/acceptance/`,
and three managed workflows under `.github/workflows/`. Commit these outputs with the model.
`export --verify` compares generated files byte for byte. Use `--github-only` to
refresh just the workflows, `--no-github` to skip them, and `--no-bruno` to omit
optional Bruno debugging files from the suite. The reusable acceptance workflow can be
called after deployment with `target_url`, and optionally `scope`, `gate`, and `concurrency`.

`test` runs the manifest with Node's native HTTP client. `--json` emits a machine-readable report.

Generated requests use the business clock declared on each story step. `test --as-of <UTC>`
overrides request clocks, **not the compiled expected values**. Only trusted test
backends should consume `x-evidence-asof`; production clocks and authorization
must not trust client headers. The runner tests start a local HTTP fixture on an ephemeral port. The seven teaching models and their exported artifacts are listed in the [example index](examples/README.md).

API diff uses the pinned native `oasdiff` provisioned explicitly by
`pnpm api:setup`, not by `pnpm install`. Setup downloads the official release and
verifies its archive checksum and executable version; a matching cached binary
is reused. Rerun setup after deleting `node_modules` or the tool cache. See
[Acceptance setup](libs/evidence-acceptance/README.md#setup) for details.

The runner resolves the cache relative to the installed Evidence package even
when the caller's working directory is elsewhere, then falls back to `oasdiff`
on `PATH`. `EVIDENCE_OASDIFF_BIN` takes precedence to select an explicitly installed
matching binary. Missing/incompatible tools fail closed with full diagnostics;
comparison never downloads a binary.

`pnpm fuzz:setup` provisions the pinned Schemathesis CLI in an isolated cache
under `node_modules/.cache/evidence/schemathesis`. It uses `uv` when available or
Python 3.11+ with `venv`. Only OpenAPI fuzzing needs this tool. The CLI resolves
`EVIDENCE_SCHEMATHESIS_BIN`, the package-relative cache, then `PATH`, and checks
the version before starting a run.

```bash
pnpm fuzz:setup
pnpm evidence fuzz --workspace examples/commodity-rfp --target "$TEST_URL" --seed 42 --junit fuzz.xml --json
pnpm examples:fuzz
```

The example command uses local loopback fixtures and scans each released
aggregate with seed `1` and 10 fuzzing examples per operation. The managed
`evidence-contract-fuzz.yml` workflow can run manually or after a test
deployment and uploads the JSON summary and JUnit XML.

## Fixtures and pins

- `libs/evidence-model-core/tests/fixtures/` holds the golden models the checks
  are tested against; `libs/evidence-api/tests/fixtures/` holds the API designs.
  Shared API fixture builders are exported by `evidence-api/testing`; acceptance
  tests consume that surface rather than private source paths or copies. Other
  fixture trees remain shared by relative path.
- `libs/evidence-schema/tests/fixtures/product-procurement/` is a snapshot of a
  real model tree, copied so schema tests stay stable when the API fixture moves.
- Digests printed by the checks (`modelDigest`, `timelineSummary.sha256`) are
  part of the report contract. A change to canonical serialization is a change to
  the contract, not a formatting detail: refresh the pinned values in the specs
  deliberately and say why in the commit message.

## Workspace

One pnpm workspace, two directories: `apps/` (runnable) and `libs/` (TypeScript
libraries). Package-manager settings live in `pnpm-workspace.yaml`, not
`.npmrc`. See [docs/workspace-layout.md](docs/workspace-layout.md) before adding a
package or a target.

Workspace packages resolve from `src` through the `@evidence-poc/source` export
condition, so a bundler or test runner that omits it in `resolve.conditions`
silently falls back to `dist`.

## Desktop packaging

`nx build desktop` bundles the main process, preload and renderer through
Electron Forge. The desktop uses its native canvas, diagnostics and delivery
views. The package includes headless ACP and MCP entry points that run with Electron’s
embedded Node runtime.
