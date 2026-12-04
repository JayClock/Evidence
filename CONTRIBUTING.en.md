# Contributing to Evidence Framework

[中文](CONTRIBUTING.md) · [Documentation](https://jayclock.github.io/Evidence/en/) · [Code of Conduct](CODE_OF_CONDUCT.md) · [Security Policy](SECURITY.md)

Contributions to code, documentation, runnable examples, and modeling evaluations are welcome. If you only want to explore an existing workspace, start with the [5-Minute Quickstart](https://jayclock.github.io/Evidence/en/guide/quickstart).

---

## 1. Development Environment

### Prerequisites

- **Node.js**: `22.22.2` or newer in the `22.x` line
- **pnpm**: `12.16.1` (pinned via `packageManager` in `package.json`)
- **OS**: macOS (Apple Silicon / Intel), Linux x64, or Windows x64 (desktop packaging and packaged smoke verification require a display; Linux CI uses Xvfb)

### Workspace Setup

```sh
git clone https://github.com/JayClock/Evidence.git
cd Evidence
pnpm install --frozen-lockfile
pnpm api:setup          # Downloads, checksum-verifies, and caches pinned native oasdiff
pnpm nx build cli       # Builds the unified `evidence` CLI
pnpm docs:dev           # Starts the local bilingual VitePress documentation server
```

> [!NOTE]
>
> - `pnpm-workspace.yaml` sets `nodeLinker: hoisted` so Electron Forge can bundle runtime dependencies reliably.
> - Declare runtime dependencies in the `package.json` of the package that imports them; keep internal workspace dependencies on `workspace:*`.
> - Workspace libraries resolve directly from `src/` via the `@evidence-poc/source` export condition. Custom bundlers or test runners that omit this condition silently fall back to `dist/`.
> - Deleting `node_modules` clears the cached `oasdiff` binary; rerun `pnpm install` and `pnpm api:setup` afterward. See [ENVIRONMENT.md](ENVIRONMENT.md) for full details.

---

## 2. Finding Your Way Around

| Area                                                       | Responsibility                                                                                                                    | Reference                                                                         |
| ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `apps/cli/`                                                | Unified `evidence` CLI router and reporters (`init`, `check`, `story`, `test`, `export`, `diff`, `compile`, `inspect`, `lineage`) | [CLI Reference](https://jayclock.github.io/Evidence/en/reference/cli)             |
| `apps/desktop/`                                            | Electron host (`main/`, `preload/`, `renderer/`) and Forge build configuration                                                    | [Desktop Architecture](apps/desktop/README.md)                                    |
| `apps/docs/`                                               | Bilingual VitePress handbook (Diátaxis structure)                                                                                 | [Workspace Layout](docs/workspace-layout.md)                                      |
| `libs/evidence-schema/`                                    | Fulfillment Modeling v9 AST, Zod validators, and published JSON Schemas                                                           | [JSON Schemas](libs/evidence-schema/schemas)                                      |
| `libs/evidence-model-core/`                                | Domain graph, static consistency checks, CEL sample oracle, typed model operators, and lineage                                    | [Source Wiki](openwiki/quickstart.md)                                             |
| `libs/evidence-cel/`                                       | Server-side CEL evaluator and expression validator                                                                                | —                                                                                 |
| `libs/evidence-api/`                                       | OpenAPI 3.1 projection, HAL/HAL-FORMS hypermedia, and deployment overlays                                                         | [API Projection Spec](docs/api-projection-v6.md)                                  |
| `libs/evidence-acceptance/`                                | Acceptance suite compilation, HTTP runner, Regression/DoD gates, and `oasdiff` wrapper                                            | [Acceptance Setup](libs/evidence-acceptance/README.md)                            |
| `libs/evidence-tools/`, `evidence-mcp/`, `evidence-agent/` | Shared model operators, MCP stdio bridge, built-in Pi/ACP runtime, prompts, story projector, and OTLP telemetry                   | [MCP Tools Reference](https://jayclock.github.io/Evidence/en/reference/mcp-tools) |
| `libs/evidence-evals/`                                     | Promptfoo regression, capability, instruction ablation, and model matrix suites                                                   | [Evaluation Guide](libs/evidence-evals/README.md)                                 |
| `libs/desktop/*`                                           | IPC contracts, main-process services, canvas/story UI libraries, and desktop test helpers                                         | —                                                                                 |

Use [openwiki/quickstart.md](openwiki/quickstart.md) to trace an implementation flow from save/simulation to API projection or MCP tool execution. Source code and tests remain the authoritative specification.

---

## 3. Verification Commands

Run the narrowest targeted check during iteration (for example `pnpm nx test cli`), then run the relevant gate commands before opening a PR:

| Command                                                | Scope                                                                   | Notes                                                               |
| ------------------------------------------------------ | ----------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `pnpm check`                                           | Workspace-wide `lint` + `typecheck`                                     | Required for all TypeScript changes                                 |
| `pnpm test`                                            | Workspace-wide unit & integration tests                                 | Requires `pnpm api:setup` beforehand                                |
| `pnpm boundaries:drill`                                | Cross-layer dependency and forbidden-write checks                       | Verifies architectural boundaries hold                              |
| `pnpm nx build cli && pnpm examples:verify`            | All 7 example models, naming conventions, actions, and synced artifacts | Required when modifying DSL, projections, or examples               |
| `pnpm docs:build`                                      | Bilingual VitePress build and internal broken-link check                | Required when editing `apps/docs/`; preview via `pnpm docs:preview` |
| `pnpm desktop:package && pnpm desktop:verify-packaged` | Packaged desktop binary, ACP, and MCP smoke tests                       | Requires a display; run before building installers                  |

> [!TIP]
> Preview the next desktop SemVer tag (`vX.Y.Z`) and release notes with `pnpm release:desktop:dry-run`. See [the desktop release workflow](.agents/skills/desktop-release/SKILL.md).

---

## 4. Modifying Prompts, Models, or Pi Runtime

Changes to prompts in `libs/evidence-agent`, default model presets, or the Pi runtime require running the Promptfoo suites documented in [libs/evidence-evals/README.md](libs/evidence-evals/README.md):

- **Regression & Capability**: `pnpm evals:regression` validates deterministic safety checks and independent rubric grading; use `pnpm evals:capability` for exploratory tasks and record pass rates, failed turns, and tool traces.
- **Instruction Ablation**: Run `pnpm evals:ablation` when trimming or rewriting prompt sections to compare guardrail integrity, pass rates, and token usage on the same model.
- **Three-Run Model Matrix**: Run `pnpm evals:matrix` before switching default models or upgrading Pi (`pass@3`, `pass^3`, prompt-injection controls, execution errors, and grader errors).
- **Trace Import**: Run `pnpm evals:import-traces --tag eval-candidate` to turn opted-in zero-score traces into reviewable Promptfoo drafts, sanitize business inputs, and author explicit expectations before promoting to `capability`. See [docs/observability-langfuse.md](docs/observability-langfuse.md).

---

## 5. Commit Conventions & Documentation Sync

1. **Conventional Commits**: Follow [Conventional Commits](https://www.conventionalcommits.org/) (`feat(story): ...`, `fix(cli): ...`, `docs(site): ...`, `ci(docs): ...`). Desktop releases derive `apps/desktop/CHANGELOG.md` from these commit types.
2. **Keep Docs in Sync**:
   - Update both `/` and `/en/` pages under `apps/docs/`, `README*.md`, and affected `examples/` in the same PR whenever user-facing CLI flags, DSL fields, shortcuts, AI/MCP settings, or telemetry options change.
   - Re-run `pnpm evidence export` and `story --export` when models or projections change so `pnpm examples:verify` stays green.
   - Do not hand-edit generated pages in `openwiki/`. Refresh them via `openwiki code --update --print` or the manual [OpenWiki Update workflow](.github/workflows/openwiki-update.yml).
3. **Pull Requests**: Branch off `main`, keep commits focused, and list the exact verification commands and results in [the PR template](.github/PULL_REQUEST_TEMPLATE.md).

---

## 6. Documentation Site Deployment

Pull requests trigger [the Docs workflow](.github/workflows/docs.yml) to run `pnpm examples:verify` and `pnpm docs:build` with strict dead-link checking. Merges to `main` automatically publish to GitHub Pages (configure **Settings → Pages → Build and deployment → Source → GitHub Actions** when enabling Pages for the first time).
