import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import {
  cpSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  readdirSync,
} from 'node:fs';
import { createInterface } from 'node:readline';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
const sha = execFileSync('git', ['rev-parse', 'HEAD'], {
  encoding: 'utf8',
}).trim();
const run = resolve('dist/p6', sha, randomUUID());
mkdirSync(run, { recursive: true, mode: 0o700 });
console.log(run);
const cli = resolve('apps/cli/dist/cli.js');
// Only the test subprocess loads this hook. Stop before the first atomic replacement,
// preserving the interrupted staging files for inspection.
const hook = join(run, 'stop-at-publication.mjs');
writeFileSync(
  hook,
  `import fs from 'node:fs';import {syncBuiltinESMExports} from 'node:module';
function stop(phase){if(process.env.P6_PHASE!==phase)return;fs.writeFileSync('stopped',phase);process.kill(process.pid,'SIGKILL');}
const rename=fs.promises.rename,move=fs.renameSync;
fs.promises.rename=async(a,b)=>{if(String(b).endsWith('model.json'))stop('saving');return rename(a,b);};
fs.renameSync=(a,b)=>{if(String(b).endsWith('.backup')||String(a).includes('.stage-'))stop('delivery');return move(a,b);};
syncBuiltinESMExports();`,
);
const report = { sha, runs: [], status: 'failed' };
async function start(root, phase) {
  const child = spawn(
    process.execPath,
    ['--import', pathToFileURL(hook).href, cli, 'app-server', '--stdio'],
    {
      cwd: root,
      timeout: 60000,
      stdio: ['pipe', 'pipe', 'inherit'],
      env: { ...process.env, HOME: run, USERPROFILE: run, P6_PHASE: phase },
    },
  );
  const exit = once(child, 'close');
  const lines = createInterface({ input: child.stdout })[
    Symbol.asyncIterator
  ]();
  let id = 0;
  async function call(method, params = {}) {
    child.stdin.write(
      JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params }) +
        String.fromCharCode(10),
    );
    for (;;) {
      const line = await lines.next();
      if (line.done) throw Error('EOF');
      const message = JSON.parse(line.value);
      if (message.method) continue;
      assert.equal(message.id, id);
      assert(!message.error, JSON.stringify(message.error));
      return message.result;
    }
  }
  try {
    await call('initialize', { version: { major: 1, minor: 0 } });
    const state = await call('workspace.open', { root });
    return { call, child, exit, ...state };
  } catch (error) {
    child.stdin.end();
    throw error;
  }
}
// This intermediate process owns both pipe ends. Terminating it simulates loss
// of the desktop without sending shutdown or requesting workspace.close.
async function parentExit(root) {
  const owner = spawn(
    process.execPath,
    [
      '--input-type=module',
      '--eval',
      "import { spawn } from 'node:child_process';" +
        "import { createInterface } from 'node:readline';" +
        "const child=spawn(process.execPath,[process.argv[1],'app-server','--stdio'],{stdio:['pipe','pipe','inherit']});" +
        "const send=(id,method,params)=>child.stdin.write(JSON.stringify({jsonrpc:'2.0',id,method,params})+String.fromCharCode(10));" +
        "send(1,'initialize',{version:{major:1,minor:0}});" +
        "for await (const line of createInterface({input:child.stdout})){const msg=JSON.parse(line);if(msg.error)throw Error(msg.error.message);if(msg.id===1)send(2,'workspace.open',{root:process.cwd()});if(msg.id===2)console.log(child.pid);}",
      cli,
    ],
    {
      cwd: root,
      env: { ...process.env, HOME: run, USERPROFILE: run },
      stdio: ['ignore', 'pipe', 'inherit'],
      timeout: 30000,
    },
  );
  const stopped = once(owner, 'close');
  const [line] = await once(createInterface({ input: owner.stdout }), 'line', {
    signal: AbortSignal.timeout(20000),
  });
  const pid = Number(line);
  assert(pid > 0);
  owner.kill('SIGKILL');
  await stopped;
  for (let i = 0; i < 200; i++) {
    try {
      process.kill(pid, 0);
    } catch (error) {
      if (error.code !== 'ESRCH') throw error;
      assert.deepEqual(readdirSync(join(run, '.evidence-runtime/writers')), []);
      return;
    }
    await delay(50);
  }
  throw Error('CLI host survived its parent');
}
try {
  for (const phase of ['applied', 'saving', 'delivery']) {
    const root = join(run, phase);
    cpSync(
      resolve(
        'libs/evidence-model-core/tests/fixtures/acceptance/procurement/.evidence/model',
      ),
      join(root, '.evidence/model'),
      { recursive: true },
    );
    const first = await start(root, phase);
    try {
      const { call, sessionId } = first;
      const edit = async (name, n) =>
        call('model.apply', {
          sessionId,
          expectedRevision: n,
          operationId: randomUUID(),
          operator: 'update_model_manifest',
          input: { name },
        });
      const original = (await call('model.inspect', { sessionId, revision: 0 }))
        .data.modelName;
      assert.equal((await edit('confirmed', 0)).revision, 1);
      if (phase === 'applied') first.child.kill('SIGKILL');
      else if (phase === 'saving')
        await assert.rejects(call('workspace.flush', { sessionId }), /EOF/);
      else {
        assert.equal(
          (await call('workspace.flush', { sessionId })).persistedRevision,
          1,
        );
        await assert.rejects(
          call('delivery.export', {
            sessionId,
            expectedRevision: 1,
            operationId: 'export',
          }),
          /EOF/,
        );
      }
      const [code, signal] = await first.exit;
      if (process.platform !== 'win32') assert.equal(signal, 'SIGKILL');
      if (phase !== 'applied')
        assert.equal(readFileSync(join(root, 'stopped'), 'utf8'), phase);
      const next = await start(root, 'reopen');
      try {
        assert.notEqual(next.sessionId, sessionId);
        assert.equal(next.revision, 0);
        const query = { sessionId: next.sessionId, revision: 0 };
        const model = (await next.call('model.inspect', query)).data;
        assert.equal(
          model.modelName,
          phase === 'delivery' ? 'confirmed' : original,
        );
        const stale = await next.call('delivery.verify', {
          ...query,
          strict: true,
        });
        assert.equal(stale.data.valid, false);
        await next.call('delivery.export', {
          sessionId: next.sessionId,
          expectedRevision: 0,
          operationId: 'recover',
        });
        assert.equal(
          (await next.call('delivery.verify', { ...query, strict: true })).data
            .valid,
          true,
        );
        await next.call('shutdown');
        assert.equal((await next.exit)[0], 0);
        assert.deepEqual(
          readdirSync(join(run, '.evidence-runtime/writers')),
          [],
        );
        report.runs.push({
          phase,
          code,
          signal,
          model: model.modelName,
          reopened: next.revision,
          verified: true,
        });
        console.log(phase, 'passed');
      } finally {
        next.child.stdin.end();
      }
    } finally {
      first.child.stdin.end();
    }
  }
  await parentExit(join(run, 'delivery'));
  report.parentExit = 'passed';
  report.status = 'passed';
} finally {
  writeFileSync(join(run, 'faults.json'), JSON.stringify(report, null, 2));
}
