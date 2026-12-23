import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  cliName,
  publishedIntegrity,
} from '../../../apps/cli/scripts/packages.mjs';
import { releaseInfo, tagPattern } from './version.mjs';

const [group, version, ...extra] = process.argv.slice(2);
if (!version || extra.length)
  throw new Error('Usage: pnpm release:preflight <cli|desktop> <version>');
const { tag } = releaseInfo(group, version);
const git = (...args) =>
  execFileSync('git', args, {
    encoding: 'utf8',
    timeout: 15000,
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
  }).trimEnd();

assert(!git('status', '--porcelain'), 'Use a clean working tree for release');
assert.equal(git('branch', '--show-current'), 'main', 'Release from main');
const pattern = `refs/tags/${tagPattern(group).replace('{version}', '*.*.*')}`;
const refs = git(
  'ls-remote',
  '--refs',
  'origin',
  'refs/heads/main',
  pattern,
).split('\n');
assert(
  refs.includes(`${git('rev-parse', 'HEAD')}\trefs/heads/main`),
  'main must match origin/main',
);
const remote = refs.filter((line) => line.includes('\trefs/tags/'));
assert(
  !git('tag', '--list', tag) &&
    !remote.some((line) => line.endsWith(`\trefs/tags/${tag}`)),
  `Tag ${tag} already exists`,
);
const local = git(
  'for-each-ref',
  '--format=%(objectname)%09%(refname)',
  pattern,
)
  .split('\n')
  .filter(Boolean);
assert.deepEqual(
  local.sort(),
  remote.sort(),
  `Synchronize ${group} release tags before releasing`,
);
if (group === 'cli') {
  const spec = `${cliName}@${version}`;
  assert(!(await publishedIntegrity(spec)), `${spec} is already published`);
}
console.log(`Release checks passed for ${tag}.`);
