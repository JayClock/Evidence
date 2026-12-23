import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { releaseNotes } from './notes.mjs';
import path from 'node:path';
import {
  targets,
  verifyLocal,
} from '../../../apps/desktop/scripts/release-assets.mjs';

const env = process.env;
const manual = env.GITHUB_EVENT_NAME === 'workflow_dispatch';
// Only consume the verified job outputs, never the raw dispatch tag here.
const { RELEASE_TAG: tag, RELEASE_VERSION: version } = env;
assert(tag && version, 'Missing verified release metadata');
const prerelease = env.RELEASE_PRERELEASE === 'true';
const gh = (...args) => execFileSync('gh', args, { encoding: 'utf8' }).trim();
const file = path.join(env.RUNNER_TEMP, 'release-notes.md');
const repo = `repos/${env.GITHUB_REPOSITORY}`;
const releaseTags = () =>
  gh(
    'api',
    '--paginate',
    `${repo}/releases?per_page=100`,
    '--jq',
    '.[].tag_name',
  ).split('\n');
const preview =
  manual && (env.INPUT_DRAFT === 'true' || env.SKIP_PUBLISH === 'true');

switch (process.argv[2]) {
  case 'cli': {
    assert.equal(tag, `cli-v${version}`);
    assert.equal(env.GITHUB_REF, `refs/tags/${tag}`);
    const checksum = 'dist/npm-release/tarballs/SHA256SUMS.txt';
    const notes = releaseNotes('cli', version, tag);
    writeFileSync(file, notes);
    if (releaseTags().includes(tag)) {
      gh('release', 'upload', tag, checksum, '--clobber');
    } else {
      // Desktop owns the repository's Latest release.
      gh(
        'release',
        'create',
        tag,
        checksum,
        '--verify-tag',
        '--latest=false',
        `--prerelease=${prerelease}`,
        '--title',
        tag,
        '--notes-file',
        file,
      );
    }
    break;
  }
  case 'prepare': {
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
    }
    let notes = preview
      ? `Desktop workflow preview for ${tag} at ${env.GITHUB_SHA}.`
      : releaseNotes('desktop', version, tag);
    if (!preview) {
      assert(env.RELEASE_CLI, 'Missing verified CLI release');
      const cli = JSON.parse(env.RELEASE_CLI);
      const desktop = { version, commit: env.GITHUB_SHA };
      notes += `\n\n### Bundled [Evidence CLI ${cli.version}](https://github.com/evidence-modeling/Evidence/releases/tag/${cli.tag})\n\n`;
      notes +=
        '```json\n' + JSON.stringify({ desktop, cli }, null, 2) + '\n```';
    }
    writeFileSync(file, notes);
    // PublisherGithub searches the newest 100 releases. Refuse an older draft to prevent a duplicate.
    const releases = JSON.parse(gh('api', `${repo}/releases?per_page=100`));
    const allTags = releaseTags();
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
      gh('api', `${repo}/releases/${release.databaseId}/assets?per_page=100`),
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
    throw new Error('Expected cli, prepare or finalize');
}
