# CLI release runbook

The public npm package is `@evidence-modeling/cli`; its executable is `evidence`.
The public packages use the `@evidence-modeling` npm organization. The internal
workspace packages remain private under `@evidence`. Only the seven tarballs
created by `pnpm release:cli:stage` are publishable. For agent-assisted releases,
use the [CLI release skill](../.agents/skills/cli-release/SKILL.md).

## Rehearse without publishing

Run from a clean checkout with Node.js 22.22.2 or later and the pinned pnpm:

```sh
pnpm install --frozen-lockfile
pnpm release:cli:stage
pnpm release:cli:smoke
```

The smoke script publishes to an ephemeral **loopback** registry, installs only
the main package in an isolated global prefix, and exercises native `diff` and
HTTP `test` outside the checkout. Only `@evidence-modeling` resolves to loopback;
third-party dependencies come directly from npm. No browsers are downloaded. The
GitHub `Release CLI` workflow also runs this check on Linux, macOS, Windows, and
Alpine Linux; dispatch it with **dry_run** enabled to rehearse that matrix. The
artifacts contain the seven `.tgz` files and `SHA256SUMS.txt`.

## Configure npm and create a release

1. In `evidence-modeling/Evidence`, protect the GitHub environment named `npm` with
   reviewers and allow only `cli-v*` tags to deploy to it.
2. Configure a [trusted publisher](https://docs.npmjs.com/trusted-publishers) for
   **each** of the seven npm packages: GitHub owner `evidence-modeling`, repository
   `Evidence`, workflow filename `release-cli.yml`, environment `npm`. Use a
   GitHub-hosted runner. If a package must be published once before its trusted
   publisher can be configured, temporarily set a narrowly scoped granular
   `NPM_TOKEN` in the `npm` environment with permission to publish and bypass
   2FA for the required packages. Remove the secret after all trusted publishers
   are configured. Both paths use npm provenance.
3. Log into npm as a release maintainer and run preflight against the proposed
   version. It checks git tag conflicts, npm scope membership and existing package
   write access, version conflicts, and local packaging. It does not prove that
   CI's trusted publisher or token is configured correctly.

   ```sh
   pnpm release:cli:preflight 0.1.0-rc.1
   pnpm nx release 0.1.0-rc.1 --groups=cli --first-release --skip-publish --dry-run
   ```

4. Remove `--dry-run` when ready; include `--first-release` only for the first
   release. Review the version in `apps/cli/package.json`, the matching section
   in `apps/cli/CHANGELOG.md`, and the generated `cli-v<version>` tag. Push the
   release commit and then push that tag to start the workflow. Do not use `nx
release publish` or publish directly from `apps/cli`.

The workflow verifies the tag, stages the packages, and publishes the six native
packages before the main CLI. All seven get `next` for prereleases, or `latest`
for stable releases. After the first prerelease, check both the installation and
that `latest` did not change:

```sh
npx @evidence-modeling/cli@next --version
npm dist-tag ls @evidence-modeling/cli
```

The workflow creates a GitHub Release with the CLI changelog section and checksums.
It does not replace desktop as the repository's GitHub “Latest” release.

## Coordinating a desktop release

Publish an engine change under its own `cli-v…` tag before pushing the desktop
`v…` tag. Desktop-only fixes do not need a new CLI release. Both RCs are
prereleases, not `latest`. To rehearse the public binding after the CLI is
available, run `pnpm nx run cli:stage-host`, then run the following from the
repository root (use `false` for a stable desktop):

```sh
node --input-type=module -e "import { bindPublishedCli } from './tools/cli-release/desktop-binding.mjs'; console.log(await bindPublishedCli(true))"
```

If the host differs, publish a new CLI or restore the matching engine inputs.
Do not retag an existing package or substitute a local CLI. The desktop release
workflow repeats this check before preparing a public release. A draft-only or
artifact-only rehearsal does not prove the public CLI is available.

## Recover from a partial or faulty release

- For a partial publish, rerun the failed job against the **same** staged
  artifact. Already-published tarballs are skipped only if their npm integrity
  matches. A different artifact requires a new version; do not overwrite a
  version or force-push a release tag.
- If a published CLI is faulty, deprecate that exact version and prepare a
  patch. If `latest` points to the faulty version, move that tag back to the
  last known-good stable version while the fix is prepared:

  ```sh
  npm deprecate '@evidence-modeling/cli@<bad-version>' 'Critical bug: upgrade to <fixed-version>'
  npm dist-tag add '@evidence-modeling/cli@<last-good-version>' latest
  ```

  Wrap these commands in the usual release approval process. Do not unpublish
  packages. These response commands are not executed automatically by CI.
