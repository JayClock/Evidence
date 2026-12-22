# Contributing to Evidence

[中文](CONTRIBUTING.md) · [Documentation](https://evidence-modeling.github.io/Evidence/en/) · [Code of Conduct](CODE_OF_CONDUCT.md) · [Security Policy](SECURITY.md)

Contributions to code, documentation, runnable examples, and modeling evaluations are welcome. If you only want to explore an existing workspace, start with the [5-Minute Quickstart](https://evidence-modeling.github.io/Evidence/en/guide/quickstart).

## From issue to pull request

**Track progress in GitHub Issues.** Update completed criteria, verification results, blockers and next steps on the relevant task. Link commits or PRs. Summarize decisions and release outcomes on the parent issue and show the current stage on the project board. Keep the roadmap focused on goals, priorities and issue links. Skip separate local progress logs.

1. Search the [roadmap](ROADMAP.md#current-capabilities--upcoming-directions) and [tracking issues](https://github.com/evidence-modeling/Evidence/issues?q=is%3Aissue+label%3Aroadmap). Add a reproducible scenario and expected outcome to the relevant issue. Use a [feature request](https://github.com/evidence-modeling/Evidence/issues/new?template=feature_request.yml) for a new need and follow the [security policy](SECURITY.md) for private reports.
2. Maintainers use the [roadmap template](.github/ISSUE_TEMPLATE/roadmap_item.yml) to describe a user outcome, scope, open questions and acceptance criteria. Apply `priority:P0` through `priority:P2` and the relevant `area:*` labels. Add the parent and its sub-issues to [Evidence Roadmap](https://github.com/users/JayClock/projects/2). Use Status for the current stage and assign a milestone once the release scope is known.
3. Comment with your approach before picking up work. Use the [task template](.github/ISSUE_TEMPLATE/task.yml) for independently verifiable work. From the parent issue, choose **Add existing issue** to link it as a sub-issue. Record prerequisites and verification steps.
4. For PRs targeting `main`, use `Closes #123` for a completed sub-issue and `Refs #100` for its parent, substituting the real numbers. Include commands, results and coverage gaps. Use `Refs` for partial work so the task stays open.
5. Maintainers check the parent's acceptance criteria. After release, link the version and changelog, mark the item Shipped, close the parent and update both languages in the roadmap. If work pauses, explain why and what would allow it to resume.

---

## 1. Development Environment

### Prerequisites

- **Node.js**: `22.22.2` or newer in the `22.x` line
- **pnpm**: `12.16.1` (pinned via `packageManager` in `package.json`)
- **OS**: macOS (Apple Silicon / Intel), Linux x64, or Windows x64 (desktop packaging and packaged smoke verification require a display; Linux CI uses Xvfb)

### Workspace Setup

```sh
git clone https://github.com/evidence-modeling/Evidence.git
cd Evidence
pnpm install --frozen-lockfile
pnpm examples:fetch
pnpm api:setup          # Optional: required for direct source-checkout API diffs
pnpm nx build cli       # Builds the unified `evidence` CLI
pnpm docs:dev           # Starts the local bilingual VitePress documentation server
```

> [!NOTE]
>
> - `pnpm-workspace.yaml` sets `nodeLinker: hoisted` so Electron Forge can bundle runtime dependencies reliably.
> - Declare runtime dependencies in the `package.json` of the package that imports them; keep internal workspace dependencies on `workspace:*`.
> - Workspace libraries resolve directly from `src/` via the `@evidence/source` export condition. Custom bundlers or test runners that omit this condition silently fall back to `dist/`.
> - Deleting `node_modules` clears the cached `oasdiff` binary; rerun `pnpm install` and `pnpm api:setup` afterward. See [ENVIRONMENT.md](ENVIRONMENT.md) for full details.

---

## 2. Finding Your Way Around (C4 Single Source of Truth)

Container boundaries, library rings, and dependency edges across all 32 Nx projects (`apps/`, `libs/evidence-*`, `libs/desktop/*`) are maintained exclusively in the **LikeC4 model** rather than duplicated in prose tables:

- **Architecture & Pipeline Guides**: [System Architecture Overview (C4 Model)](https://evidence-modeling.github.io/Evidence/en/architecture/) (covering Schema & IO → Model & CEL → OpenAPI 3.1 Projection → Black-Box Acceptance).
- **C4 Model Source**: [docs/architecture/](docs/architecture/likec4.config.json) (run `npx likec4 start docs/architecture` to explore interactively).
- **Detailed Specs & Source Index**: [Workspace Layout & Import Rules](docs/workspace-layout.md), [API Projection Spec](docs/api-projection.md), [Desktop Architecture](apps/desktop/README.md), [Evaluation Guide](libs/evidence-evals/README.md), and [Source Wiki](openwiki/quickstart.md). Source code and tests remain the authoritative specification.

---

## 3. Verification Commands

Run the narrowest targeted check during iteration (for example `pnpm nx test cli`), then run the relevant gate commands before opening a PR:

| Command                                                | Scope                                                                             | Notes                                                                    |
| ------------------------------------------------------ | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| `pnpm check`                                           | Workspace-wide `lint` + `typecheck`                                               | Required for all TypeScript changes                                      |
| `pnpm test`                                            | Workspace-wide unit & integration tests                                           | Nx provisions `oasdiff` automatically                                    |
| `pnpm boundaries:drill`                                | Cross-layer dependency and forbidden-write checks                                 | Verifies architectural boundaries hold                                   |
| `pnpm c4:check && pnpm c4:test`                        | LikeC4 model, official bilingual interactive sites, PNG exports & Nx graph parity | Run `pnpm exec nx sync` after adding/removing packages or changing edges |
| `pnpm examples:verify`                                 | All example models, naming conventions, actions, and synced artifacts             | Required when modifying DSL, projections, or examples                    |
| `pnpm docs:build`                                      | Bilingual VitePress build and internal broken-link check                          | Required when editing `apps/docs/`; preview via `pnpm docs:preview`      |
| `pnpm desktop:package && pnpm desktop:verify-packaged` | Packaged desktop binary, ACP, and MCP smoke tests                                 | Requires a display; run before building installers                       |

> [!TIP]
> Preview the next desktop SemVer tag (`vX.Y.Z`) and release notes with `pnpm release:desktop:dry-run`. See [the desktop release workflow](.agents/skills/desktop-release/SKILL.md).

---

## 4. Modifying Prompts, Models, or Pi Runtime

Changes to prompts in `libs/evidence-agent`, default model presets, or the Pi runtime require running the Promptfoo suites documented in [libs/evidence-evals/README.md](libs/evidence-evals/README.md):

- **Regression & Capability**: `pnpm evals:regression` validates deterministic safety checks and independent rubric grading; use `pnpm evals:capability` for exploratory tasks and record pass rates, failed turns, and tool traces.
- **Instruction Ablation**: Run `pnpm evals:ablation` when trimming or rewriting prompt sections to compare guardrail integrity, pass rates, and token usage on the same model.
- **Three-Run Model Matrix**: Run `pnpm evals:matrix` before switching default models or upgrading Pi and review repeat stability, prompt-injection controls, and errors in Promptfoo or compare runs in Langfuse Experiments.
- **Trace feedback**: Open zero-score or `eval-candidate` traces in Langfuse and use **Add to Dataset** to collect candidates. Sanitize inputs and author independent assertions before adding a case to `capability`. See [docs/observability-langfuse.md](docs/observability-langfuse.md).

---

## 5. Commit Conventions & Documentation Sync

`pnpm install` sets up local Git hooks in development. If installation skips lifecycle scripts in an existing checkout, run `pnpm prepare`. On commit, `pre-commit` checks formatting and lints affected projects without rewriting files. It checks uncommitted changes, including unstaged edits. The `commit-msg` hook validates the message. If formatting fails, run `pnpm format`, review the changes, then stage them again. Run `pnpm format:check` to check the whole workspace.

Before a push, the hooks lint and typecheck changes against `origin/main` and verify module boundaries and C4 architecture. To run the Nx checks early, use `pnpm affected:check --base=origin/main`. Override the hook's base with `NX_BASE` as needed. For a WIP branch, `SKIP_PRE_PUSH=1 git push` skips the local push checks; PR CI still validates formatting, commit messages, global consistency, and static tasks for affected projects.

1. **Conventional Commits**: Follow [Conventional Commits](https://www.conventionalcommits.org/) (`feat(story): ...`, `fix(cli): ...`, `docs(site): ...`, `ci(docs): ...`). Desktop releases derive `apps/desktop/CHANGELOG.md` from these commit types.
2. **Keep Docs in Sync**:
   - Update both `/` and `/en/` pages under `apps/docs/` and `README*.md` in the same PR whenever user-facing CLI flags, DSL fields, shortcuts, AI/MCP settings, or telemetry options change.
   - For [example changes](docs/examples.en.md), create a branch in the example repository and refresh affected artifacts with `pnpm evidence export` and `pnpm evidence story --export` from the Evidence root, passing `--workspace <dir>`. Submit the example PR there. Once merged, update its full commit SHA in [examples.lock.json](examples.lock.json) in the Evidence PR. Run `pnpm examples:fetch`, `pnpm examples:fetch --check` and `pnpm examples:verify` against the new pin.
   - Do not hand-edit generated pages in `openwiki/`. Refresh them via `openwiki code --update --print` or the manual [OpenWiki Update workflow](.github/workflows/openwiki-update.yml).
3. **Pull Requests**: Branch off `main`, keep commits focused, and list the exact verification commands and results in [the PR template](.github/PULL_REQUEST_TEMPLATE.md).

---

## 6. Documentation Site Deployment

Pull requests trigger [the Docs workflow](.github/workflows/docs.yml) to run `pnpm examples:verify` and `pnpm docs:build` with strict dead-link checking. Merges to `main` automatically publish to GitHub Pages (configure **Settings → Pages → Build and deployment → Source → GitHub Actions** when enabling Pages for the first time).
