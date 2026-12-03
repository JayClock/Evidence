import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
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

export async function sha256(file) {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest('hex');
}

export function checkAssetSet(target, names) {
  const [platform, arch] = target.split('-');
  const expected = {
    darwin: [
      new RegExp(`-${arch}\\.dmg$`),
      new RegExp(`-darwin-${arch}-.+\\.zip$`),
    ],
    win32: [/\.exe$/, /-full\.nupkg$/, /^RELEASES$/],
    linux: [/\.deb$/, /\.rpm$/],
  }[platform];
  assert(
    expected &&
      names.length === expected.length &&
      expected.every((pattern) => names.some((name) => pattern.test(name))),
    `Unexpected assets for ${target}: ${names.join(', ')}`,
  );
}

export async function inventory(dir, target) {
  const manifest = `SHA256SUMS-${target}.txt`;
  const names = (await readdir(dir)).filter((name) => name !== manifest).sort();
  checkAssetSet(target, names);
  return (
    await Promise.all(
      names.map(
        async (name) => `${await sha256(path.join(dir, name))}  ${name}\n`,
      ),
    )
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
