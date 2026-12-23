import assert from 'node:assert/strict';
import { hash } from 'node:crypto';
import { checksumLine } from '../../../.github/scripts/release/checksums.mjs';
import {
  copyFile,
  mkdir,
  readdir,
  readFile,
  rm,
  writeFile,
} from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const releaseDir = fileURLToPath(
  new URL('../out/release/', import.meta.url),
);
export const targets = ['darwin-arm64', 'darwin-x64', 'linux-x64', 'win32-x64'];

function patterns(target) {
  const [platform, arch] = target.split('-');
  return {
    darwin: [
      new RegExp(`-${arch}\\.dmg$`),
      new RegExp(`-darwin-${arch}-.+\\.zip$`),
    ],
    win32: [/\.exe$/, /-full\.nupkg$/, /^RELEASES$/],
    linux: [/\.deb$/, /\.rpm$/],
  }[platform];
}

function checkAssetSet(platforms, names) {
  const expected = platforms.flatMap(patterns);
  for (const name of names) {
    const index = expected.findIndex((pattern) => pattern.test(name));
    assert(index >= 0, `Unexpected asset: ${name}`);
    expected.splice(index, 1);
  }
  assert.equal(
    expected.length,
    0,
    `Incomplete assets for ${platforms.join(', ')}`,
  );
}

export function verifyGithubAssets(checksums, assets, includeManifest) {
  const expected = new Map();
  for (const line of checksums.trimEnd().split(/\r?\n/)) {
    const row = /^([0-9a-f]{64}) {2}([\w.+-]+)$/.exec(line);
    assert(row && !expected.has(row[2]), `Invalid checksum row: ${line}`);
    expected.set(row[2], `sha256:${row[1]}`);
  }
  checkAssetSet(targets, [...expected.keys()]);
  // A draft retry replaces the old manifest after the installers pass.
  if (includeManifest)
    expected.set('SHA256SUMS.txt', `sha256:${hash('sha256', checksums)}`);
  for (const { name, digest } of assets) {
    if (!includeManifest && name === 'SHA256SUMS.txt') continue;
    assert(
      expected.has(name) && expected.get(name) === digest,
      `GitHub asset mismatch: ${name}`,
    );
    expected.delete(name);
  }
  assert.equal(
    expected.size,
    0,
    `Missing assets: ${[...expected.keys()].join(', ')}`,
  );
}

export async function inventory(dir, target) {
  const manifest = `SHA256SUMS-${target}.txt`;
  const names = (await readdir(dir)).filter((name) => name !== manifest).sort();
  checkAssetSet([target], names);
  return (
    await Promise.all(names.map((name) => checksumLine(path.join(dir, name))))
  ).join('');
}

/** Stage exactly this make run, with the same basenames Forge sends to GitHub. */
export async function stageMakeResults(_config, results) {
  const outputs = new Map();
  for (const result of results) {
    const target = `${result.platform}-${result.arch}`;
    const dir = path.join(releaseDir, target);
    if (!outputs.has(target)) {
      await rm(dir, { force: true, recursive: true });
      await mkdir(dir, { recursive: true });
      outputs.set(target, dir);
    }
    const staged = [];
    for (const file of result.artifacts) {
      const destination = path.join(
        dir,
        // GitHub replaces spaces in product names and tildes in Debian prereleases.
        path
          .basename(file)
          .replace(/[^\w.@+-]+/g, '.')
          .replace(/\.{2,}/g, '.'),
      );
      await copyFile(file, destination);
      staged.push(destination);
    }
    result.artifacts = staged;
  }
  for (const [target, dir] of outputs) {
    await writeFile(
      path.join(dir, `SHA256SUMS-${target}.txt`),
      await inventory(dir, target),
    );
  }
  return results;
}

export async function verifyLocal(dir, target) {
  const actual = await inventory(dir, target);
  const recorded = await readFile(
    path.join(dir, `SHA256SUMS-${target}.txt`),
    'utf8',
  );
  assert.equal(actual, recorded, `Checksum mismatch for ${target}`);
  return actual;
}
