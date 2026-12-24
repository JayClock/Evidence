import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtemp, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { options } from '../cli.mjs';
import { caseURL } from '../actions/enterprise.mjs';
import { timeline } from '../runtime/capture.mjs';
import { isolatedEnvironment } from '../runtime/desktop.mjs';
import { summary } from '../runtime/manifest.mjs';
import {
  copyFixture,
  demoWorkspace,
  treeDigest,
} from '../runtime/workspace.mjs';

test('retain first frame, interaction time and final hold', () => {
  assert.equal(
    timeline([20, 23, 24], 30),
    'ffconcat version 1.0\nfile 0.jpg\nduration 3.000000\nfile 1.jpg\nduration 1.000000\nfile 2.jpg\nduration 6.000000\nfile 2.jpg\n',
  );
  for (const times of [[], [1, undefined], [2, 1], [1, 31]])
    assert.throws(() => timeline(times, 30));
});

test('reject missing footage, undocumented scenes, live calls and ambiguous modes', () => {
  for (const args of [
    ['record'],
    ['verify', '--scene', 'overview'],
    ['record', '--scene', 'purchase-probe', '--ai', 'live'],
    ['record', '--scene', 'enterprise-whatif', '--ai', 'live'],
    ['verify', '--preview', '--scene', 'purchase-probe'],
    ['verify', '--scene', '../local'],
    ['verify', '--scene', 'enterprise-sales,enterprise-sales'],
    ['record', '--scene', 'enterprise-overview,freight'],
    ['verify', '--scene', 'enterprise-sales,'],
  ])
    assert.throws(() => options(args));
  assert.equal(
    options(['record', '--preview', '--scene', 'purchase-probe']).mode,
    'preview',
  );
});

test('case evidence requires an explicit credential-free HTTP loopback URL', () => {
  for (const url of [
    undefined,
    'https://example.com/',
    'http://127.0.0.1/',
    'http://user@127.0.0.1:4179/',
    'http://127.0.0.1:4179/?key=value',
    'http://127.0.0.1:4179/#result',
  ]) {
    assert.throws(() => caseURL('http', { EVIDENCE_DEMO_HTTP_URL: url }));
  }
  assert.throws(() =>
    caseURL('accounting', { EVIDENCE_DEMO_HTTP_URL: 'http://127.0.0.1:4179/' }),
  );
  assert.equal(
    caseURL('accounting', {
      EVIDENCE_DEMO_ACCOUNTING_URL: 'http://127.0.0.1:4179/accounting',
    }).pathname,
    '/accounting',
  );
});
test('pass only the isolated profile and required environment to the check build', () => {
  const env = isolatedEnvironment('/demo', {
    HOME: '/personal',
    OPENAI_API_KEY: 'redacted',
    PATH: '/bin',
    ELECTRON_RUN_AS_NODE: '1',
  });
  assert.equal(env.HOME, '/demo');
  assert.equal(env.PATH, '/bin');
  assert.equal(env.ELECTRON_RUN_AS_NODE, undefined);
  assert.equal(env.OPENAI_API_KEY, undefined);
  assert.doesNotMatch(
    summary(new Error('read /Users/example/demo.json')),
    /example/,
  );
});

test('reject escaped workspaces and detect source edits or renames', async (t) => {
  const temp = await mkdtemp(path.join(tmpdir(), 'recording-test-'));
  t.after(() => rm(temp, { recursive: true, force: true }));
  await assert.rejects(
    copyFixture(temp, '../other'),
    /Unknown recording fixture/,
  );
  assert.throws(() => demoWorkspace({}), /Demo not run/);
  const file = path.join(temp, 'story.json');
  await writeFile(file, 'a');
  const before = await treeDigest(temp);
  await writeFile(file, 'b');
  const after = await treeDigest(temp);
  assert.notEqual(before, after);
  await rename(file, file + '.bak');
  assert.notEqual(after, await treeDigest(temp));
});
