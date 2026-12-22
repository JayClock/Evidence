## Environment

The workspace uses Node.js and pnpm. `pnpm install` installs workspace dependencies. Nx provisions the pinned native `oasdiff` for tests that need it. Run `pnpm api:setup` separately only when invoking native API compatibility checks directly from a source checkout. HTTP acceptance uses Playwright API Testing with local Node fixtures and no browser binaries. No Go toolchain or Docker is required locally.

- The model checks, derived documents and API projection are TypeScript commands in `libs/`. See [ENVIRONMENT.md](ENVIRONMENT.md).
- There is no skill tree. The modeling instructions and the JSON Schemas ship inside the libraries that read them, so a project only holds its `.evidence/` sources and the desktop discovers no instructions from a working copy.

The [examples](docs/examples.en.md) are independent Git repositories. Run `pnpm examples:fetch` from the Evidence root to populate the ignored `examples/` directory at the revisions in `examples.lock.json`. Use `pnpm examples:fetch commodity-rfp` for a single workspace. Run `pnpm examples:fetch --check` to verify pinned revisions and clean working trees. Review and commit model changes in the corresponding example repository.

## Workspace

One pnpm workspace, two directories: `apps/` (runnable) and `libs/` (TypeScript libraries). Package-manager settings live in `pnpm-workspace.yaml`, not `.npmrc`.

- Declare a runtime dependency in the `package.json` of the project that imports it; the root manifest keeps dev tooling only.
- A dependency on a workspace package uses `workspace:*`.
- Workspace packages resolve from `src` through the `@evidence/source` export condition, so a bundler or test runner that omits it in `resolve.conditions` silently falls back to `dist`.
- `node_modules/.cache` holds build caches (Nx, Vite) and the provisioned `oasdiff` installation. After deleting `node_modules`, rerun `pnpm install` and the setup command for any optional tool you use.
- See [docs/workspace-layout.md](docs/workspace-layout.md) before adding a package or a target.

<!-- OPENWIKI:START -->

## OpenWiki

This repository has a generated `openwiki/` evidence index. It is optional just-in-time context, not required startup reading.

- Do not enumerate, preload, or search wikis at task start. Use retrieval when the user asks for it, when unfamiliar architecture or dependency behavior materially affects the task, or when source inspection leaves an important uncertainty. Stop once the question is grounded.
- When those conditions apply and OpenWiki retrieval tools are available, use `openwiki_search` for just-in-time context and `openwiki_read` for the relevant complete sections. If search returns `workspace_required`, ask which listed workspace to use and retry with its ID.
- Use `openwiki_list_workspaces` or `openwiki_list_wikis` when workspace membership itself needs to be discovered.
- If the retrieval tools are unavailable, read `openwiki/quickstart.md` and follow its links to the relevant pages.
- Treat source code and tests as authoritative. A brief's unknowns and review items are verification gaps, not automatic requirements.
- Prefer the narrowest quiet validation that proves the changed behavior. Preserve complete failure output.

Use the repository's documented maintenance process to refresh generated pages after source changes. Check its configuration and completed runs before relying on automatic updates. Do not hand-edit generated OpenWiki pages unless explicitly asked; prefer updating source code/docs and letting OpenWiki regenerate.

<!-- OPENWIKI:END -->
