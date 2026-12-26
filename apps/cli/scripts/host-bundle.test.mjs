import { it } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import {
  chmod,
  mkdir,
  mkdtemp,
  rm,
  cp,
  writeFile,
  readFile,
  readdir,
  rename,
  symlink,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { checkAppServer } from './app-server-smoke.mjs';
import { verifyPair } from './desktop-binding.mjs';
import { once } from 'node:events';
import { execute, root, readJson, verifyReleaseArchive } from './packages.mjs';
import {
  buildManifest,
  verifyHost,
  verifyHostResources,
  verifyInstalledOasdiff,
  workflowFiles,
} from './host-bundle.mjs';

it('rejects missing, substituted or ambiguous CLI checksums', async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), 'evidence-cli-checksums-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const name = 'evidence-modeling-cli-0.2.0-rc.1.tgz';
  const file = path.join(dir, name);
  await writeFile(file, 'archive');
  const hash = createHash('sha256').update('archive').digest('hex');
  const entry = `${hash}  ${name}`;
  assert.equal(await verifyReleaseArchive(file, entry + '\r\n'), hash);
  await assert.rejects(
    verifyReleaseArchive(file, entry.replace('rc.1', 'rc.2')),
    /Unverified/,
  );
  await assert.rejects(
    verifyReleaseArchive(file, `${entry}\n${entry}`),
    /Unverified/,
  );
  await writeFile(file, 'different');
  await assert.rejects(verifyReleaseArchive(file, entry), /Unverified/);
});

it('rejects a prerelease engine for a stable desktop and same-version engine drift', async (t) => {
  const scratch = await mkdtemp(path.join(tmpdir(), 'evidence-binding-'));
  t.after(() => rm(scratch, { recursive: true, force: true }));
  const version = '0.2.0-rc.1';
  const pair = async (name, protocol, source) => {
    const dir = path.join(scratch, name);
    await mkdir(path.join(dir, 'dist'), { recursive: true });
    await writeFile(
      path.join(dir, 'package.json'),
      JSON.stringify({ name: '@evidence-modeling/cli', version }),
    );
    await writeFile(path.join(dir, 'dist/cli.js'), source);
    const buildId = await buildManifest(dir, version, protocol);
    await writeFile(
      path.join(dir, 'deployment.json'),
      JSON.stringify({
        platform: process.platform,
        arch: process.arch,
        buildId,
      }),
    );
    return dir;
  };
  const protocol = { major: 3, minor: 0 };
  const host = await pair('host', protocol, 'export {};');
  await assert.rejects(
    verifyPair(host, host, version, false),
    /stable desktop/,
  );
  const changed = await pair(
    'changed',
    protocol,
    'export const updated = true;',
  );
  await assert.rejects(
    verifyPair(host, changed, version, true),
    /differ from the released CLI/,
  );
  const previous = await pair('previous', { major: 2, minor: 0 }, 'export {};');
  await assert.rejects(
    verifyPair(host, previous, version, true),
    /differ from the released CLI/,
  );
});

it('ships the complete offline starter inventory and rejects missing resources', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'evidence-host-resources-'));
  try {
    const dist = path.join(dir, 'dist');
    await mkdir(dist);
    await writeFile(path.join(dist, 'cli.js'), 'export {};');
    const buildId = await buildManifest(dir, '0.0.0', { major: 3, minor: 0 });
    assert.equal(await verifyHostResources(dir), buildId);

    const hostManifest = path.join(dist, 'host.json');
    const original = await readFile(hostManifest, 'utf8');
    const source = path.join(root, 'apps/desktop/starter-models');
    const assets = await readdir(source);
    assert.equal(assets.filter((name) => name.endsWith('.json')).length, 14);
    assert.deepEqual(
      (await readdir(path.join(dist, 'starter-models'))).sort(),
      assets.sort(),
    );
    for (const name of assets) {
      assert.deepEqual(
        await readFile(path.join(dist, 'starter-models', name)),
        await readFile(path.join(source, name)),
      );
    }

    for (const file of [
      'dist/starter-models/freight-transport.json',
      'dist/starter-models/NOTICE.txt',
      'schemas/acceptance-plan.schema.json',
      'schemas/default-product-inventory.json',
      'src/developmentReplayCore.ts',
    ]) {
      const bundled = path.join(dir, file);
      const bytes = await readFile(bundled);
      await rm(bundled);
      await assert.rejects(verifyHostResources(dir), {
        code: 'ENOENT',
        path: bundled,
      });
      await writeFile(bundled, bytes);

      const { version, protocol, files } = JSON.parse(original);
      delete files[file];
      const metadata = { version, protocol, files };
      const incompleteBuildId = createHash('sha256')
        .update(JSON.stringify(metadata))
        .digest('hex');
      await writeFile(
        hostManifest,
        JSON.stringify({ ...metadata, buildId: incompleteBuildId }),
      );
      await assert.rejects(verifyHostResources(dir), {
        message: 'HOST_RESOURCE_MISMATCH: ' + file,
      });
      await writeFile(hostManifest, original);
    }
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

it('boots the verified host outside the repository and rejects incompatible or incomplete deployments', async () => {
  const scratch = await mkdtemp(path.join(tmpdir(), 'Evidence 离线 host '));
  const dir = path.join(scratch, 'host');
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
    assert.deepEqual(protocol, { major: 3, minor: 0 });
    checkAppServer(process.execPath, [cli], { cwd: dir, env, buildId });
    const contract = path.join(dir, 'openapi.json');
    await writeFile(
      contract,
      JSON.stringify({
        openapi: '3.1.0',
        info: { title: 'Smoke', version: '1.0.0' },
        paths: {},
      }),
    );
    const comparison = await execute(
      process.execPath,
      [cli, 'diff', contract, contract, '--format', 'json'],
      { cwd: dir, env, timeout: 10_000 },
    );
    assert.deepEqual(JSON.parse(comparison.stdout).changes, []);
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
    const scalar = path.join(dir, 'scalar/scalar.js');
    await writeFile(scalar, 'altered script');
    await assert.rejects(
      verifyHost(dir),
      /HOST_RESOURCE_MISMATCH: scalar\/scalar\.js/,
    );
    await cp(path.join(root, 'dist/cli-host/scalar/scalar.js'), scalar);
    const binary = await verifyInstalledOasdiff(dir);
    const manifest = path.join(dir, 'package.json');
    const original = await readFile(manifest, 'utf8');
    const pkg = JSON.parse(original);
    pkg.dependencies['@oasdiff/oasdiff'] = '0.0.0';
    await writeFile(manifest, JSON.stringify(pkg));
    await assert.rejects(verifyHost(dir), /HOST_OASDIFF_VERSION_MISMATCH/);
    await writeFile(manifest, original);
    if (process.platform !== 'win32') {
      await chmod(binary, 0o644);
      await assert.rejects(verifyHost(dir), /HOST_OASDIFF_NOT_EXECUTABLE/);
    }
    await rm(binary);
    await assert.rejects(verifyHost(dir), { code: 'ENOENT' });

    const modules = path.join(dir, 'node_modules');
    const outside = path.join(scratch, 'node_modules');
    await rename(modules, outside);
    await symlink(outside, modules, 'junction');
    await assert.rejects(verifyHost(dir), /HOST_OASDIFF_OUTSIDE_INSTALL/);
  } finally {
    await rm(scratch, { recursive: true, force: true });
  }
});
