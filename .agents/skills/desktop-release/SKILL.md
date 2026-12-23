---
name: desktop-release
description: Preview, package, verify, publish or troubleshoot the Evidence Modeling Electron desktop release. Use for 发布桌面端、打桌面安装包、准备发版 or release desktop. Model contract exports and npm package releases have separate workflows.
---

Run from the repository root with Node 22 and the pinned pnpm. Determine the requested mode and version specifier. Use Conventional Commits by default. Accept an explicit `patch`, `minor`, `major`, SemVer, or a prerelease such as `preminor --preid rc`. For the npm CLI, use the [CLI release skill](../cli-release/SKILL.md).

### Preview

Synchronize `v*.*.*` tags. Run `pnpm nx release [specifier] [--preid rc] --groups=desktop --skip-publish --dry-run`. Add `--first-release` only if no local or remote desktop release tags exist. Report the proposed version, tag, changed paths and changelog from Nx. Repeat with the exact SemVer before approval. A preview on a feature branch or dirty tree is valid.

### Local installer

Run `pnpm desktop:package`, `pnpm desktop:verify-packaged`, then `pnpm desktop:make -- --skip-package` on the target OS. Run `node .github/scripts/release/desktop-release.mjs verify-local` to recompute SHA-256. Return the installer paths and hashes from `apps/desktop/out/release/<platform>-<arch>/`. For an explicit architecture, forward `-- --arch=<arch>` to each Nx target and pass `<platform>-<arch>` to the verifier. See [architecture.md](references/architecture.md) for runner and Fuses constraints.

### Release

1. Run `pnpm release:preflight desktop <version>` with the exact previewed version on clean `main`. Use a separate clean checkout rather than removing local files. Repeat preview and checks if HEAD, remote main, tags or release parameters change.
2. Run `pnpm nx run desktop:lint`, `pnpm nx run desktop:typecheck` and `pnpm test:desktop` in order. Use the local installer checks when the user requests a local rehearsal.
3. Pause before changing Git history. Show current and target versions, tag, baseline SHA, planned paths and changelog preview. Explain that pushing the tag builds macOS arm64/x64, Windows x64 and Linux x64, then publishes the draft on successful asset verification. For a draft-only rehearsal use `workflow_dispatch` with `draft=true`. Obtain confirmation for the displayed release.
4. Repeat the approved Nx preview command with only `--dry-run` removed. Keep `--groups=desktop --skip-publish`. Inspect `git show --stat HEAD` and verify that the annotated tag resolves to that commit and the manifest carries the confirmed version. Push `git push --no-follow-tags origin main`, then `git push --no-follow-tags origin "refs/tags/$tag"` for the approved `v<version>` only. Leave `pnpm nx release publish --groups=desktop` to the release workflow.
5. Find the approved tag with `gh run list --workflow release-desktop.yml --event push --commit <sha>`, then `gh run watch <run-id> --exit-status`. Run `node .github/scripts/release/desktop-release.mjs verify-published vX.Y.Z` to check the nine assets and combined checksum. Report the run, draft/public state and checksums. Without `gh`, use [Actions](https://github.com/evidence-modeling/Evidence/actions/workflows/release-desktop.yml) and [Releases](https://github.com/evidence-modeling/Evidence/releases). See [signing-and-rollback.md](references/signing-and-rollback.md) for recovery.
