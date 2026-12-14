---
type: operation
title: Build, package and maintain Evidence
description: Workspace tooling, source resolution, architecture checks, desktop packaging and OpenWiki maintenance.
tags: [build, pnpm, nx, electron, ci, openwiki]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-14T00:42:48.498Z
sources:
  - id: openwiki-source-164e2da859b5277df81c7d94
    resource: repo://.github/workflows/ci.yml
  - id: openwiki-source-d558e38ccd1b08e055e4f3f5
    resource: repo://.github/workflows/docs.yml
  - id: openwiki-source-6d4b4e707b8d60b6ccfa3425
    resource: repo://.github/workflows/openwiki-update.yml
  - id: openwiki-source-afe88c3d8e9b032e5cd298f0
    resource: repo://.github/workflows/release-desktop.yml
  - id: openwiki-source-8037e2358a2c4f9b2c722a11
    resource: repo://AGENTS.md
  - id: openwiki-source-5466111549d3bdae4dce66a7
    resource: repo://apps/cli/package.json
  - id: openwiki-source-69d58f985d20203ea0c2f899
    resource: repo://apps/cli/src/router.ts
  - id: openwiki-source-b9c537cd7841c97272e0ebfa
    resource: repo://apps/desktop/forge.config.mjs
  - id: openwiki-source-de5c5760d707be19e09eb7e3
    resource: repo://apps/desktop/project.json
  - id: openwiki-source-c7aa761965d5a6a030c418b4
    resource: repo://apps/desktop/scripts/forge-run.mjs
  - id: openwiki-source-b5ea8c8713a5b04ee1c21d2d
    resource: repo://apps/desktop/vite.main.config.mjs
  - id: openwiki-source-5b2f4571b417c1f942c2db50
    resource: repo://apps/desktop/vite.preload.config.mjs
  - id: openwiki-source-15aba07b973e26bd886a7db3
    resource: repo://apps/desktop/vitest.config.mts
  - id: openwiki-source-18fab4844d8695b257bd644b
    resource: repo://docs/workspace-layout.md
  - id: openwiki-source-0c1cc5dc86ad401eb9678504
    resource: repo://ENVIRONMENT.md
  - id: openwiki-source-2fda883e9b76745f69f487f7
    resource: repo://eslint.config.mjs
  - id: openwiki-source-089e2bd2aace21171ae406bc
    resource: repo://libs/desktop/feature-canvas/eslint.config.mjs
  - id: openwiki-source-100de7a731086244071952a9
    resource: repo://libs/evidence-agent/package.json
  - id: openwiki-source-6c0fdf3558dd7a2667c2fc40
    resource: repo://libs/evidence-api/eslint.config.mjs
  - id: openwiki-source-0fed0c6d3790dbbccdddb73a
    resource: repo://libs/evidence-delivery-pipeline/src/githubWorkflows.ts
  - id: openwiki-source-7c4f607b2d42287b8ffedc0c
    resource: repo://libs/evidence-model-core/package.json
  - id: openwiki-source-36b616eafb8331e3eddb8d31
    resource: repo://libs/evidence-model-core/src/purity.spec.ts
  - id: openwiki-source-446d2e0ab37269b2e7ef6f6d
    resource: repo://libs/evidence-model-core/vitest.config.mts
  - id: openwiki-source-6ba748254f38112b13d529da
    resource: repo://nx.json
  - id: openwiki-source-5b54a58d1b51cd490b0e7162
    resource: repo://package.json
  - id: openwiki-source-40275cb92c3610938f16ade3
    resource: repo://pnpm-workspace.yaml
  - id: openwiki-source-4f038bcb011ca31e113f59e3
    resource: repo://tools/architecture/check-c4-drift.mjs
  - id: openwiki-source-da160bc746274a42e9362b92
    resource: repo://tools/architecture/sync-architecture.mjs
  - id: openwiki-source-04d439a4726a77f120e211e4
    resource: repo://tools/eslint/browser-platform.mjs
  - id: openwiki-source-81d9524eebd2cd59365fae53
    resource: repo://tools/eslint/react-browser-project.mjs
  - id: openwiki-source-cf3107ea0c52b904c7f45522
    resource: repo://tools/eslint/standard-project.mjs
  - id: openwiki-source-03b697fde431821529cace7f
    resource: repo://tools/vitest/project-config.mjs
  - id: openwiki-source-d8dbf281c85f8a886745ac24
    resource: repo://tools/workspace-rules/boundary-drill.mjs
  - id: openwiki-source-df1e4d0dc0a35c64fd0e652b
    resource: repo://tsconfig.base.json
generated: { by: "pi", at: "2026-12-14T00:42:48.498Z" }
---

# Build, package and maintain Evidence

Use Node 22 and the root-pinned pnpm 12.16.1 / Nx 23.2.0 workspace. `pnpm install` installs the dependencies; Nx provisions pinned native oasdiff 1.38.0 for tests that need it. Run `pnpm api:setup` before direct compatibility checks or raw Vitest runs that use the comparator. Acceptance uses Playwright API Testing without browser binaries; Bruno is optional debugging output. No Go or Docker is required locally. Generated workspace CI can use the official oasdiff and Schemathesis actions; there is no local `evidence fuzz` runner or `fuzz:setup` command in this tree.

## Dependencies and CI

The hoisted linker supports Forge's flora-colossus traversal, and exotic subdependencies are allowed for electron-winstaller's Git dependency. Workspace configuration explicitly decides which dependency lifecycle scripts run and exempts exact Pi SDK versions from the release-age policy. Every importing project declares its dependencies (workspace packages use `workspace:*`). Nx dependency checks catch undeclared or unused packages that hoisting could otherwise hide.

`@evidence/source` resolves workspace sources before the built entry when configured in TypeScript/Vite/Vitest. Shared Vitest presets select Node or browser entries. Missing source conditions can fall back to `dist`. Nx infers TypeScript build and typecheck, ESLint lint and Vitest test targets. Tests depend on upstream builds; production inputs exclude tests and lint configuration, while shared ESLint files invalidate caches. Root Evidence and CLI convenience scripts execute `apps/cli/dist/cli.js` after CLI build. Boundary lint checks app/layer/platform/surface/scope direction; browser rules ban Node built-ins and Node package roots except the explicitly browser-safe entries. `pnpm boundaries:drill` proves the lint rules reject temporary invalid probes and cleans up afterwards. Bundle-purity tests provide an independent check for model packages.

Repository CI has static quality (architecture and boundary checks, lint and types), unit tests with Nx-managed provisioning, and desktop build. `pnpm exec nx sync` validates the LikeC4 model and generates the snapshot plus 14 bilingual SVGs. `pnpm c4:check` and `pnpm c4:test` guard project tags, dependencies and rendered data; Docs CI verifies architecture and tutorial artifacts before building and deploying VitePress to GitHub Pages.

## Desktop packaging

Desktop's Nx Forge wrapper prepares platform-appropriate native oasdiff and includes it plus its license in the packaged app. Forge builds main, preload, headless and renderer entrypoints with ASAR and keeps Electron's RunAsNode enabled for the headless ACP and MCP paths. Main Vite selects the Node platform for CJS `import.meta.url` and preload pins `preload.js`. Post-package checks cover runtime assets, native oasdiff, template files and the bundled entrypoints; `verify-packaged` exercises the packaged app. Makers cover Squirrel, ZIP, DMG, RPM and DEB; signing and macOS notarization use supplied credentials. `postMake` stages results by target. The release workflow verifies, prepares, builds across platform targets, then aggregates release checksums.

## OpenWiki maintenance

The workflow pins OpenWiki 0.9.0, checks out full Git history, and currently runs by manual dispatch because the schedule is paused. It removes transient run state before opening a generated-documentation PR. A host run uses begin, plan, individual page jobs and finish; OpenWiki owns generated index, Claims and provenance. Do not hand-edit generated metadata or assume CI refreshed a page.

See [workspace architecture](../architecture/overview.md), [verification](../testing/verification-strategy.md) and [CLI governance](../workflows/cli-governance.md).
