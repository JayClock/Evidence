import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
  readdirSync,
} from 'node:fs';
import { createInterface } from 'node:readline';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
const sha = execFileSync('git', ['rev-parse', 'HEAD'], {
  encoding: 'utf8',
}).trim();
const archive = resolve('dist/desktop-parity', sha, randomUUID());
mkdirSync(archive, { recursive: true });
console.log(archive);
const cli = resolve('apps/cli/dist/cli.js');
const hookName = 'stop-at-publication.mjs';
const report = { sha, runs: [], status: 'failed' };
async function start(root, phase, run, { version, connect }) {
  const hook = pathToFileURL(join(run, hookName)).href;
  const child = spawn(
    process.execPath,
    ['--import', hook, cli, 'app-server', '--stdio'],
    {
      cwd: root,
      timeout: 60000,
      stdio: ['pipe', 'pipe', 'inherit'],
      env: {
        ...process.env,
        HOME: run,
        USERPROFILE: run,
        EVIDENCE_FAULT_PHASE: phase,
      },
    },
  );
  const exit = once(child, 'close');
  const { call } = connect(child.stdout, child.stdin);
  try {
    await call('initialize', { version });
    const state = await call('workspace.open', { root });
    return { call, child, exit, ...state };
  } catch (error) {
    child.stdin.end();
    throw error;
  }
}
// This intermediate process owns both pipe ends. Terminating it simulates loss
// of the desktop without sending shutdown or requesting workspace.close.
async function parentExit(root, run, version) {
  const owner = spawn(
    process.execPath,
    [
      '--input-type=module',
      '--eval',
      "import { spawn } from 'node:child_process';" +
        `import { createRuntimeRpcClient } from ${JSON.stringify(import.meta.resolve('@evidence/runtime/rpc'))};` +
        "const child=spawn(process.execPath,[process.argv[1],'app-server','--stdio'],{stdio:['pipe','pipe','inherit']});" +
        'const {call}=createRuntimeRpcClient(child.stdout,child.stdin);' +
        `await call('initialize',{version:${JSON.stringify(version)}});` +
        "await call('workspace.open',{root:process.cwd()});console.log(child.pid);",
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
  const [{ VERSION: version }, { createRuntimeRpcClient: connect }] =
    await Promise.all([
      import(import.meta.resolve('@evidence/protocol')),
      import(import.meta.resolve('@evidence/runtime/rpc')),
    ]);
  const rpc = { version, connect };
  const run = mkdtempSync(join(tmpdir(), 'evidence-parity-faults-'));
  console.log(run);
  // Only the test subprocess loads this hook. Stop before the first atomic replacement,
  // preserving the interrupted staging files for inspection.
  writeFileSync(
    join(run, hookName),
    `import fs from 'node:fs';import path from 'node:path';import {syncBuiltinESMExports} from 'node:module';
function stop(phase){if(process.env.EVIDENCE_FAULT_PHASE!==phase)return;fs.writeFileSync('stopped',phase);process.kill(process.pid,'SIGKILL');}
const rename=fs.promises.rename,move=fs.renameSync;
fs.promises.rename=async(a,b)=>{if(String(b).endsWith('model.json'))stop('saving');return rename(a,b);};
const modelRoot=path.resolve('.evidence','model')+path.sep;
fs.renameSync=(a,b)=>{
  if(String(b).endsWith('.backup')||String(a).includes('.stage-'))
    stop(path.resolve(b).startsWith(modelRoot)?'saving':'delivery');
  return move(a,b);
};
syncBuiltinESMExports();`,
  );
  for (const phase of ['applied', 'saving', 'delivery']) {
    const root = join(run, phase);
    cpSync(
      resolve(
        'libs/evidence-model-core/tests/fixtures/acceptance/procurement/.evidence/model',
      ),
      join(root, '.evidence/model'),
      { recursive: true },
    );
    const first = await start(root, phase, run, rpc);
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
        await assert.rejects(call('workspace.flush', { sessionId }), {
          message: 'CLI_DISCONNECTED_RESULT_UNKNOWN',
        });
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
          { message: 'CLI_DISCONNECTED_RESULT_UNKNOWN' },
        );
      }
      const [code, signal] = await first.exit;
      if (process.platform !== 'win32') assert.equal(signal, 'SIGKILL');
      if (phase !== 'applied')
        assert.equal(readFileSync(join(root, 'stopped'), 'utf8'), phase);
      const next = await start(root, 'reopen', run, rpc);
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
  await parentExit(join(run, 'delivery'), run, version);
  report.parentExit = 'passed';
  report.status = 'passed';
} finally {
  writeFileSync(join(archive, 'faults.json'), JSON.stringify(report, null, 2));
}
