---
name: cli-release
description: Preview, package, rehearse, publish, verify or recover a release of the Evidence CLI npm package (@evidence-modeling/cli). Use for 发布 CLI、发 npm 包、CLI 发版 or CLI release. Not for desktop installers or evidence export of model contracts.
---

Run from the repository root with Node.js 22.22.2 or later in the 22.x line and the pnpm version pinned in `package.json`. The [CLI release runbook](../../../.github/cli-release.md) owns npm setup and recovery. Use the scoped Nx commands and [Release CLI workflow](../../../.github/workflows/release-cli.yml); do not publish from the local checkout. For a combined desktop and CLI release, use the [desktop skill](../desktop-release/SKILL.md) separately.

### Preview

1. Check the CLI manifest version and local and remote `cli-v*.*.*` tags. Use `--first-release` only if this is the first CLI release; desktop tags do not count. Synchronize missing tags before deriving a version.
2. Run `pnpm nx release <version> --groups=cli --skip-publish --dry-run`, adding `--first-release` when applicable. If no version was requested, omit the specifier for the Conventional Commits preview; if it proposes no version, ask for one. Use an exact SemVer for the remaining steps.
3. Report the proposed `cli-v<version>` tag, changelog preview, changed files and npm dist-tag (`next` for prereleases, `latest` for stable versions). A dry run does not prove that npm credentials, packaging or CI are ready.

### Rehearse without publishing

Run `pnpm install --frozen-lockfile`, `pnpm nx run cli:stage-packages`, `pnpm nx release publish --groups=cli --dry-run` and `pnpm nx run cli:smoke-tarball`. The smoke test installs the staged tarball into an isolated prefix and fetches its runtime dependencies, including the pinned official oasdiff, from public npm. It checks the native version and runs `evidence diff` and HTTP acceptance without publishing or downloading Playwright browsers. Report the CLI tarball and `SHA256SUMS.txt` in `dist/npm-release/tarballs/`. Staging uses the version in `apps/cli/package.json`.

For a cross-platform rehearsal, dispatch `release-cli.yml` on the desired ref with `dry_run=true` (for example, `gh workflow run release-cli.yml --ref main -f dry_run=true`). Report the run and the `cli-tarballs` artifact; a successful rehearsal skips npm and GitHub release publication.

### Publish

1. Use a clean `main` checkout and confirm it matches freshly fetched `origin/main` from `evidence-modeling/Evidence`. Preserve untracked local material by using a separate clean checkout if needed. Confirm CI is green and use the rehearsal to check packaging and installation. Confirm that the GitHub `npm` environment and the trusted publisher for `@evidence-modeling/cli` (or first-publish bootstrap) are configured per the runbook. Do not ask for credentials in chat.
2. Run `pnpm nx run cli:release-preflight -- <version>` as a logged-in npm release maintainer. It checks tag and registry conflicts, npm permissions and local staging at the on-disk version; it cannot verify CI's publishing credentials. Run the scoped Nx dry run again with the exact candidate. Record the CLI's current `latest` dist-tag before a prerelease so it can be checked afterward. Resolve blockers; rerun preflight and preview if the baseline, relevant tags or version change.
3. **Pause for explicit confirmation before creating a release commit or tag.** Show the baseline SHA, current and proposed version, exact tag, changed files, changelog and npm dist-tag. Explain that pushing the tag starts the public workflow: publish `@evidence-modeling/cli`, then publish GitHub release notes and checksums. Only proceed if the operator approves the displayed release and tag push.
4. Run the same scoped Nx command with `--dry-run` removed and `--skip-publish` retained. Inspect the release commit, `apps/cli/package.json` and `apps/cli/CHANGELOG.md`; confirm `git rev-parse "cli-v<version>^{commit}"` resolves to that commit. Stop on unexpected changes, including any desktop file. Push `main` with `git push --no-follow-tags origin main`, then push only the confirmed tag with `git push --no-follow-tags origin "refs/tags/$tag"` (`tag` is the approved `cli-v<version>`). Leave live `pnpm nx release publish --groups=cli` to the `publish-npm` job. Do not publish locally or push all tags.

### Verify or recover

- Find the tag-triggered run for the confirmed release commit in [Actions](https://github.com/evidence-modeling/Evidence/actions/workflows/release-cli.yml). Watch it with `gh run watch <run-id> --exit-status` or use the Actions UI; report environment approval waits rather than claiming success. Confirm that `publish-npm` and `github-release` completed successfully, not merely that the workflow was green (dry runs skip both).
- Verify the matching [GitHub Release](https://github.com/evidence-modeling/Evidence/releases) has the correct prerelease status and `SHA256SUMS.txt` matches the tested `cli-tarballs` artifact. The GitHub Release attaches the checksum file, not the tarball, and must not replace desktop as GitHub's Latest release.
- Against `https://registry.npmjs.org`, check the exact published version and expected dist-tag on `@evidence-modeling/cli`. For a prerelease, check that `latest` stayed unchanged, including if it was absent. From outside the checkout run `npx --yes --registry=https://registry.npmjs.org @evidence-modeling/cli@<version> --version` and confirm the reported version. Report the run and release links, npm version, dist-tag and verification result.
- If a release job fails, inspect it and use the runbook to rerun against the **same staged artifact**. A different artifact requires a new version. Get separate approval before deprecating a version or moving a dist-tag; do not unpublish, overwrite a version or force-push a tag.
