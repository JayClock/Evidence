import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { archives } from '../oasdiff/platforms.mjs';

export const root = fileURLToPath(new URL('../../', import.meta.url));
export const cliName = '@jayclock/evidence-cli';
export const platformPackage = (platform) => `${cliName}-oasdiff-${platform}`;
export const packages = [
  ...Object.keys(archives).map(platformPackage),
  cliName,
];
export const stageDir = path.join(root, 'dist/npm-release');
export const tarballDir = path.join(stageDir, 'tarballs');
export const tarballName = (name, version) =>
  `${name.slice(1).replace('/', '-')}-${version}.tgz`;
export const readJson = async (file) =>
  JSON.parse(await readFile(file, 'utf8'));
export const execute = promisify(execFile);
export const cliVersion = async () =>
  (await readJson(path.join(root, 'apps/cli/package.json'))).version;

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
