import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { releaseInfo } from '../../../.github/scripts/release/version.mjs';
import { checkHostParity } from './check-host-parity.mjs';
import { verifyHost, verifyHostResources } from './host-bundle.mjs';
import {
  cliName,
  cliVersion,
  execute,
  npm,
  publicRegistry,
  readJson,
  root,
  tarballName,
  verifyReleaseArchive,
} from './packages.mjs';

const repo = 'https://github.com/evidence-modeling/Evidence';

export async function verifyPair(host, installed, version, prerelease) {
  if (!prerelease && releaseInfo('cli', version).prerelease)
    throw Error('A stable desktop cannot bundle a prerelease CLI');
  const manifest = await readJson(path.join(host, 'dist/host.json'));
  const local = await readJson(path.join(host, 'package.json'));
  const published = await readJson(path.join(installed, 'package.json'));
  for (const pkg of [local, published]) {
    assert.equal(pkg.name, cliName);
    assert.equal(pkg.version, version);
  }
  assert.equal(manifest.version, version);
  assert.deepEqual(local.dependencies, published.dependencies);
  assert.equal(
    manifest.buildId,
    await verifyHostResources(installed),
    'Desktop CLI code, protocol or resources differ from the released CLI',
  );
  const buildId = await verifyHost(host);
  await checkHostParity(host, installed);
  return { version, protocol: manifest.protocol, buildId };
}

export async function bindPublishedCli(prerelease) {
  const version = await cliVersion();
  const { tag } = releaseInfo('cli', version);
  const ref = `refs/tags/${tag}`;
  const { stdout } = await execute('git', [
    'ls-remote',
    '--exit-code',
    '--sort=refname',
    repo,
    ref,
    `${ref}^{}`,
  ]);
  // Prefer the peeled commit of an annotated release tag.
  const commit = stdout.trimEnd().split('\n').at(-1).split('\t')[0];
  assert.match(commit, /^[0-9a-f]{40}$/);
  const response = await fetch(
    `${repo}/releases/download/${tag}/SHA256SUMS.txt`,
    {
      signal: AbortSignal.timeout(30_000),
    },
  );
  assert.ok(
    response.ok,
    `Missing public checksums for ${tag} (${response.status})`,
  );
  const checksums = await response.text();
  const scratch = await mkdtemp(path.join(tmpdir(), 'evidence-release-cli-'));
  try {
    const options = { cwd: scratch, timeout: 300_000 };
    const common = [
      '--ignore-scripts',
      '--registry',
      publicRegistry,
      '--prefer-online',
    ];
    await npm(['pack', `${cliName}@${version}`, ...common], options);
    const file = path.join(scratch, tarballName(version));
    const sha256 = await verifyReleaseArchive(file, checksums);
    await npm(
      [
        'install',
        '--prefix',
        scratch,
        '--include=optional',
        '--no-audit',
        '--no-fund',
        '--no-save',
        '--no-package-lock',
        ...common,
        file,
      ],
      options,
    );
    const pair = await verifyPair(
      path.join(root, 'dist/cli-host'),
      path.join(scratch, 'node_modules', cliName),
      version,
      prerelease,
    );
    return { ...pair, tag, commit, sha256 };
  } finally {
    await rm(scratch, { recursive: true, force: true, maxRetries: 5 });
  }
}
