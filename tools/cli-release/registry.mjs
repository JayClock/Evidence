import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { createReadStream } from 'node:fs';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import {
  cliName,
  cliVersion,
  npm,
  packages,
  readJson,
  releaseTag,
  tarballName,
} from './packages.mjs';

const publicRegistry = 'https://registry.npmjs.org';

async function verifyTarballs(tarballs, version) {
  const manifest = await readFile(
    path.join(tarballs, 'SHA256SUMS.txt'),
    'utf8',
  );
  const files = new Map();
  for (const line of manifest.trimEnd().split(/\r?\n/)) {
    const entry = /^([a-f0-9]{64})  ([\w.-]+\.tgz)$/.exec(line);
    assert.ok(entry, `Malformed SHA256SUMS.txt entry: ${line}`);
    const [, digest, file] = entry;
    assert.ok(!files.has(file), `Duplicate checksum for ${file}`);
    files.set(file, digest);
  }
  for (const name of packages) {
    const file = tarballName(name, version);
    assert.ok(files.has(file), `Missing checksum for ${file}`);
    const hash = createHash('sha256');
    for await (const chunk of createReadStream(path.join(tarballs, file))) {
      hash.update(chunk);
    }
    assert.equal(
      hash.digest('hex'),
      files.get(file),
      `Checksum mismatch for ${file}`,
    );
  }
  assert.equal(
    files.size,
    packages.length,
    'Unexpected entries in SHA256SUMS.txt',
  );
}

export async function withCandidateRegistry(tarballs, run) {
  tarballs = path.resolve(tarballs);
  const version = await cliVersion();
  const { distTag } = releaseTag(version);
  await verifyTarballs(tarballs, version);

  const scratch = await mkdtemp(path.join(tmpdir(), 'evidence-cli-registry-'));
  const tools = path.join(scratch, 'tools');
  const config = path.join(scratch, 'verdaccio.yaml');
  const userConfig = path.join(scratch, 'npmrc');
  const globalConfig = path.join(scratch, 'global-npmrc');
  const cache = path.join(scratch, 'npm-cache');
  const env = Object.fromEntries(
    Object.entries(process.env).filter(
      ([key]) =>
        !/^(npm_config_|npm_token$|node_auth_token$|node_path$|node_options$|evidence_oasdiff_bin$|evidence_acceptance_auth_profiles$)/i.test(
          key,
        ),
    ),
  );
  const npmArgs = [
    '--userconfig',
    userConfig,
    '--globalconfig',
    globalConfig,
    '--cache',
    cache,
  ];
  const npmOptions = {
    cwd: scratch,
    env,
    timeout: 300_000,
    maxBuffer: 4 * 1024 * 1024,
  };
  try {
    await Promise.all([
      writeFile(userConfig, '', { mode: 0o600 }),
      writeFile(globalConfig, ''),
    ]);
    console.log(
      'Starting an isolated Verdaccio registry for the release tarballs',
    );
    await npm(
      [
        'install',
        '--prefix',
        tools,
        '--no-save',
        '--no-package-lock',
        '--no-audit',
        '--no-fund',
        '--registry',
        publicRegistry,
        ...npmArgs,
        'verdaccio@6.11.4',
      ],
      npmOptions,
    );
    const port = await availablePort();
    const registry = `http://127.0.0.1:${port}`;
    const scope = cliName.split('/')[0];
    await writeFile(
      config,
      `storage: ./storage
# npm base64-encodes tarballs in publish requests; Darwin alone is ~14 MB.
max_body_size: 32mb
uplinks: {}
packages:
  '${scope}/*':
    access: $all
    publish: $authenticated
log: { type: stdout, format: pretty, level: warn }
`,
    );
    const verdaccio = path.join(tools, 'node_modules/verdaccio');
    const { bin } = await readJson(path.join(verdaccio, 'package.json'));
    const child = spawn(
      process.execPath,
      [
        path.join(verdaccio, typeof bin === 'string' ? bin : bin.verdaccio),
        '--config',
        config,
        '--listen',
        `127.0.0.1:${port}`,
      ],
      { cwd: scratch, env, stdio: 'inherit' },
    );
    let spawnError;
    child.on('error', (error) => {
      spawnError = error;
    });
    const closed = new Promise((resolve) => child.once('close', resolve));
    try {
      await waitForRegistry(registry, () => {
        if (spawnError) throw spawnError;
        return child.exitCode === null && child.signalCode === null;
      });
      const response = await fetch(
        `${registry}/-/user/org.couchdb.user:smoke`,
        {
          method: 'PUT',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            name: 'smoke',
            password: randomBytes(24).toString('hex'),
            type: 'user',
          }),
          signal: AbortSignal.timeout(5000),
        },
      );
      assert.ok(
        response.ok,
        `Verdaccio registration failed (${response.status})`,
      );
      const { token } = await response.json();
      assert.ok(token, 'Verdaccio did not return an npm token');
      await writeFile(userConfig, `//127.0.0.1:${port}/:_authToken=${token}\n`);
      try {
        for (const name of packages) {
          const { stdout } = await npm(
            [
              'publish',
              path.join(tarballs, tarballName(name, version)),
              '--json',
              '--tag',
              distTag,
              '--ignore-scripts',
              '--registry',
              registry,
              ...npmArgs,
            ],
            npmOptions,
          );
          const metadata = JSON.parse(stdout);
          assert.equal(
            metadata.name,
            name,
            'Unexpected package name in tarball',
          );
          assert.equal(
            metadata.version,
            version,
            `Unexpected version for ${name}`,
          );
        }
      } finally {
        // Replace publish credentials with a read-only scope mapping. npm fetches
        // third-party dependencies directly instead of caching them twice.
        await writeFile(userConfig, `${scope}:registry=${registry}/\n`);
      }
      return await run({ registry: publicRegistry, env, npmArgs, version });
    } finally {
      if (child.exitCode === null && child.signalCode === null && child.pid) {
        child.kill();
      }
      await closed;
    }
  } finally {
    await rm(scratch, { recursive: true, force: true, maxRetries: 5 });
  }
}

async function availablePort() {
  const probe = createServer().listen(0, '127.0.0.1');
  await once(probe, 'listening');
  const { port } = probe.address();
  await new Promise((resolve) => probe.close(resolve));
  return port;
}

async function waitForRegistry(url, running) {
  for (let i = 0; i < 100 && running(); i++) {
    const response = await fetch(`${url}/-/ping`, {
      signal: AbortSignal.timeout(1000),
    }).catch(() => undefined);
    if (response?.ok && running()) {
      await response.body?.cancel();
      return;
    }
    await response?.body?.cancel();
    await sleep(200);
  }
  throw new Error(`Verdaccio did not start at ${url}`);
}
