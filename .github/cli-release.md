# CLI release runbook

The only package this workflow publishes is `@evidence-modeling/cli`; its
executable is `evidence`. Internal workspace packages under `@evidence` remain
private. The CLI depends on `@oasdiff/oasdiff@1.46.0` from npm, which installs its
own optional platform binary. For agent-assisted releases, use the
[CLI release skill](../.agents/skills/cli-release/SKILL.md).

## Rehearse without publishing

Run from a clean checkout with Node.js 22.22.2 or later and the pinned pnpm:

```sh
pnpm install --frozen-lockfile
pnpm nx run cli:stage-packages
pnpm nx release publish --groups=cli --dry-run
pnpm nx run cli:smoke-tarball
```

The publish preview verifies the staged tarball against `SHA256SUMS.txt` and
prints the package, version and npm dist-tag without contacting npm. It does
not build or replace the tarball. The smoke test independently checks the
checksum, then installs the staged CLI tarball
into an isolated global prefix. It downloads runtime dependencies, including
native oasdiff, from the public npm registry with optional dependencies enabled
and lifecycle scripts disabled. It verifies the native oasdiff version and
exercises `diff` and HTTP `test` outside the checkout. It does not publish or
download browsers. The GitHub `Release CLI` workflow runs this check on Linux,
macOS, Windows, and Alpine Linux; dispatch it with **dry_run** enabled to rehearse
that matrix. The `cli-tarballs` artifact contains one `.tgz` and `SHA256SUMS.txt`.

## Configure npm and create a release

1. In `evidence-modeling/Evidence`, protect the GitHub environment named `npm` with
   reviewers and allow only `cli-v*` tags to deploy to it.
2. Configure a [trusted publisher](https://docs.npmjs.com/trusted-publishers) for
   `@evidence-modeling/cli`: GitHub owner `evidence-modeling`, repository
   `Evidence`, workflow filename `release-cli.yml`, environment `npm`. Use a
   GitHub-hosted runner. If the CLI must be published once before its trusted
   publisher can be configured, temporarily set a narrowly scoped granular
   `NPM_TOKEN` in the `npm` environment with permission to publish the CLI and
   bypass 2FA. Remove the secret after the trusted publisher is configured.
   Both paths use npm provenance.
3. Synchronize the CLI tags and preview with Nx. On a clean `main`, run the
   separate preflight with the exact version from the preview. It checks the
   remote baseline, CLI tags and public registry without requiring npm login.
   It does not build a package or verify CI's publishing permissions. Rehearse
   the package separately as described above.

   ```sh
   pnpm nx release 0.1.0-rc.2 --groups=cli --skip-publish --dry-run
   pnpm release:preflight cli 0.1.0-rc.2
   ```

4. After approval, repeat the exact Nx command without `--dry-run`, keeping
   `--skip-publish`. Review `apps/cli/package.json`, the matching section
   in `apps/cli/CHANGELOG.md`, and the generated `cli-v<version>` tag. Push the
   release commit and then push only that tag to start the workflow. Never
   publish from `apps/cli` or run a live publish locally.

After all smoke tests pass, the workflow downloads the original artifact and
runs `pnpm nx release publish --groups=cli`. It verifies the tag and checksum
and publishes the tested CLI tarball with `next`
for prereleases or `latest` for stable releases. After publishing a prerelease,
check the installation and confirm that `latest` did not change:

```sh
npx @evidence-modeling/cli@next --version
npm dist-tag ls @evidence-modeling/cli
```

The workflow creates a GitHub Release with the CLI changelog section and checksums.
It does not replace desktop as the repository's GitHub “Latest” release.

## Coordinating a desktop release

Nx generates a separate changelog for each product. Use `fix(cli)` or
`feat(desktop)` to address one audience, or `fix(cli,desktop)` for both.
An explicit product scope takes precedence over file paths. For other scopes
and unscoped commits, Nx includes changes to each product's app and libraries.
Shared engine changes, starter models and the delivery resource manifest reach
both products. Root files, docs and evaluation tooling alone add no entries.

Publish an engine change under its own `cli-v…` tag before pushing the desktop
`v…` tag. Desktop-only fixes do not need a new CLI release. Both RCs are
prereleases, not `latest`. To rehearse the public binding after the CLI is
available, run `pnpm nx run cli:stage-host`, then run the following from the
repository root (use `false` for a stable desktop):

```sh
node --input-type=module -e "import { bindPublishedCli } from './apps/cli/scripts/desktop-binding.mjs'; console.log(await bindPublishedCli(true))"
```

If the host differs, publish a new CLI or restore the matching engine inputs.
Do not retag an existing package or substitute a local CLI. The desktop release
workflow repeats this check before preparing a public release. A draft-only or
artifact-only rehearsal does not prove the public CLI is available.

## Recover from an interrupted or faulty release

- If a release job fails, rerun it against the **same** staged artifact. If the
  CLI version is already on npm, the publish job accepts it only when the npm
  integrity matches the staged tarball. A different artifact requires a new
  version; do not overwrite a version or force-push a release tag.
- If a published CLI is faulty, deprecate that exact version and prepare a
  patch. If `latest` points to the faulty version, move that tag back to the
  last known-good stable version while the fix is prepared:

  ```sh
  npm deprecate '@evidence-modeling/cli@<bad-version>' 'Critical bug: upgrade to <fixed-version>'
  npm dist-tag add '@evidence-modeling/cli@<last-good-version>' latest
  ```

  Wrap these commands in the usual release approval process. Do not unpublish
  packages. These response commands are not executed automatically by CI.
