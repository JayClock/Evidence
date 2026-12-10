# Environment

Use Node.js 22 and pnpm. `pnpm install` installs the workspace dependencies.
Nx provisions the pinned native `oasdiff` for tests that need it. Run
`pnpm api:setup` yourself before direct source-checkout API diffs or raw Vitest
runs that use the comparator. The prebuilt binary needs neither Go nor Docker.

```bash
pnpm install
npx nx run-many -t test typecheck lint
npx nx start desktop
```

## Architecture & runtime boundaries

Runtime containers, shared library responsibilities, and browser-safe boundaries are maintained in the single-source C4 model at [`docs/architecture/`](docs/architecture/likec4.config.json) (verified by `pnpm c4:check`; see the [Architecture Overview](https://jayclock.github.io/Evidence/en/architecture/)).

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
# This example provisions local subjects and starts the test service for you.
pnpm example:commodity-rfp:accept
pnpm api:setup
pnpm evidence diff ./baseline-workspace ./target-workspace --format markdown
```

`export` writes the OpenAPI contract under `.evidence/delivery/release/`,
the native HTTP acceptance manifest, Bruno collection and contract index, and
Arazzo 1.1 workflow under `.evidence/acceptance/`, and three managed workflows
under `.github/workflows/`. Commit these outputs with the model.
Desktop saves and `export --watch` synchronize the draft, release and acceptance
trees from valid saved inputs. They preserve previous releases when blocked and
refuse to overwrite externally modified acceptance artifacts.
`export --verify` compares generated files byte for byte. Use `--github-only` to
refresh just the workflows or `--no-github` to skip them. The reusable acceptance workflow can be
called after deployment with `target_url`, and optionally `scope`, `gate`, and `concurrency`.

### Migrate a workspace to config v2

1. Change `.evidence/config.json` to `"version": 2` and explicitly set any desired
   `agentsMd` or `githubWorkflows` values. Remove the retired `delivery.bruno` and
   `delivery.hypermediaFormat` fields if present: Bruno is always generated and
   successful representations use HAL only. Review local acceptance changes and
   run `evidence export` once to regenerate the complete suite with its output
   digests. Autosync refuses to replace older output trees without those digests.
2. Set `delivery.auth`, `idempotency`, `cache` and `pagination` to match the service,
   then run `evidence export` and `evidence export --verify`. The projection is now
   v15 and the suite is v17; `evidence test` rejects v16 and older.
3. `evidence test` uses `acceptance.targetHost` unless `--target` overrides it.
   For Bearer/API Key use `EVIDENCE_ACCEPTANCE_AUTH_PROFILES` (also an optional
   workflow secret), or `--auth-profiles /path/to/local.json`. Profiles are
   `{"primary":{"<role-id>":{"token":"..."}},"foreign":{"<role-id>":{"token":"..."}}}`.
   With trusted-header auth use `actor` instead of `token`. Strict ownership needs
   distinct subjects for the same role. Do not commit credentials or pass secrets
   as command-line literals. The default header scheme is for local fixtures or a
   trusted gateway, not for direct production clients.

Use `--rule` to select the generated checks. Multi-request assertions (304, replay,
payload mismatch and singleton races) run in Playwright, not Bruno. `--json` emits
machine-readable results, including derivations skipped when the clock header
is disabled. `test --as-of` changes only the request clock, not compiled expected
values. Configure `acceptance.clockHeader: null` for a service with no trusted test
clock. Playwright API Testing needs no browser download. See the
[example index](examples/README.md) for the teaching workspaces. Nx provisions `oasdiff` for `pnpm examples:verify` to compare the two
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

The generated CI workflows use the official oasdiff and Schemathesis Actions.
The managed `evidence-contract-fuzz.yml` workflow checks a business project's test
deployment and uploads a JSON summary and JUnit XML.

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
views. The package includes headless ACP and MCP entry points that run with Electron’s
embedded Node runtime.
