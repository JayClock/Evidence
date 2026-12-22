---
date: 2026-12-08 14:11:16
updated: 2026-12-09 12:13:42
---

# Workspace layout

The repository is one pnpm workspace driven by Nx. Two directories carry code;
each answers a different question.

| Directory       | Holds                                                                                                          | Listed in `pnpm-workspace.yaml` |
| --------------- | -------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| `apps/`         | Runnable entry points: `desktop` (Electron Forge), `cli` (the `evidence` command) and `docs` (VitePress)       | yes (`apps/*`)                  |
| `libs/`         | Model/schema/interaction engines, model I/O, shared tools, API projection, acceptance, delivery, Agent and MCP | yes (`libs/*`)                  |
| `libs/desktop/` | Desktop contracts, native host integration, UI libraries, feature libraries and test support                   | yes (`libs/desktop/*`)          |

Nothing is a library in two toolchains: every `libs/*` entry is a TypeScript
package consumed through pnpm, and no Java or Gradle module lives in this
repository. A new workspace library goes under `libs/`, never under `apps/`.
`apps/desktop` and `apps/cli` compose libraries. `apps/cli` owns the `evidence`
binary and terminal argument parsing. The model I/O, acceptance, and delivery
libraries expose typed functions, not executable entry points. npm releases bundle
those private libraries into one CLI rather than publishing them separately; see
the [CLI release runbook](../.github/cli-release.md).

The delivery path has three separate libraries. `evidence-acceptance-compiler`
compiles stories, route checks, and coverage in memory. It is browser-safe at
the root, though tagged `platform:node` because it consumes `evidence-api/delivery`.
The Node library `evidence-acceptance` serializes native suites, renders Bruno,
runs HTTP acceptance, and compares contracts. `evidence-delivery-pipeline`
composes OpenAPI, story reports and acceptance output, coordinates revision guards,
and publishes artifacts and workflows via model I/O. Runtime calls the pipeline for terminal commands and desktop sessions.
It holds the watch lease through the last pending publication. Acceptance resolves
comparison inputs and returns a diff or model diagnostics. The CLI formats these
results and selects the exit code. MCP uses model facts to choose its next question.
Renderer features can import the read-only compiler.

Only Electron main may import `@evidence/desktop-native` through `/projects`,
`/config`, `/mcp` and `/ai`. These entries handle local metadata, settings,
external clients and agent configuration. The CLI hosts the editor session.
Runtime owns workspace writes and delivery publication.

## Published workspace files

The model adapter stores Story and Journey sources in `.evidence/model/stories/`
and `.evidence/model/journeys/`. The delivery pipeline publishes resolved
steps, calculations and operation references in `.evidence/stories/stories.json`.
That JSON supplies both `story.md` and `journeys.md` alongside the OpenAPI release.

Start at `.evidence/INDEX.md`. `.evidence/delivery/release/` contains the
self-contained `openapi.json`, `topology.json`, `interaction-map.json` and
`delivery-status.json`. The interaction map describes role entry points,
lifecycle transitions, HAL relations and problem categories. The implementation
cards and `plan.json` describe service, frontend integration and verification
work. `.evidence/acceptance/` holds the HTTP plan, Bruno collection, mapping,
contract index and output digests.

[Optional development targets](../apps/docs/en/reference/workspace-layout.md#optional-development-outputs)
publish `.evidence/delivery/development/manifest.json`, `types/api.d.ts` for
TypeScript, `mock/scenarios.json` for either replay target and
`mock/msw/handlers.ts` for MSW. Keep them with the matching contract and plan.

`.evidence/markdown.json` records the scope and input digests of a full,
`--openapi` or `--tests` export. Keep it and its JSON inputs at their published
paths. `evidence render --workspace <dir>` rebuilds managed Markdown offline,
including the navigation blocks. `evidence render --workspace <dir> --report <stage>`
reads the redacted JSON for one saved run and writes that report's Markdown.
Use `evidence export --verify` to check the publication against the saved model.
See [migration and rollback](../apps/docs/en/reference/workspace-layout.md#migrate-an-existing-workspace)
when updating older publications.

## Desktop canvas and playback

The framework-free `evidence-canvas-interaction` package groups each fulfillment
request with its results inside contract Contexts. WebCola lays out the contents
of domain Contexts and arranges Context frames and top-level cards together in
two dimensions. `libavoid-js` routes relationships around the cards. The package
also projects flow progress, participant roles, branch anchors and the current
narrative into canvas overlays. The desktop
canvas renders these alongside the structural model and follows the selected
step. The story feature supplies playback, narration and What-If evaluations.
The editor shares one flow and step selection between the canvas and details rail.

`evidence-api` publishes one OpenAPI document with internal references.
Its companion `topology.json` records context
ownership, business async seams and variation points, independently of deployment. See the [API delivery guide](api-projection.md) for the file
layout and the [desktop navigation guide](../apps/desktop/README.md#editor-navigation)
for the current controls.

## Dependency declarations

- A runtime dependency is declared in the `package.json` of the project that
  imports it. `apps/desktop` owns its Electron and React stack,
  `libs/evidence-mcp` owns the MCP SDK and zod.
- The root `package.json` holds dev tooling only (Nx, TypeScript, ESLint,
  Vitest, Vite plugins) and the `packageManager` pin. Adding a runtime
  dependency there hides it from every consumer that actually needs it.
- A dependency on a workspace package uses the `workspace:*` protocol — pnpm
  refuses to resolve `0.0.1` against the registry, and the protocol is rewritten
  to a real version if the package is ever published.
- `@nx/dependency-checks` enforces both directions on the JSON manifests:
  an import without a declaration and a declaration without an import both fail
  `nx lint`.

## Package manager

pnpm is pinned in `package.json` (`"packageManager": "pnpm@12.16.1"`); the
lockfile is `pnpm-lock.yaml` and CI should install with
`pnpm install --frozen-lockfile`. Nx provisions the pinned native `oasdiff`
for tests that use it. Run `pnpm api:setup` when calling `evidence diff` from a
source checkout or running those tests directly via Vitest.

`pnpm-workspace.yaml` is the only place workspace settings live — pnpm 10 moved
them out of `.npmrc` and `package.json`, and an `.npmrc` setting is silently
ignored. Every key in it is there for a reason:

| Key                        | Value                                                                                                       | Why                                                                                                                                                                                                 |
| -------------------------- | ----------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `nodeLinker`               | `hoisted`                                                                                                   | Electron Forge walks the app's runtime tree with `flora-colossus`, which does not follow pnpm's symlinks; Forge's docs require a hoisted linker. This also keeps `apps/desktop` packaging working.  |
| `blockExoticSubdeps`       | `false`                                                                                                     | `electron-winstaller` depends on `@electron/node-gyp` through a git URL, and pnpm refuses transitive exotic dependencies by default.                                                                |
| `allowBuilds`              | esbuild, electron, nx, `@swc/core`, protobufjs, `@google/genai`, electron-winstaller, fs-xattr, macos-alias | Enables lifecycle scripts for the runtime, build tools and native installer helpers. The DMG maker uses fs-xattr and macos-alias.                                                                   |
| `minimumReleaseAgeExclude` | the `@earendil-works/pi-*@1.5.2` set                                                                        | pnpm 12 refuses packages published inside a quarantine window. The Pi SDK is the modeling runtime and is pinned exactly, so the exemption is per version: a newer release has to be reviewed again. |

Because the linker is hoisted, an undeclared import can still resolve locally;
the `@nx/dependency-checks` rule, not the installer, is the guard.
`node_modules/.cache` holds the build caches (Nx, Vite, the desktop resource
tree) and the provisioned `oasdiff` binary. After deleting `node_modules`, rerun
`pnpm install`. Nx will restore or provision the binary on the next dependent task.

## How imports resolve

Workspace packages are consumed from source, not from `dist`:

1. Each `libs/*/package.json` exports its entry twice, once per condition:

   ```json
   ".": {
     "@evidence/source": "./src/index.ts",
     "types": "./dist/index.d.ts",
     "import": "./dist/index.js"
   }
   ```

2. `tsconfig.base.json` sets `customConditions: ["@evidence/source"]`, so the
   type checker reads `src` and needs no `paths` table.
3. Every bundler and test runner repeats the condition in `resolve.conditions`:
   `apps/desktop/vite.*.config.mjs`, `apps/desktop/vitest.config.mts`, and each
   `libs/*/vitest.config.mts`.

   A new consumer config that omits it falls back to `dist`, which is why the
   library had to be built first — the failure looks like a missing module
   rather than a missing condition.

4. `tsconfig.json` references every project so `tsc --build` and `typecheck`
   stay incremental, and each library's `tsconfig.lib.json` references only the
   libraries it imports.

Because of this, `nx run desktop:build` does not wait for library builds;
`^production` in the target inputs still invalidates the cache when a dependency
changes.

## Project names and tags

Use the npm package name in imports (`@evidence/schema`, `@evidence/mcp`,
`@evidence/desktop-contracts`) and the Nx project name on the command line
(`evidence-schema`, `evidence-mcp`, `desktop-contracts`). The project name is
set by `nx.name` in `package.json` or by `name` in `project.json`.

Tags drive `@nx/enforce-module-boundaries` in `eslint.config.mjs`:

- `type:app` may depend on `type:lib`, never on another app.
- `type:lib` may depend on `type:lib`.
- `layer:*` enforces dependency direction: schema → domain → I/O/projection →
  orchestration; UI controls, desktop contracts, host integration and features have explicit
  allowed inputs. Apps compose the layers; libraries cannot import apps.
- `platform:universal` cannot import Node/browser projects; browser features
  may consume Node libraries only through declared browser-safe surfaces.
  `tools/eslint/browser-platform.mjs` also prohibits Node builtins and the
  unsafe package roots.
- `scope:*` records business ownership and disallows reverse edges (for example,
  the delivery pipeline composes acceptance and API, but acceptance cannot
  depend on delivery, Agent, or desktop).
- Model packages form a one-way graph: `evidence-model-session` depends on `evidence-fulfillment` for canonical route addressing, and both depend on the read-only `evidence-model-core`.
- `@evidence/protocol` defines the versioned JSON-RPC messages shared by the CLI and desktop. Its schemas are browser-safe.
- `@evidence/runtime` owns the write lock, model session, save queue, agent turns, story execution and delivery. Terminal commands call the runtime directly. Electron supervises the bundled `app-server --stdio` child and authorizes each window handle.
- Renderer features use `@evidence/model-session/view` for read-only projections and local selection. Use `pnpm nx run workspace:writer-check` for forbidden source imports, call sites and bundle tests.
- `desktop-contracts` contains transport types, channel constants and input
  validation. Renderer features use domain or projection entry points for
  selection, story and delivery behavior.
- The runtime uses `evidence-model-io` for workspace files. Native path selection, external client registration and process startup stay in the desktop shell.
- A desktop window detaches after its final save. The runtime retains the writer lease until publication drains. Reopening creates a new session and shares the same publication queue. Explicit close and shutdown wait for the queue.
- The runtime verifies the model, settings, suite and reachable contract files before acceptance. The HTTP runner consumes only prepared in-memory inputs. Reads and the final file swap share a per-workspace queue. HTTP requests run outside it.
- `pnpm boundaries:drill` verifies forbidden imports and writes, removes the temporary probes, then runs the writer check. Run it alone in the checkout to keep the probes out of other scans.

## Architecture & extraction boundaries (C4 source of truth)

The authoritative system, container, and library dependency boundaries (all product projects under `apps/` and `libs/` and their Nx tags) live in the LikeC4 architecture model at [`docs/architecture/`](architecture/likec4.config.json) and the bilingual [Architecture Overview](../apps/docs/en/architecture/index.md).

- Run `pnpm c4:check` to verify the C4 model, bilingual LikeC4 references, Nx graph/tag parity, and the external dependency inventory at Nx project roots.
- Run `pnpm exec nx sync` after changing packages, dependency edges, the LikeC4 model or the JSON Schema contracts. Commit the generated changes together with their sources.
- Run `pnpm c4:build /tmp/evidence-likec4` to build the official bilingual LikeC4 sites and PNG exports, or open the generated `en/` and `zh/` sites locally.

## Common commands

```bash
pnpm desktop:check                           # package and verify desktop entries and template assets
pnpm install                                 # from the lockfile
pnpm install --frozen-lockfile               # dependency install in CI
pnpm examples:fetch                          # populate ignored examples/ from examples.lock.json
pnpm examples:fetch --check                  # verify pinned commits and clean working trees
pnpm api:setup                              # pinned oasdiff for API diff/tests
pnpm add --filter @evidence/desktop zustand     # add a dep to one project
pnpm add -Dw vitest                          # add root dev tooling

nx graph                                     # dependency graph
nx run-many --target=lint                    # what `pnpm lint` runs
nx run-many --target=build                   # the app and every library
nx run-many --target=test                    # every Vitest project
***
nx affected --target=test --base=main        # only what a branch touched
```

Root scripts are thin wrappers: `pnpm build`, `pnpm test`, `pnpm lint` all call
`nx run-many`, so the target graph — not the script — decides what runs. Use `pnpm desktop` for the modeling workbench and `pnpm docs:dev` for the user documentation site.

`apps/desktop` defines `prepare-oasdiff`, `build`, `package`, `verify-packaged`,
`make`, `nx-release-publish`, `start` and `typecheck`. The cached `build` writes
an unsigned host app to `out/check`; the uncached release targets use `out/` and
forward the target architecture to Forge. `lint` and `test` are inferred from
`eslint.config.mjs` and `vitest.config.mts` by
`@nx/eslint/plugin` and `@nx/vitest`. All Vitest projects use `vitest.config.mts`
and the same `nx test <project>` target locally and in CI. Project-level overrides
can add prerequisites or disable caching without replacing the inferred command.

`docs` has `build`, `lint`, and `typecheck` targets. `pnpm docs:build` uses
the cached VitePress build; `DOCS_BASE` is part of its cache key. The internal
`workspace` project owns the architecture, docs, boundary and Knip gates and
the pinned native comparator setup. These tool targets are not C4 components.

`nx.json` holds common cache and dependency defaults. Inferred TypeScript
targets keep their more precise inputs, including test files for `typecheck`.
`nx sync` runs the TypeScript reference sync plus the local C4 and schema
sync generators in `tools/nx-plugin/`. Use `nx sync:check` in CI to detect
stale generated artifacts without writing them. `pnpm schemas:generate` can
also regenerate just the schema packages through their build tasks.

## Story-first desktop workbench

`apps/desktop/src/renderer/screens/editor` coordinates the flow navigator,
central story stage, and companion graph. The stage shows the selected story,
a support domain's aggregate lifecycle, or two aligned examples. The navigator
and companion graph have independent widths and collapse controls. The navigator
starts closed below 1180 px and closes when the chain drawer opens below 1360 px;
users can reopen it at either width. The navigator owns the cross-story pending
review inbox, and the central story links directly to its next pending card.
The top-right controls are Delivery, Companion Graph, Search, and Settings.

`Shift+D` adds **工程契约 X 光** to each step and contract badges to the graph.
Expand the step and then a field to see exposure, roles, field provenance, source
locks and CEL rules. **联调此步** opens the **链式联调** drawer at that step. The
drawer contains **正向联调** and **负向用例**, not a second contract view. The graph
toolbar opens the entity ledger (`Cmd/Ctrl+1`).

The Delivery feature groups step-level diagnostic findings by flow and sequence, so repairs
are available in the step instead of a separate diagnostics drawer. The delivery
center (`Cmd/Ctrl+E`) owns the cross-model preflight and a single scrolling content
area for OpenAPI, session Diff, and Bruno. Canvas diagnostic badges focus their
step contract when available; otherwise they open the preflight list.

`libs/desktop/feature-story` owns navigation, triage, comparisons, sentence rows and
step contracts. Delivery owns the chain session and sends a read-only snapshot
through the editor to Canvas. Agent adapts the chat thread. Ledger projects
entity rows and exports CSV. `libs/desktop/feature-canvas` renders a selection bar for
renaming, relationship cardinality and isolation, and navigation to aggregates,
stories and the ledger. Selection never opens the chain drawer.
`libs/evidence-model-core` derives the story projection, domain dependencies,
and variation alignment from the model. Field challenges and architecture
choices use the desktop review turn, and terminology edits use one
`libs/evidence-model-session` checkpoint across the document.

## Adding a library

```bash
pnpm exec nx g @nx/js:library libs/evidence-foo \
  --name=evidence-foo --importPath=@evidence/foo \
  --bundler=tsc --unitTestRunner=vitest --linter=eslint \
  --tags=type:lib,layer:domain,platform:universal,scope:model
pnpm exec nx sync
pnpm exec nx sync:check
```

`pnpm install` links the new workspace package and updates the lockfile. Nx's
TypeScript sync generator manages project references; do not hand-maintain a
second dependency graph. Check the `exports` source condition, `workspace:*`
dependencies in each consumer, the generated references, and the new project's
`nx.tags`. React library configs must repeat the source export condition and
apply `tools/eslint/browser-platform.mjs`. Use an existing `libs/desktop/feature-*`
package as the template for JSX, browser tests and tagging; the workspace does
not install the Nx React/Vite scaffolders.
