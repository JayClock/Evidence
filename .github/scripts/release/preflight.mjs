import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { releaseChangelog, releaseVersion } from 'nx/release';
import semver from 'semver';
import {
  cliName,
  publishedIntegrity,
  root,
} from '../../../apps/cli/scripts/packages.mjs';
import { releaseInfo, tagPattern } from './version.mjs';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { preid: { type: 'string' }, 'require-ready': { type: 'boolean' } },
});
const [group, specifier] = positionals;
const pattern = tagPattern(group).replace('{version}', '*.*.*');
if (positionals.length > 2) throw new Error('Expected one release specifier');
if (specifier !== undefined && !semver.RELEASE_TYPES.includes(specifier))
  releaseInfo(group, specifier);
if (values.preid !== undefined) releaseInfo(group, `0.0.0-${values.preid}`);

process.chdir(root);
process.env.GIT_TERMINAL_PROMPT = '0';
const run = (command, args) =>
  spawnSync(command, args, { encoding: 'utf8', timeout: 15000 });
function git(...args) {
  const result = run('git', args);
  if (result.status !== 0)
    throw new Error(result.stderr || result.error?.message);
  return result.stdout.trimEnd();
}
const branch = git('branch', '--show-current');
const head = git('rev-parse', 'HEAD');
const ignored = [];
const changes = [];
for (const entry of git(
  'status',
  '--porcelain=v1',
  '-z',
  '--untracked-files=normal',
)
  .split('\0')
  .filter(Boolean)) {
  // Desktop release operators keep untracked research directories alongside the sources.
  if (group === 'desktop' && /^\?\? [^/]*\p{Script=Han}[^/]*\/$/u.test(entry))
    ignored.push(entry.slice(3));
  else changes.push(entry);
}
const refs = new Set(
  git(
    'for-each-ref',
    '--format=%(objectname)%09%(refname)',
    `refs/tags/${pattern}`,
  )
    .split('\n')
    .filter(Boolean),
);
const remote = run('git', [
  'ls-remote',
  '--refs',
  'origin',
  'refs/heads/main',
  `refs/tags/${pattern}`,
]);
const remoteRefs = remote.stdout?.trim().split('\n') ?? [];
const remoteHead =
  remoteRefs
    .find((line) => line.endsWith('\trefs/heads/main'))
    ?.split('\t')[0] ?? null;
const remoteTags = remoteRefs.filter((line) => line.includes('\trefs/tags/'));
const firstRelease =
  refs.size === 0 && remoteTags.length === 0 && remote.status === 0;
const problems = [];
if (branch !== 'main' || head !== remoteHead)
  problems.push('main must match origin/main');
if (remote.status !== 0 || remoteTags.some((ref) => !refs.has(ref)))
  problems.push(
    'Cannot confirm remote release tags; synchronize before release',
  );
if (changes.length) problems.push('Source tree has uncommitted changes');
const pnpm =
  process.platform === 'win32'
    ? run('cmd.exe', ['/d', '/c', 'pnpm --version'])
    : run('pnpm', ['--version']);
const manifest = (file) => JSON.parse(readFileSync(file, 'utf8'));
if (
  !semver.satisfies(process.version, '>=22.22.2 <23') ||
  `pnpm@${pnpm.stdout?.trim()}` !== manifest('package.json').packageManager
)
  problems.push(
    'Use Node 22.22.2 or later in the 22.x line and the pinned pnpm',
  );

const options = {
  groups: [group],
  firstRelease,
  dryRun: true,
  stageChanges: false,
  gitCommit: false,
  gitTag: false,
  gitPush: false,
  deleteVersionPlans: false,
};
// The Nx API logs previews to stdout. Reserve stdout for the machine-readable report.
const writeReport = process.stdout.write.bind(process.stdout);
process.stdout.write = process.stderr.write.bind(process.stderr);
const { projectsVersionData, releaseGraph } = await releaseVersion({
  ...options,
  specifier,
  preid: values.preid,
});
const targetVersion = projectsVersionData[group]?.newVersion ?? null;
const project = `apps/${group}`;
const files = [];
let changelog = '';
let tag = null;
let distTag;
if (targetVersion) {
  ({ tag, distTag } = releaseInfo(group, targetVersion));
  const { projectChangelogs } = await releaseChangelog({
    ...options,
    releaseGraph,
    versionData: projectsVersionData,
    createRelease: false,
  });
  changelog = projectChangelogs?.[group]?.contents ?? '';
  files.push(`${project}/package.json`);
  if (changelog) files.push(`${project}/CHANGELOG.md`);
  else problems.push(`Missing changelog for ${tag}`);
  if (
    git('tag', '--list', tag) ||
    remoteTags.some((ref) => ref.endsWith(`/tags/${tag}`))
  )
    problems.push(`Tag ${tag} already exists`);
  if (group === 'cli') {
    const spec = `${cliName}@${targetVersion}`;
    try {
      if (await publishedIntegrity(spec))
        problems.push(`${spec} is already published`);
    } catch (error) {
      problems.push(`Cannot check ${spec} on npm: ${error.message}`);
    }
  }
} else problems.push('Nx did not propose a new version');

// Staging checks the version on disk, never the proposed version. Keep ordinary previews read-only.
if (group === 'cli' && values['require-ready'] && !problems.length) {
  const stage = spawnSync(
    process.execPath,
    [fileURLToPath(import.meta.resolve('nx')), 'run', 'cli:stage-packages'],
    {
      stdio: ['ignore', 2, 2],
      timeout: 600000,
    },
  );
  if (stage.status !== 0) problems.push('Failed to stage the CLI tarball');
}

const releaseArgs = [
  ...(specifier ? [specifier] : []),
  ...(values.preid ? ['--preid', values.preid] : []),
  `--groups=${group}`,
  '--skip-publish',
  ...(firstRelease ? ['--first-release'] : []),
];
writeReport(
  JSON.stringify(
    {
      group,
      branch,
      head,
      remoteHead,
      changes,
      ignored,
      firstRelease,
      node: process.version,
      pnpm: pnpm.stdout?.trim(),
      ghAvailable: run('gh', ['--version']).status === 0,
      currentVersion: manifest(`${project}/package.json`).version,
      targetVersion,
      tag,
      distTag,
      files,
      changelog,
      releaseArgs,
      releaseReady: problems.length === 0,
      problems,
    },
    null,
    2,
  ) + '\n',
);
if (values['require-ready'] && problems.length) process.exitCode = 1;
