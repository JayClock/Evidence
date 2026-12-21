import { it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, cp, writeFile, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { checkAppServer } from './app-server-smoke.mjs';
import { once } from 'node:events';
import { root, readJson } from './packages.mjs';
import { verifyHost, workflowFiles } from './host-bundle.mjs';
it('boots the verified host outside the repository and rejects incompatible or incomplete deployments', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'Evidence 离线 host '));
  try {
    await cp(path.join(root, 'dist/cli-host'), dir, { recursive: true });
    const buildId = await verifyHost(dir);
    const { protocol } = await readJson(path.join(dir, 'dist/host.json'));
    const cli = path.join(dir, 'dist/cli.js');
    const env = {
      HOME: dir,
      USERPROFILE: dir,
      SystemRoot: process.env.SystemRoot,
      PATH: '',
    };
    assert.deepEqual(protocol, { major: 2, minor: 0 });
    checkAppServer(process.execPath, [cli], { cwd: dir, env, buildId });
    if (process.platform !== 'win32') {
      await cp(
        path.join(
          root,
          'libs/evidence-model-core/tests/fixtures/acceptance/procurement/.evidence',
        ),
        path.join(dir, '.evidence'),
        { recursive: true },
      );
      const watcher = spawn(process.execPath, [cli, 'export', '--watch'], {
        cwd: dir,
        env,
        stdio: ['ignore', 'pipe', 'pipe'],
        timeout: 20_000,
        killSignal: 'SIGKILL',
      });
      let stdout = '';
      let stderr = '';
      watcher.stdout.on('data', (data) => {
        stdout += data;
        if (
          !watcher.killed &&
          stdout.includes('OpenAPI and acceptance synchronized')
        )
          watcher.kill('SIGTERM');
      });
      watcher.stderr.on('data', (data) => {
        stderr += data;
      });
      assert.deepEqual(await once(watcher, 'close'), [143, null], stderr);
      for (const file of workflowFiles) {
        const workflow = await readFile(
          path.join(dir, '.github/workflows', path.basename(file)),
          'utf8',
        );
        assert.match(workflow, /evidence verify /);
        assert.doesNotMatch(workflow, /@@/);
      }
    }
    for (const file of workflowFiles) {
      await rm(path.join(dir, file));
      await assert.rejects(verifyHost(dir), /ENOENT/);
      await cp(path.join(root, 'dist/cli-host', file), path.join(dir, file));
    }
    await assert.rejects(verifyHost(dir, 'wrong'), /HOST_PLATFORM_MISMATCH/);
    await rm(path.join(dir, 'dist/starter-models/blank.json'));
    await assert.rejects(verifyHost(dir), /ENOENT/);
    await cp(
      path.join(root, 'dist/cli-host/dist/starter-models/blank.json'),
      path.join(dir, 'dist/starter-models/blank.json'),
    );
    await writeFile(path.join(dir, 'scalar/scalar.js'), 'altered script');
    await assert.rejects(
      verifyHost(dir),
      /HOST_RESOURCE_MISMATCH: scalar\/scalar\.js/,
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
