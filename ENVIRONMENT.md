# Environment

Use Node.js 22 and pnpm. `pnpm install` installs the workspace dependencies.
Nx provisions the pinned native `oasdiff` for tests that need it. Run
`pnpm api:setup` yourself before direct source-checkout API diffs or raw Vitest
runs that use the comparator. The prebuilt binary needs neither Go nor Docker.

```bash
pnpm install
pnpm examples:fetch
npx nx run-many -t test typecheck lint
npx nx start desktop
```

Git checks out the [example repositories](docs/examples.en.md) at the commits
in `examples.lock.json`. To run only the commands below, fetch just the
procurement workspace with `pnpm examples:fetch commodity-rfp`.

## Local environment variables

From the repository root, copy the template to create your local settings file.

```bash
cp .env.example .env.local
```

Uncomment and fill in the settings you need in `.env.local`. In Bash or Zsh,
load them for the desktop launch. Git ignores `.env.local`.

```bash
(set -a && source .env.local && set +a && pnpm desktop)
```

Use the same loading step before running `pnpm evidence test` with local
authentication profiles. See [desktop tracing setup](docs/observability-langfuse.md#开启采集)
for the Langfuse and OTLP settings.

## Architecture & runtime boundaries

Runtime containers, shared library responsibilities, and browser-safe boundaries are maintained in the single-source C4 model at [`docs/architecture/`](docs/architecture/likec4.config.json) (verified by `pnpm c4:check`; see the [Architecture Overview](https://evidence-modeling.github.io/Evidence/en/architecture/)).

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
prefixes. See [API delivery](docs/api-projection.md) for URI rules, HAL and
context ownership.

## Unified contracts and acceptance CLI

Build once, then use the same `evidence` entry point for model checks, contract
export, API evolution and HTTP acceptance:

```bash
pnpm exec nx build cli
pnpm evidence --help
pnpm evidence check --workspace examples/commodity-rfp --json
pnpm evidence export --workspace examples/commodity-rfp
# This example provisions local subjects and starts the test service for you.
pnpm example:commodity-rfp:accept
pnpm api:setup
pnpm evidence diff ./baseline-workspace ./target-workspace --format markdown
```

`export` writes the OpenAPI contract under `.evidence/delivery/release/`,
the native HTTP acceptance manifest, Bruno collection and contract index
under `.evidence/acceptance/`, and three managed workflows
under `.github/workflows/`. Commit these outputs with the model.
Desktop saves and `export --watch` synchronize the draft, release and acceptance
trees from valid saved inputs. They preserve previous releases when blocked and
refuse to overwrite externally modified acceptance artifacts.
`export --verify` compares generated files byte for byte. Use `--github-only` to
refresh just the workflows or `--no-github` to skip them. Keep the CLI and templates
on matching versions. Move edited workflows aside before regenerating them.
The reusable acceptance workflow takes `target_url` and optional `scope`, `stub_map`,
`gate`, `baseline_ref`, `tier`, `bail` and `concurrency` inputs.

### Configure workspace delivery and acceptance

Set `delivery.auth`, `idempotency`, `cache`, and `pagination` in
`.evidence/config.json` to match the service. Omitted options use the workspace
defaults. Run `evidence export` to regenerate the delivery tree and then run
`evidence export --verify` to check the exported bytes.

`evidence test` uses `acceptance.targetHost` unless `--target` overrides it.
For Bearer or API Key authentication, set `EVIDENCE_ACCEPTANCE_AUTH_PROFILES`
(also an optional workflow secret) or pass `--auth-profiles /path/to/local.json`.
Profiles use the shape
`{"primary":{"<role-id>":{"token":"..."}},"foreign":{"<role-id>":{"token":"..."}}}`.
With trusted-header authentication, use `actor` in place of `token`. Strict
ownership requires distinct subjects for the same role. Keep credentials out
of Git and pass secret values through the environment or a local profile file.
Use the default header scheme with local fixtures or a trusted gateway.

Use `--rule` to select the generated checks. Multi-request assertions (304, replay,
payload mismatch and singleton races) run in Playwright, not Bruno. `--json` emits
machine-readable results, including derivations skipped when the clock header
is disabled. `test --as-of` changes only the request clock, not compiled expected
values. Configure `acceptance.clockHeader: null` for a service with no trusted test
clock. Playwright API Testing needs no browser download. See the
[example index](docs/examples.en.md) for the teaching workspaces. Nx provisions `oasdiff` for `pnpm examples:verify` to compare the two
order-evolution workspaces. When running `evidence diff` directly from a source
checkout, use `pnpm api:setup` first.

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

The generated workflows call `evidence verify contract`, `evidence verify acceptance`
and `evidence verify contract-fuzz`. The last two require an explicit test target.
The contract gate runs the same pinned oasdiff as the CLI. The fuzz workflow installs
Schemathesis 4.35.0 (`st`) with Python 3.12. Verification writes JSON and Markdown
under `.evidence/reports/`, plus JUnit when applicable and SARIF for located static
findings. Check `validation.data.conclusion` and `coverage.executed` in the validation
data before treating a zero exit code as actual passage.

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

Workspace packages resolve from `src` through the `@evidence/source` export
condition, so a bundler or test runner that omits it in `resolve.conditions`
silently falls back to `dist`.

## Desktop packaging

`nx build desktop` bundles the main process, preload and renderer through
Electron Forge. The desktop uses its native canvas, diagnostics and delivery
views. Electron supervises the packaged CLI over stdio. ACP and MCP use the same
CLI bundle with Electron’s embedded Node runtime.

Every PR runs the desktop build, CLI parity and smoke checks. PRs confined to
`apps/docs/`, `docs/`, `openwiki/` or root Markdown files skip the installed CLI
and business scenario checks. Pushes to `main` run all functional checks.

The [Desktop checks workflow](.github/workflows/desktop.yml) also runs full
performance sampling daily at 02:17 UTC, on manual dispatch and before desktop
release preparation. Each editor mode runs on its own runner. Download the
`cli-desktop-parity`, `desktop-installed` and `desktop-performance-<mode>`
artifacts from the Actions run within seven days.

After building, run `node tools/p6/performance.mjs 30 fresh` to time opening
new directories. Use `same` to reopen one workspace, `alternate` to switch
between two, and `delivered` to wait for publication before closing each window.
Each mode runs five warmups and records 30 measured iterations under `dist/p6/`.
Run each mode separately on an otherwise idle host. Linux CI uses `xvfb-run -a`.
Compare CLI startup with `node tools/p6/compare-check.mjs /path/to/previous/cli.js`.
The comparison checks identical output and an unchanged fixture on disk.
