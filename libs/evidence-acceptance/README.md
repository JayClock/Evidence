# Contract compatibility and HTTP acceptance

Nx project: `evidence-acceptance`; package: `@evidence-poc/evidence-acceptance`.

Consumes [`evidence-api`](../evidence-api/README.md) projections and owns:

- Compilation of domain stories into the HTTP acceptance manifest and a Bruno debugging collection. Each fork includes its inherited steps and owns its response captures.
- Projection of aggregate and context OpenAPI contracts and managed GitHub workflows.
- Native HTTP execution, scoped contract stubs, regression and DoD gates, and response-schema validation.
- Native `oasdiff` comparison of published OpenAPI contracts.
- Schemathesis conformance checks against a test deployment using released OpenAPI 3.1.

## Entry points

| Entry         | Intended consumer                                                    |
| ------------- | -------------------------------------------------------------------- |
| root          | Node callers: renderers, combined export, contract comparison, drift |
| `/runner`     | HTTP execution and gate/report types                                 |
| `/commands`   | Typed `runDiff` and `runFuzz` commands                               |
| `/fuzz`       | Schemathesis runner and loopback OpenAPI test fixture                |
| `/projection` | Browser-safe acceptance compilation only                             |

Use `evidence export --tests` to generate the suite under `.evidence/acceptance/`. Add `--no-bruno` for a manifest-only export.

The `/projection` entry uses `evidence-api/delivery` and the universal model engines. Browser lint rules and the desktop production build enforce this boundary.

### Running acceptance

`evidence test` reads the v14 `evidence-acceptance.json` manifest. Re-export older suites with `evidence export --tests`. The compiler selects one smoke flow per opening context, preferring synchronous primary stories and then fewer steps. The manifest orders flows by tier and puts ancestors before their descendants.

The runner completes each tier before starting the next. It runs up to four flows concurrently by default, with `--concurrency` setting the limit for stages without a manifest override. A failed smoke tier skips later tiers by default. Pass `--bail` to apply that policy to every tier or `--no-bail` to continue with independent flows. A selected descendant of a failed flow is skipped even if an intermediate ancestor was filtered out. Each flow stops on its first failed step and generates unique IDs for records it creates. Requests carry the story clock and acting role.

Repeat `--tier` to select tiers and `--rule` to select derived rejection rules such as `auth.forbidden_role`. `--tag` matches the story's original business labels. With a baseline, the DoD gate runs new or changed flows plus any explicitly tagged `dod`. It prioritizes changes within each tier and keeps their selected ancestors ahead of them.

Each flow records its domain seeds in `domainSeeds`. The runner binds URI variables from these seed values before making business requests and preloads the local contract stubs with the same data. A live target or externally mapped stub supplies its own domain data using the seeded IDs.

The suite's `networkCoverage` reports `transition` and `breach` coverage against the selected API network. Authored stories cover edges by asserting or following their links and templates, or by successfully invoking a conditional action with its source instance in the dependency chain. Uncovered entries identify the source route, relation and target route.

The generated suite records the projection's `hypermediaFormat`. The default HAL mode expects `application/hal+json` and discovers commands through HAL relations. HAL-FORMS expects `application/prs.hal-forms+json` and follows each POST template's `target`. Both formats follow `Location` for created and accepted resources and use named `ev:result` links after asynchronous confirmation. JSON Schema 2020-12 drift fails by default. `--allow-drift` reports it without failing the schema check.

`--scope <id>` selects one context or deployment unit's steps and their prerequisites. External prerequisites go to local HTTP stubs driven by the published context contracts and `projection.json`. `--stub-map` accepts an inline JSON object or the path to a JSON file mapping context UUIDs or published deployment unit IDs to provisioned HTTP stub base URLs. With no scope, use the same suite against the aggregate URL.

Open the `.bru` files in Bruno for interactive request debugging. The folders `00-smoke`, `10-happy-path`, `20-authored-neg` and `30-derived-l2` follow manifest order. From the acceptance directory, `bru run 00-smoke -r --env test --bail` runs smoke and `bru run -r --env test --tags rule-auth` runs the authorization defenses. Bruno converts business labels to its native tag syntax. The Node HTTP runner adds concurrent flow isolation, ancestor pruning, polling, scoped stubs and the acceptance gates.

## Setup

```bash
pnpm install
pnpm api:setup
```

Setup explicitly provisions pinned native `oasdiff` 1.38.0 under
`node_modules/.cache/evidence/oasdiff`. It verifies the release archive checksum
and executable version, and reuses a matching cached binary. Run setup explicitly after installing the workspace. Rerun setup
after deleting `node_modules` or the tool cache.

`EVIDENCE_OASDIFF_BIN` takes precedence. Otherwise the runner searches from the
installed package for the provisioned cache, even if the caller's working
directory is elsewhere, then falls back to `oasdiff` on `PATH`. Missing/wrong-
version tools fail closed; comparisons never download a binary.

## Commands

```bash
pnpm exec nx build cli
pnpm evidence export
pnpm evidence export --verify
pnpm evidence test --target http://localhost:8080 --json
pnpm evidence test --target http://localhost:8080 --scope c4ba2d7b-cf05-58b9-95e4-d24365c36c34 --concurrency 4
pnpm evidence diff /absolute/v1-workspace /absolute/v2-workspace --context c4ba2d7b-cf05-58b9-95e4-d24365c36c34 --format json
```

`evidence-acceptance:export-tests` and `evidence-acceptance:diff` are uncached Nx
command targets that build the unified CLI first. `evidence-api:export-openapi`
exports the aggregate and its slices. The root shortcuts are `pnpm evidence:diff`
and `pnpm evidence:export`.

`evidence diff` compares two workspace roots and defaults to Markdown. Use `--context` to compare a single published `contexts/<contextId>/openapi.json` under each workspace's `.evidence/delivery/release/`. Use `--format json` for automation. WARN and ERR findings block the compatibility gate.
`runDiff({ base, target, format })` takes absolute paths to two model directories
or two OpenAPI JSON files of the same scope. To compare contracts generated with
overlays, pass the resulting OpenAPI files. `runDiff` returns `0` (compatible),
`1` (breaking) or `2` (invalid input or tool failure). The CLI exits nonzero
for both types of failure; check its output for the verdict and diagnostics.

Static checks and compatibility only describe the declared surface: they do not
prove that a backend implements CEL semantics, role authorization or fulfillment
behavior. Test against a real backend before claiming acceptance. Pending DoD is
not success, and a drift failure never overrides unrelated failed assertions.

## Verification

```bash
pnpm api:setup
pnpm exec nx run-many -t lint,typecheck,test -p evidence-api,evidence-acceptance,cli
```

Tests cover real HTTP servers and backend subprocesses, exact generated suites,
native contract evolution, timeout/version/tool failures, drift and both gate
policies. Acceptance tests are uncached so a missing executable cannot be hidden
by a previously passing run. API fixture builders are shared through
`evidence-api/testing` rather than copied or imported through private paths.

## OpenAPI fuzzing

Run `pnpm fuzz:setup` to install the pinned Schemathesis CLI, then point
`evidence fuzz` at a test deployment. The command uses the aggregate OpenAPI
release by default. Pass `--context <id>` to check one released context. Pass
repeatable `--header 'Name: Value'` options for deployment credentials.

By default the command generates negative inputs with up to 25 fuzzing
examples per operation. Use `--mode all` to include positive generation and
`--max-examples` to change that budget. The checks cover server errors, declared
statuses, response media types and response schemas. Use `--seed` to replay
generation with the same release and tool version, `--junit <path>` to write
JUnit XML, and `--json` for the result and reproduction seed.
