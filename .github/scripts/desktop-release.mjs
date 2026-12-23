import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import {
  targets,
  verifyLocal,
} from '../../apps/desktop/scripts/release-assets.mjs';

const env = process.env;
const manual = env.GITHUB_EVENT_NAME === 'workflow_dispatch';
const tag = manual ? env.INPUT_TAG : env.GITHUB_REF_NAME;
// Keep workflow outputs single-line and limit inputs to desktop SemVer tags.
assert(
  /^v(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/.test(
    tag,
  ),
  `Invalid desktop tag ${tag}`,
);
const version = tag.slice(1);
const pkgPath = 'apps/desktop/package.json';
const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
const gh = (...args) => execFileSync('gh', args, { encoding: 'utf8' }).trim();
const output = (name, value) =>
  appendFileSync(env.GITHUB_OUTPUT, `${name}=${value}\n`);
const prerelease = manual
  ? env.INPUT_PRERELEASE === 'true'
  : version.includes('-');
const preview =
  manual && (env.INPUT_DRAFT === 'true' || env.SKIP_PUBLISH === 'true');

switch (process.argv[2]) {
  case 'verify':
    if (!preview) {
      assert.equal(
        version,
        pkg.version,
        'Public release tag must match the desktop manifest',
      );
      assert.equal(
        prerelease,
        version.includes('-'),
        'Desktop release channel must match its version',
      );
    }
    output('tag', tag);
    output('prerelease', prerelease);
    break;
  case 'bind-cli': {
    const { bindPublishedCli } = await import(
      '../../tools/cli-release/desktop-binding.mjs'
    );
    const cli = await bindPublishedCli(prerelease);
    output('cli', JSON.stringify(cli));
    break;
  }
  case 'preview-version':
    // PublisherGithub derives its tag from packageJSON.version. Align only the disposable CI checkout.
    if (manual && pkg.version !== version)
      writeFileSync(
        pkgPath,
        JSON.stringify({ ...pkg, version }, null, 2) + '\n',
      );
    break;
  case 'prepare': {
    let notes;
    if (manual) {
      const ref = `refs/tags/${tag}`;
      // The peeled annotated tag sorts after its ref. Lightweight tags have just the ref.
      const remoteRefs = execFileSync(
        'git',
        ['ls-remote', '--sort=refname', 'origin', ref, `${ref}^{}`],
        { encoding: 'utf8' },
      );
      const commit = remoteRefs.trimEnd().split('\n').at(-1).split('\t')[0];
      assert(
        !commit || commit === env.GITHUB_SHA,
        `Existing tag ${tag} points to another commit`,
      );
      notes = `Desktop workflow preview for ${tag} at ${env.GITHUB_SHA}.`;
    } else {
      const sections = readFileSync('apps/desktop/CHANGELOG.md', 'utf8').split(
        /(?=^## )/m,
      );
      notes = sections
        .find((section) => section.split(/\s+/, 3)[1] === version)
        ?.trim();
      assert(notes, `Missing changelog for ${tag}`);
    }
    if (!preview) {
      assert(env.RELEASE_CLI, 'Missing verified CLI release');
      const cli = JSON.parse(env.RELEASE_CLI);
      const desktop = { version, commit: env.GITHUB_SHA };
      notes += `\n\n### Bundled [Evidence CLI ${cli.version}](https://github.com/evidence-modeling/Evidence/releases/tag/${cli.tag})\n\n`;
      notes +=
        '```json\n' + JSON.stringify({ desktop, cli }, null, 2) + '\n```';
    }
    const file = path.join(env.RUNNER_TEMP, 'release-notes.md');
    writeFileSync(file, notes);
    const repo = `repos/${env.GITHUB_REPOSITORY}`;
    // PublisherGithub searches the newest 100 releases. Refuse an older draft to prevent a duplicate.
    const releases = JSON.parse(gh('api', `${repo}/releases?per_page=100`));
    const allTags = gh(
      'api',
      '--paginate',
      `${repo}/releases?per_page=100`,
      '--jq',
      '.[].tag_name',
    ).split('\n');
    assert(
      allTags.filter((name) => name === tag).length ===
        releases.filter((release) => release.tag_name === tag).length,
      'Existing release outside Forge lookup range',
    );
    const matches = releases.filter((release) => release.tag_name === tag);
    assert(matches.length <= 1, `Duplicate releases for ${tag}`);
    if (matches.length) {
      const [release] = matches;
      assert(
        release.draft && release.target_commitish === env.GITHUB_SHA,
        'The draft must belong to this commit',
      );
      gh(
        'release',
        'edit',
        tag,
        '--notes-file',
        file,
        `--prerelease=${prerelease}`,
      );
    } else {
      gh(
        'release',
        'create',
        tag,
        '--draft',
        `--prerelease=${prerelease}`,
        '--target',
        env.GITHUB_SHA,
        '--title',
        tag,
        '--notes-file',
        file,
      );
    }
    break;
  }
  case 'finalize': {
    const checksums = (
      await Promise.all(
        targets.map((target) =>
          verifyLocal(path.join('release-artifacts', target), target),
        ),
      )
    ).join('');
    writeFileSync('SHA256SUMS.txt', checksums);
    if (env.SKIP_PUBLISH === 'true') break;
    const release = JSON.parse(
      gh(
        'release',
        'view',
        tag,
        '--json',
        'databaseId,isDraft,targetCommitish',
      ),
    );
    assert(
      release.isDraft && release.targetCommitish === env.GITHUB_SHA,
      'Expected the prepared draft',
    );
    const assets = JSON.parse(
      gh(
        'api',
        `repos/${env.GITHUB_REPOSITORY}/releases/${release.databaseId}/assets?per_page=100`,
      ),
    );
    const entries = checksums.trimEnd().split('\n');
    assert.equal(
      assets.filter((asset) => asset.name !== 'SHA256SUMS.txt').length,
      entries.length,
    );
    for (const entry of entries) {
      const [hash, name] = entry.split('  ');
      const asset = assets.find((item) => item.name === name);
      assert.equal(
        asset?.digest,
        `sha256:${hash}`,
        `GitHub asset mismatch: ${name}`,
      );
    }
    gh('release', 'upload', tag, 'SHA256SUMS.txt', '--clobber');
    if (!manual || env.INPUT_DRAFT === 'false')
      gh('release', 'edit', tag, '--draft=false');
    break;
  }
  default:
    throw new Error(
      'Expected verify, bind-cli, preview-version, prepare or finalize',
    );
}
