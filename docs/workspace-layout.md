# Workspace layout

The repository is one pnpm workspace driven by Nx. Two directories carry code;
each answers a different question.

| Directory       | Holds                                                                                                | Listed in `pnpm-workspace.yaml` |
| --------------- | ---------------------------------------------------------------------------------------------------- | ------------------------------- |
| `apps/`         | Runnable entry points: `desktop` (Electron Forge), `cli` (the `evidence` command) and `docs` (VitePress)         | yes (`apps/*`)                  |
| `libs/`         | Model/schema/interaction engines, model I/O, shared tools, API projection, acceptance, Agent and MCP | yes (`libs/*`)                  |
| `libs/desktop/` | Desktop contracts, Node services, UI libraries, feature libraries and test support     | yes (`libs/desktop/*`)          |

Nothing is a library in two toolchains: every `libs/*` entry is a TypeScript
package consumed through pnpm, and no Java or Gradle module lives in this
repository. A new workspace library goes under `libs/`, never under `apps/`.
`apps/desktop` and `apps/cli` compose libraries. `apps/cli` owns the `evidence`
binary and terminal argument parsing. The model I/O and acceptance libraries
expose typed functions, not executable entry points.

## Desktop canvas and playback

The framework-free `evidence-canvas-interaction` package places structural
nodes in horizontal context bands, groups each fulfillment request with its
results, and routes relationships around the cards. It also projects flow progress, participant roles,
branch anchors and the current narrative into canvas overlays. The desktop
canvas renders these alongside the structural model and follows the selected
step. The story feature supplies playback, narration and What-If evaluations.
The editor shares one flow and step selection between the canvas and details rail.

`evidence-api` owns `topology.json`, which lists logical context ownership and
cross-context dependencies. An optional workspace deployment overlay groups selected
operations into deployment units and writes their cross-unit topology alongside the
release contracts. See the [API delivery guide](api-projection-v6.md) for the file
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
`pnpm install --frozen-lockfile`, then run `pnpm api:setup` before API
compatibility checks and their tests. The latter provisions the pinned native
`oasdiff`; it is an explicit setup step, not a pnpm install hook.

`pnpm-workspace.yaml` is the only place workspace settings live — pnpm 10 moved
them out of `.npmrc` and `package.json`, and an `.npmrc` setting is silently
ignored. Every key in it is there for a reason:

| Key                        | Value                                                                       | Why                                                                                                                                                                                                 |
| -------------------------- | --------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `nodeLinker`               | `hoisted`                                                                   | Electron Forge walks the app's runtime tree with `flora-colossus`, which does not follow pnpm's symlinks; Forge's docs require a hoisted linker. This also keeps `apps/desktop` packaging working.  |
| `blockExoticSubdeps`       | `false`                                                                     | `electron-winstaller` depends on `@electron/node-gyp` through a git URL, and pnpm refuses transitive exotic dependencies by default.                                                                |
| `allowBuilds`              | esbuild, electron, nx, `@swc/core`, protobufjs, `@google/genai`, electron-winstaller, fs-xattr, macos-alias | Enables lifecycle scripts for the runtime, build tools and native installer helpers. The DMG maker uses fs-xattr and macos-alias. |
| `minimumReleaseAgeExclude` | the `@earendil-works/pi-*@1.5.2` set                                        | pnpm 12 refuses packages published inside a quarantine window. The Pi SDK is the modeling runtime and is pinned exactly, so the exemption is per version: a newer release has to be reviewed again. |

Because the linker is hoisted, an undeclared import can still resolve locally;
the `@nx/dependency-checks` rule, not the installer, is the guard.
`node_modules/.cache` holds the build caches (Nx, Vite, the desktop resource
tree) and the provisioned `oasdiff` binary. After deleting `node_modules`, rerun
`pnpm install` and `pnpm api:setup` before API compatibility checks or their tests.

## How imports resolve

Workspace packages are consumed from source, not from `dist`:

1. Each `libs/*/package.json` exports its entry twice, once per condition:

   ```json
   ".": {
     "@evidence-poc/source": "./src/index.ts",
     "types": "./dist/index.d.ts",
     "import": "./dist/index.js"
   }
   ```

2. `tsconfig.base.json` sets `customConditions: ["@evidence-poc/source"]`, so the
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

Project names are short (`desktop`, `evidence-mcp`) even where the package is
scoped (`@evidence-poc/desktop`); the `nx.name` field in each `package.json` or
`project.json` is what sets it. Use the short name on the command line.

Tags drive `@nx/enforce-module-boundaries` in `eslint.config.mjs`:

- `type:app` may depend on `type:lib`, never on another app.
- `type:lib` may depend on `type:lib`.
- `layer:*` enforces dependency direction: schema → domain → I/O/projection →
  orchestration; UI controls, desktop contracts, services and features have explicit
  allowed inputs. Apps compose the layers; libraries cannot import apps.
- `platform:universal` cannot import Node/browser projects; browser features
  may consume Node libraries only through declared browser-safe surfaces.
  `tools/eslint/browser-platform.mjs` also prohibits Node builtins and the
  unsafe package roots.
- `scope:*` records business ownership and disallows reverse edges (for example,
  acceptance may consume API projection but may not consume Agent or desktop).
- Desktop editor features dispatch typed model operators through `ModelSession`.
  Built-in Pi and external ACP agents call the same MCP tool registry, which
  submits transactions to the main process. ESLint restricts private mutation imports and retired write methods.
- `pnpm boundaries:drill` verifies that forbidden imports and write calls fail lint.

## Current extraction boundaries

- `desktop-contracts` owns desktop IPC channels and DTOs. Its runtime consists
  of constants; dependencies on Node libraries are type-only. It is not a new
  general-purpose RPC protocol. Feature hooks take narrow API ports as arguments.
  The application shell reads `window.evidenceAPI`. `settings` exposes workspace
  settings and local preferences. The main process validates sender ownership before
  reading or writing project files and schedules projection through live persistence.
- The desktop features own canvas, inspector, story, delivery, agent, ingestion,
  ledger and diagnostics views with their colocated tests. The editor
  coordinates the active project, shared selection, playback and panel layout.
  Renderer tests share fixtures from `desktop-testing`.
- `desktop-ui-chat` provides the assistant-ui thread, message parts and external
  store adapter. Its controls come from `desktop-ui-kit`. The agent feature
  supplies ACP message snapshots, inquiry context and end-of-turn patch review
  actions.
- `desktop-services` owns the main-process MCP bridge, client registration,
  capture, sensors and saved-model delivery. The Electron shell supplies IPC,
  the active window and the application lifecycle. Starter documents ship as
  JSON in `apps/desktop/starter-models`.
- `evidence-ingestion` reads business text, contracts and blueprints and compiles
  reviewed drafts. `evidence-cel` owns expression analysis, evaluation and the
  time formulas used by ingestion and model mutations. Model-core re-exports
  the existing APIs for compatibility. Nx follows these re-exports, so changes
  in either library can still affect consumers of the model-core entry.
- `evidence-agent-sensors` runs native checks and produces reports. Its
  `/browser` entry exposes reports and summaries for the renderer.
  The agent's existing entry points forward their sensor APIs.
- `evidence-evals` owns the Promptfoo provider, example-backed fixtures and
  regression and capability suites. Its `scope:evals` may consume model, shared,
  API, Agent and MCP libraries. Production projects prohibit dependencies on
  `scope:evals`. The provider connects Pi to the MCP registry over the SDK’s
  in-memory transport. See the [evaluation guide](../libs/evidence-evals/README.md).
- `evidence-tools` is a universal domain library: one registry of validated
  patch/recipe operations and write-safety metadata. `evidence-mcp` serves
  these operations and the read tools to every Agent. The host owns approvals,
  atomic application, static guards and undo. Write operations are non-idempotent.
- `evidence-api` owns contract projection; it has no acceptance dependency and
  does not load the Bruno CLI or spawn `oasdiff`. `evidence-acceptance` depends
  on it and owns test compilation, HTTP execution, drift and native contract diff.
  Node callers use its root, `/runner` or `/commands`. API fixtures are shared through the
  test-only `evidence-api/testing` export.
- `evidence-acceptance` exposes `renderDeliverables`, acceptance renderers and
  typed contract comparison (`runDiff`). `evidence-api` exposes projection and
  context and optional deployment artifacts; it does not depend on the acceptance runtime.

## Common commands

```bash
pnpm desktop:check                           # package and verify desktop entries and template assets
pnpm install                                 # from the lockfile
pnpm install --frozen-lockfile               # dependency install in CI
pnpm api:setup                              # pinned oasdiff for API diff/tests
pnpm add --filter @evidence-poc/desktop zustand     # add a dep to one project
pnpm add -Dw vitest                          # add root dev tooling

nx graph                                     # dependency graph
nx run-many --target=lint --all              # what `pnpm lint` runs
nx run-many --target=build --all             # the app and every library
nx run-many --target=test --all              # every Vitest project
nx affected --target=test --base=main        # only what a branch touched
```

Root scripts are thin wrappers: `pnpm build`, `pnpm test`, `pnpm lint` all call
`nx run-many`, so the target graph — not the script — decides what runs. Use `pnpm desktop` for the modeling workbench and `pnpm docs:dev` for the user documentation site.

`apps/desktop` defines `prepare-oasdiff`, `build`, `package`, `verify-packaged`,
`make`, `nx-release-publish`, `start` and `typecheck`. Its release targets forward
the target architecture to Forge. `lint` and `test` are inferred from
`eslint.config.mjs` and `vitest.config.mts` by
`@nx/eslint/plugin` and `@nx/vitest`. Do not re-declare an inferred target — a
second definition silently wins and loses the per-file `test-ci--*` targets.

## Adding a library

```bash
pnpm exec nx g @nx/js:library libs/evidence-foo \
  --name=evidence-foo --importPath=@evidence-poc/evidence-foo \
  --bundler=tsc --unitTestRunner=vitest --linter=eslint \
  --tags=type:lib,layer:domain,platform:universal,scope:model
pnpm exec nx g @nx/react:library libs/desktop/feature-foo \
  --name=desktop-feature-foo --importPath=@evidence-poc/desktop-feature-foo \
  --bundler=none --unitTestRunner=vitest --component=false \
  --tags=type:lib,layer:feature,platform:browser,scope:desktop
pnpm exec nx sync
pnpm exec nx sync:check
```

`pnpm install` links the new workspace package and updates the lockfile. Nx's
TypeScript sync generator manages project references; do not hand-maintain a
second dependency graph. Check the `exports` source condition, `workspace:*`
dependencies in each consumer, the generated references, and the new project's
`nx.tags`. React library configs must repeat the source export condition and
apply `tools/eslint/browser-platform.mjs`; copy the established Feature config
rather than relying on the generator's generic Vite defaults.
