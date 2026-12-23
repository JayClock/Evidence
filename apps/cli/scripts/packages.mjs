import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { hashFile } from '../../../.github/scripts/release/checksums.mjs';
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

export async function verifyReleaseArchive(file, checksums) {
  const digest = await hashFile(file);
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

export const npmPublic = (args) =>
  npm([...args, '--registry', publicRegistry, '--fetch-retries=1'], {
    cwd: root,
    timeout: 90_000,
    maxBuffer: 4 * 1024 * 1024,
  });

export async function publishedIntegrity(spec) {
  try {
    const { stdout } = await npmPublic([
      'view',
      spec,
      'dist.integrity',
      '--json',
      '--prefer-online',
    ]);
    if (!stdout.trim()) throw new Error(`Missing npm integrity for ${spec}.`);
    return JSON.parse(stdout);
  } catch (error) {
    if (/\bE404\b/.test(error.stderr ?? '')) return undefined;
    throw error;
  }
}
