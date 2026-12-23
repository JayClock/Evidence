import assert from 'node:assert/strict';
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { releaseInfo, parseTag } from './version.mjs';
import { releaseNotes } from './notes.mjs';

const [group, command] = process.argv.slice(2);
const env = process.env;
const manual = env.GITHUB_EVENT_NAME === 'workflow_dispatch';
const desktop = group === 'desktop';
const file = `apps/${group}/package.json`;
const pkg = JSON.parse(readFileSync(file, 'utf8'));
const preview =
  manual &&
  (desktop
    ? env.INPUT_DRAFT === 'true' || env.SKIP_PUBLISH === 'true'
    : env.CLI_DRY_RUN === 'true');
const { version, tag, prerelease } =
  desktop && manual
    ? parseTag(group, env.INPUT_TAG)
    : releaseInfo(group, pkg.version);
const channel =
  desktop && manual ? env.INPUT_PRERELEASE === 'true' : prerelease;
const output = (name, value) =>
  appendFileSync(env.GITHUB_OUTPUT, `${name}=${value}\n`);

if (!preview) {
  assert.equal(version, pkg.version, `Expected ${file} to match ${tag}`);
  assert.equal(channel, prerelease, `Release channel must match ${tag}`);
  if (!desktop || !manual) assert.equal(env.GITHUB_REF, `refs/tags/${tag}`);
}

if (!command) {
  if (!preview) releaseNotes(group, version, tag);
  output('tag', tag);
  output('version', version);
  output('prerelease', channel);
} else if (desktop && command === 'bind-cli') {
  const { bindPublishedCli } = await import(
    '../../../apps/cli/scripts/desktop-binding.mjs'
  );
  output('cli', JSON.stringify(await bindPublishedCli(prerelease)));
} else if (desktop && command === 'preview-version' && preview) {
  // Forge derives its tag from the version in this disposable CI checkout.
  if (pkg.version !== version)
    writeFileSync(file, JSON.stringify({ ...pkg, version }, null, 2) + '\n');
} else {
  throw new Error(`Unsupported ${group} release operation: ${command}`);
}
