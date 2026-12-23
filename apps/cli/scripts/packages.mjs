import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream, existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

export const root = fileURLToPath(new URL('../../../', import.meta.url));
export const cliName = '@evidence-modeling/cli';
export const publicRegistry = 'https://registry.npmjs.org/';
export const stageDir = path.join(root, 'dist/npm-release');
export const tarballDir = path.join(stageDir, 'tarballs');
export const tarballName = (version) =>
  `${cliName.slice(1).replace('/', '-')}-${version}.tgz`;
export const readJson = async (file) =>
  JSON.parse(await readFile(file, 'utf8'));
export const execute = promisify(execFile);
export const cliVersion = async () =>
  (await readJson(path.join(root, 'apps/cli/package.json'))).version;

export async function hashFile(file, algorithm, encoding) {
  const hash = createHash(algorithm);
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest(encoding);
}

export async function verifyReleaseArchive(file, checksums) {
  const digest = await hashFile(file, 'sha256', 'hex');
  const name = path.basename(file);
  assert.equal(
    checksums.trimEnd(),
    `${digest}  ${name}`,
    `Unverified npm archive: ${name}`,
  );
  return digest;
}

// Use the npm distributed with Node on Windows; .cmd files are not executable
// via execFile and shell interpolation would break paths containing spaces.
export function npm(args, options) {
  if (process.platform !== 'win32') return execute('npm', args, options);
  const entry = path.join(
    path.dirname(process.execPath),
    'node_modules/npm/bin/npm-cli.js',
  );
  if (!existsSync(entry))
    throw new Error(`Cannot find npm beside Node: ${entry}`);
  return execute(process.execPath, [entry, ...args], options);
}

export function releaseTag(version) {
  const core =
    /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/;
  const match = typeof version === 'string' && core.exec(version);
  if (!match || match[4]?.split('.').some((part) => /^0\d+$/.test(part)))
    throw new Error(
      `Expected a CLI SemVer without build metadata, got ${version}.`,
    );
  return { tag: `cli-v${version}`, distTag: match[4] ? 'next' : 'latest' };
}
