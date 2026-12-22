---
name: desktop-release
description: Preview, package, verify, publish or troubleshoot the Evidence Modeling Electron desktop release. Use for 发布桌面端、打桌面安装包、准备发版 or release desktop. Model contract exports and npm package releases have separate workflows.
---

Run from the repository root with Node 22 and the pinned pnpm. Determine the requested mode and version specifier. Use Conventional Commits by default. Accept an explicit `patch`, `minor`, `major`, SemVer, or a prerelease such as `preminor --preid rc`. For the npm CLI, use the [CLI release skill](../cli-release/SKILL.md).

### Preview

Run `pnpm release:desktop:dry-run [specifier] [--preid rc]`. The script runs the real Nx dry run and prints JSON with the proposed version, tag, changed paths, changelog and release readiness. Report blockers independently of the preview. A preview on a feature branch or dirty tree is valid.

### Local installer

Run `pnpm desktop:package`, `pnpm desktop:verify-packaged`, then `pnpm desktop:make -- --skip-package` on the target OS. Run `node .agents/skills/desktop-release/scripts/verify-release.mjs` to recompute SHA-256. Return the installer paths and hashes from `apps/desktop/out/release/<platform>-<arch>/`. For an explicit architecture, forward `-- --arch=<arch>` to each Nx target and pass `--target=<platform>-<arch>` to the verifier. See [architecture.md](references/architecture.md) for runner and Fuses constraints.

### Release

1. Run `node .agents/skills/desktop-release/scripts/preflight.mjs [specifier] [--preid rc] --require-ready`. Resolve reported branch, remote, source, toolchain or tag conflicts before publishing. Preserve local research directories. Re-run the preflight if HEAD, remote main, tags or release parameters change.
2. Run `pnpm boundaries:drill`, `pnpm api:setup`, `pnpm nx run desktop:typecheck` and `pnpm test:desktop` in order. Use the local installer checks when the user requests a local rehearsal.
3. Pause before changing Git history. Show current and target versions, tag, baseline SHA, planned paths and changelog preview. Explain that pushing the tag builds macOS arm64/x64, Windows x64 and Linux x64, then publishes the draft on successful asset verification. For a draft-only rehearsal use `workflow_dispatch` with `draft=true`. Obtain confirmation for the displayed release.
4. Execute `pnpm nx release` with the JSON `releaseArgs` as-is (`--skip-publish` and `--yes` are mutually exclusive). Inspect `git show --stat HEAD` and verify that the annotated tag resolves to that commit and the manifest carries the confirmed version. Push with `git push origin main --follow-tags` after checking that only the confirmed release tag will be sent. If there are unrelated unpublished annotated tags, push `main` and the single confirmed tag explicitly.
5. Run `node .agents/skills/desktop-release/scripts/verify-release.mjs --tag vX.Y.Z --watch`. Report the completed run, draft/public state and checksums. When `ghAvailable` is false, return the [Actions run list](https://github.com/evidence-modeling/Evidence/actions/workflows/release-desktop.yml) and [Releases](https://github.com/evidence-modeling/Evidence/releases). Have the operator check both macOS DMG/ZIP pairs, Windows EXE/NuGet/RELEASES, Linux DEB/RPM and the combined SHA-256 file. Use [signing-and-rollback.md](references/signing-and-rollback.md) for signing failures and authorized recovery.
