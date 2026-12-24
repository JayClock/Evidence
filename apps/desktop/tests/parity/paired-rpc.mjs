import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { createHash, randomUUID } from 'node:crypto';
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  writeFileSync,
  rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import { copyFixture } from '../../scripts/recording/runtime/workspace.mjs';
const sha = execFileSync('git', ['rev-parse', 'HEAD'], {
  encoding: 'utf8',
}).trim();
const run = resolve('dist/desktop-parity', sha, randomUUID());
mkdirSync(run, { recursive: true });
console.log(run);
const cli = resolve('apps/cli/dist/cli.js');
function hashes(root) {
  return Object.fromEntries(
    readdirSync(root, { withFileTypes: true, recursive: true })
      .filter((f) => f.isFile())
      .map((f) => {
        const path = join(f.parentPath, f.name);
        return [
          path.slice(root.length + 1),
          createHash('sha256').update(readFileSync(path)).digest('hex'),
        ];
      }),
  );
}
const proof = { sha, checks: [], status: 'failed' };
let temporary;
let server;
let closed;
try {
  const [{ VERSION }, { createRuntimeRpcClient }, { applyStoryAnalysis }] =
    await Promise.all([
      import(import.meta.resolve('@evidence/protocol')),
      import(import.meta.resolve('@evidence/runtime/rpc')),
      import(import.meta.resolve('@evidence/model-core')),
    ]);
  temporary = realpathSync(mkdtempSync(join(tmpdir(), 'evidence-parity-')));
  const env = { ...process.env, HOME: temporary, USERPROFILE: temporary };
  const native = (root, ...args) =>
    execFileSync(process.execPath, [cli, ...args], {
      cwd: root,
      env,
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
      timeout: 90000,
    }).trim();
  server = spawn(process.execPath, [cli, 'app-server', '--stdio'], {
    cwd: temporary,
    env,
    stdio: ['pipe', 'pipe', 'inherit'],
  });
  closed = once(server, 'close');
  const { call } = createRuntimeRpcClient(server.stdout, server.stdin);
  proof.handshake = await call('initialize', {
    version: VERSION,
  });
  for (const name of [
    'procurement',
    'home-renovation',
    'multi-context-procurement',
    'column-subscription',
  ]) {
    const [a, b] = await Promise.all(
      ['terminal', 'server'].map((side) =>
        copyFixture(join(temporary, side), name),
      ),
    );
    const { sessionId, revision, sourceDigest } = await call('workspace.open', {
      root: b,
    });
    const q = { sessionId, revision };
    const json = (...args) => JSON.parse(native(a, ...args));
    const data = async (method, fields = {}) =>
      (await call(method, { ...q, ...fields })).data;
    assert.equal(sourceDigest, native(a, 'inspect', '--digest'));
    assert.deepEqual(await data('model.inspect'), {
      ...json('inspect', '--json'),
      path: b,
    });
    assert.deepEqual(await data('check.run'), json('check', '--json'));
    for (const command of ['compile', 'lineage']) {
      const file = native(a, command);
      assert.deepEqual(
        (await data('model.' + command)).document,
        JSON.parse(readFileSync(file, 'utf8')),
      );
      rmSync(file);
    }
    const stories = json('story', '--format', 'json');
    const expected = stories.find(
      ({ source, scenes }) => source === 'authored' && scenes.length > 0,
    );
    assert(expected, `Missing authored story projections for ${name}`);
    const { flowId } = expected;
    const story = await data('story.read', { flowId });
    assert.deepEqual(Object.keys(story).sort(), ['flow', 'projection']);
    assert.equal(story.flow.flowId, flowId);
    const facts = ({ flowId, storyTitle, scenes }) => ({
      flowId,
      storyTitle,
      scenes: scenes.map(({ stepRef, activity, timing }) => ({
        stepRef,
        activity,
        timing,
      })),
    });
    assert.deepEqual(facts(story.projection), facts(expected));
    assert.equal(story.projection.prefixProgress, undefined);
    const delivery = await data('delivery.preview');
    const analysis = delivery.storyAnalysis?.find(
      (item) => item.flowId === flowId,
    );
    assert(analysis, `Missing analysis for ${flowId} in ${name}`);
    const enriched = applyStoryAnalysis(story.projection, analysis);
    assert.deepEqual(enriched.prefixProgress, expected.prefixProgress);
    assert.deepEqual(enriched.gapSlots, expected.gapSlots);
    assert.deepEqual(
      enriched.scenes.map(({ acceptanceStatus }) => acceptanceStatus),
      expected.scenes.map(({ acceptanceStatus }) => acceptanceStatus),
    );
    if (name === 'column-subscription') {
      const flowId = 'journey-subscribe-prepaid';
      const journey = await data('journey.run', { flowId });
      assert.deepEqual(
        { sourceDigest, ...journey },
        json('journey', 'run', '--flow', flowId),
      );
      const request = journey.flow.steps.find(
        (s) => s.entityKind === 'fulfillment_request' && s.asOf,
      );
      assert(request, `Missing request with an authored time in ${flowId}`);
      const stepRef = request.ref;
      const simulate = await data('story.simulate', {
        flowId,
        changes: { stepRef },
      });
      assert.deepEqual(
        { sourceDigest, ...simulate },
        json('story', 'simulate', '--flow', flowId, '--step', stepRef),
      );
    }
    native(a, 'export');
    await call('delivery.export', {
      sessionId,
      expectedRevision: 0,
      operationId: 'deliver',
    });
    const tree = hashes(a);
    assert.deepEqual(tree, hashes(b));
    assert.deepEqual(
      await data('delivery.diff'),
      json('diff', '--review-removals', '--format', 'json'),
    );
    assert.equal((await data('delivery.verify', { strict: true })).valid, true);
    native(b, 'export', '--verify', '--strict');
    await call('workspace.close', { sessionId });
    const swapped = await call('workspace.open', { root: a });
    assert.equal(
      (
        await call('delivery.verify', {
          sessionId: swapped.sessionId,
          revision: 0,
          strict: true,
        })
      ).data.valid,
      true,
    );
    await call('workspace.close', { sessionId: swapped.sessionId });
    proof.checks.push({ name, sourceDigest, flows: stories.length, tree });
    console.log(name, stories.length, Object.keys(tree).length);
  }
  await call('shutdown');
  // CLI commands and RPCs have individual deadlines. Bound only the exit wait.
  const timer = setTimeout(() => server.kill('SIGKILL'), 10_000);
  try {
    const [code, signal] = await closed;
    assert.equal(code, 0, `app-server exited with ${signal ?? code}`);
    proof.status = 'passed';
  } finally {
    clearTimeout(timer);
  }
} finally {
  try {
    if (server && server.exitCode === null && server.signalCode === null)
      server.kill('SIGKILL');
    await closed;
  } finally {
    writeFileSync(join(run, 'paired-rpc.json'), JSON.stringify(proof, null, 2));
    if (temporary) rmSync(temporary, { recursive: true, force: true });
  }
}
