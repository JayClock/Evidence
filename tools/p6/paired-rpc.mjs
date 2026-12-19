import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { createHash, randomUUID } from 'node:crypto';
import { createInterface } from 'node:readline';
import {
  cpSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
  rmSync,
} from 'node:fs';
import { resolve, join } from 'node:path';
const sha = execFileSync('git', ['rev-parse', 'HEAD'], {
  encoding: 'utf8',
}).trim();
const run = resolve('dist/p6', sha, randomUUID());
mkdirSync(run, { recursive: true });
console.log(run);
const cli = resolve('apps/cli/dist/cli.js');
const native = (root, ...args) =>
  execFileSync(process.execPath, [cli, ...args], {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    timeout: 90000,
  }).trim();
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
const server = spawn(process.execPath, [cli, 'app-server', '--stdio'], {
  stdio: ['pipe', 'pipe', 'inherit'],
  timeout: 300000,
});
const closed = once(server, 'close');
const lines = createInterface({ input: server.stdout })[Symbol.asyncIterator]();
let id = 0;
async function call(method, params = {}) {
  const request = { jsonrpc: '2.0', id: ++id, method, params };
  server.stdin.write(JSON.stringify(request) + '\n');
  const chunks = [];
  for (;;) {
    const line = await lines.next();
    assert.ok(!line.done, 'EOF during ' + method);
    let msg = JSON.parse(line.value);
    if (msg.method === 'event') continue;
    if (msg.method === 'chunk') {
      const c = msg.params;
      assert.equal(c.id, id);
      assert.equal(c.index, chunks.length);
      chunks.push(Buffer.from(c.content, 'base64'));
      if (c.count !== chunks.length) continue;
      const bytes = Buffer.concat(chunks);
      assert.equal(createHash('sha256').update(bytes).digest('hex'), c.sha256);
      msg = JSON.parse(bytes.toString());
    }
    assert.equal(msg.id, id);
    assert.ok(!msg.error, method + ' ' + JSON.stringify(msg.error));
    return msg.result;
  }
}
const proof = { sha, checks: [], status: 'failed' };
try {
  proof.handshake = await call('initialize', {
    version: { major: 1, minor: 0 },
  });
  for (const name of [
    'commodity-rfp',
    'column-subscription',
    'freight-dispatch',
  ]) {
    const a = join(run, name, 'terminal'),
      b = join(run, name, 'server');
    for (const root of [a, b]) {
      cpSync(
        resolve('examples', name, '.evidence/model'),
        join(root, '.evidence/model'),
        { recursive: true },
      );
      cpSync(
        resolve('examples', name, '.evidence/config.json'),
        join(root, '.evidence/config.json'),
      );
    }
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
    const projection = await data('story.project');
    assert.deepEqual(
      projection.selected.projection,
      stories.find((s) => s.flowId === projection.selected.flow.flowId),
    );
    if (name === 'column-subscription') {
      const flowId = 'journey-subscribe-prepaid';
      const journey = await data('journey.run', { flowId });
      assert.deepEqual(
        { sourceDigest, ...journey },
        json('journey', 'run', '--flow', flowId),
      );
      const stepRef = journey.flow.steps.find(
        (s) => s.entityKind === 'fulfillment_request' && s.asOf,
      ).ref;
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
  assert.equal((await closed)[0], 0);
  proof.status = 'passed';
} finally {
  server.stdin.end();
  writeFileSync(join(run, 'paired-rpc.json'), JSON.stringify(proof, null, 2));
}
