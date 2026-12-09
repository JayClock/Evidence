import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const root = fileURLToPath(new URL('../../../../', import.meta.url));
const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    preid: { type: 'string' },
    'require-ready': { type: 'boolean' },
  },
});
if (
  positionals.length > 1 ||
  positionals.some(
    (arg) =>
      !/^(?:patch|minor|major|prepatch|preminor|premajor|prerelease|\d+\.\d+\.\d+(?:-[\w.-]+)?)$/.test(
        arg,
      ),
  )
)
  throw new Error('Expected one release specifier');
const run = (command, args, timeout = 120000) =>
  spawnSync(command, args, {
    cwd: root,
    encoding: 'utf8',
    timeout,
    maxBuffer: 16 * 1024 * 1024,
    env: {
      ...process.env,
      CI: 'true',
      NX_DAEMON: 'false',
      NX_NO_CLOUD: 'true',
      FORCE_COLOR: '0',
      GIT_TERMINAL_PROMPT: '0',
    },
  });
function git(...args) {
  const result = run('git', args);
  if (result.status !== 0)
    throw new Error(result.stderr || result.error?.message);
  return result.stdout.trimEnd();
}
const head = git('rev-parse', 'HEAD');
const branch = git('branch', '--show-current');
const ignored = [];
const changes = [];
// Porcelain -z emits literal Unicode paths and collapses wholly untracked directories.
for (const entry of git(
  'status',
  '--porcelain=v1',
  '-z',
  '--untracked-files=normal',
)
  .split('\0')
  .filter(Boolean)) {
  if (
    entry.startsWith('?? ') &&
    /^[^/]*\p{Script=Han}[^/]*\/$/u.test(entry.slice(3))
  )
    ignored.push(entry.slice(3));
  else changes.push(entry);
}
const firstRelease = !git('tag', '--list', 'v*.*.*');
const remote = run(
  'git',
  ['ls-remote', 'origin', 'refs/heads/main', 'refs/tags/v*.*.*'],
  15000,
);
const refs = remote.stdout?.trim().split('\n') ?? [];
const remoteHead =
  refs.find((line) => line.endsWith('\trefs/heads/main'))?.split('\t')[0] ??
  null;
const localRefs = new Set(
  git('show-ref', '--dereference')
    .split('\n')
    .map((line) => line.replace(' ', '\t')),
);
const missingTags = refs.filter(
  (line) => line.includes('\trefs/tags/') && !localRefs.has(line),
);
const pnpm =
  process.platform === 'win32'
    ? run('cmd.exe', ['/d', '/c', 'pnpm --version'])
    : run('pnpm', ['--version']);
const ghAvailable = run('gh', ['--version']).status === 0;
const args = [
  ...positionals,
  ...(values.preid ? ['--preid', values.preid] : []),
  '--groups=desktop',
  '--skip-publish',
  ...(firstRelease ? ['--first-release'] : []),
];
const preview = run(process.execPath, [
  fileURLToPath(import.meta.resolve('nx')),
  'release',
  ...args,
  '--dry-run',
]);
const log = (preview.stdout ?? '').replace(/\x1b\[[0-9;]*m/g, '');
const targetVersion =
  log.match(
    /New version (\S+) written to manifest: apps\/desktop\/package.json/,
  )?.[1] ?? null;
const tag = targetVersion && `v${targetVersion}`;
const pkg = JSON.parse(
  readFileSync(
    new URL('../../../../apps/desktop/package.json', import.meta.url),
    'utf8',
  ),
);
const problems = [];
if (branch !== 'main' || head !== remoteHead)
  problems.push('main must match origin/main');
if (remote.status !== 0 || missingTags.length)
  problems.push(
    'Cannot confirm remote release tags; synchronize before release',
  );
if (changes.length) problems.push('Source tree has uncommitted changes');
if (Number(process.versions.node.split('.')[0]) !== 22 || pnpm.status !== 0)
  problems.push('Node 22 and pnpm are required');
if (preview.status !== 0 || !tag)
  problems.push('Nx did not propose a new version');
if (tag && git('tag', '--list', tag))
  problems.push('Proposed tag already exists');
const changelog =
  log
    .split(/Previewing an entry in apps\/desktop\/CHANGELOG\.md[^\n]*\n/)[1]
    ?.split(/\r?\n\s*NX\s/)[0]
    ?.trim() ?? '';
console.log(
  JSON.stringify(
    {
      branch,
      head,
      remoteHead,
      changes,
      ignored,
      firstRelease,
      node: process.version,
      pnpm: pnpm.stdout?.trim(),
      ghAvailable,
      currentVersion: pkg.version,
      targetVersion,
      tag,
      files: [
        ...(preview.stderr ?? '')
          .replace(/\x1b\[[0-9;]*m/g, '')
          .matchAll(/^(?:CREATE|UPDATE) (.+) \[dry-run\]$/gm),
      ].map((entry) => entry[1]),
      changelog,
      releaseArgs: args,
      releaseReady: problems.length === 0,
      problems,
    },
    null,
    2,
  ),
);
if (preview.status !== 0) {
  process.stderr.write(
    log + (preview.stderr ?? '') + (preview.error?.message ?? ''),
  );
  process.exitCode = 1;
} else if (values['require-ready'] && problems.length) process.exitCode = 1;
