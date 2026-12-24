import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { releaseNotes } from './notes.mjs';
import path from 'node:path';
import {
  releaseDir,
  targets,
  verifyGithubAssets,
  verifyLocal,
} from '../../../apps/desktop/scripts/release-assets.mjs';

const env = process.env;
const manual = env.GITHUB_EVENT_NAME === 'workflow_dispatch';
// Only consume the verified job outputs, never the raw dispatch tag here.
const { RELEASE_TAG: tag, RELEASE_VERSION: version } = env;
const prerelease = env.RELEASE_PRERELEASE === 'true';
const gh = (...args) => execFileSync('gh', args, { encoding: 'utf8' }).trim();
const repo = 'repos/{owner}/{repo}';
const preview =
  manual && (env.INPUT_DRAFT === 'true' || env.SKIP_PUBLISH === 'true');

switch (process.argv[2]) {
  case 'bind-cli': {
    const { bindPublishedCli } = await import(
      '../../../apps/cli/scripts/desktop-binding.mjs'
    );
    const cli = await bindPublishedCli(prerelease);
    appendFileSync(env.GITHUB_OUTPUT, `cli=${JSON.stringify(cli)}\n`);
    break;
  }
  case 'preview-version': {
    assert(
      preview && version,
      'Only a manual preview can override the desktop version',
    );
    const file = 'apps/desktop/package.json';
    const pkg = JSON.parse(readFileSync(file, 'utf8'));
    writeFileSync(file, JSON.stringify({ ...pkg, version }, null, 2) + '\n');
    break;
  }
  case 'prepare': {
    assert(tag && version, 'Missing verified release metadata');
    const file = path.join(env.RUNNER_TEMP, 'release-notes.md');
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
    const releases = gh(
      'api',
      '--paginate',
      `${repo}/releases?per_page=100`,
      '--jq',
      '.[] | {tag_name, draft, target_commitish} | @json',
    )
      .split('\n')
      .filter(Boolean)
      .map((line) => JSON.parse(line));
    const matches = releases.filter((release) => release.tag_name === tag);
    assert(matches.length <= 1, `Duplicate releases for ${tag}`);
    if (matches.length) {
      const [release] = matches;
      assert(
        releases.indexOf(release) < 100,
        'Existing release outside Forge lookup range',
      );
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
  case 'verify-local': {
    const target = process.argv[3] ?? `${process.platform}-${process.arch}`;
    assert(targets.includes(target), `Unknown target ${target}`);
    console.log(await verifyLocal(path.join(releaseDir, target), target));
    break;
  }
  case 'verify-published': {
    const { parseTag } = await import('./version.mjs');
    const { tag } = parseTag('desktop', process.argv[3]);
    const release = JSON.parse(
      gh('release', 'view', tag, '--json', 'databaseId,isDraft,url'),
    );
    const checksums = execFileSync(
      'gh',
      ['release', 'download', tag, '-p', 'SHA256SUMS.txt', '-O', '-'],
      { encoding: 'utf8' },
    );
    verifyGithubAssets(checksums, assetsFor(release), true);
    console.log(
      release.url,
      release.isDraft ? '(draft)' : '(published)',
      '\n' + checksums,
    );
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
    assert(tag, 'Missing verified desktop tag');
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
    // Only this job can publish the selected Mac build, never a late local attempt.
    const macFiles = checksums
      .trim()
      .split('\n')
      .map((line) => line.split('  ')[1])
      .filter((name) => name.endsWith('.dmg') || name.endsWith('.zip'));
    gh(
      'release',
      'upload',
      tag,
      '--clobber',
      ...macFiles.map((name) =>
        path.join('release-artifacts', 'darwin-arm64', name),
      ),
    );
    verifyGithubAssets(checksums, assetsFor(release), false);
    gh('release', 'upload', tag, 'SHA256SUMS.txt', '--clobber');
    if (!manual || env.INPUT_DRAFT === 'false')
      gh('release', 'edit', tag, '--draft=false');
    break;
  }
  default:
    throw new Error(`Unknown desktop release operation: ${process.argv[2]}`);
}

function assetsFor(release) {
  return JSON.parse(
    gh('api', `${repo}/releases/${release.databaseId}/assets?per_page=100`),
  );
}
