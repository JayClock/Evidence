import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  appendFile,
  chmod,
  copyFile,
  access,
  mkdir,
  mkdtemp,
  rename,
  rm,
  writeFile,
} from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, promisify } from 'node:util';
import { archives, version } from './platforms.mjs';

const execute = promisify(execFile);
const { values } = parseArgs({
  options: {
    platform: { type: 'string', default: process.platform },
    arch: { type: 'string', default: process.arch },
    'out-dir': { type: 'string' },
    fresh: { type: 'boolean' },
  },
});
const platform = `${values.platform}-${values.arch}`;
if (!Object.hasOwn(archives, platform))
  throw new Error(`oasdiff is not packaged for ${platform}.`);
const archive = archives[platform];
const runnable =
  values.platform === process.platform &&
  (values.arch === process.arch || process.platform === 'darwin');
const root = fileURLToPath(new URL('../../', import.meta.url));
const parent = path.join(root, 'node_modules/.cache/evidence/oasdiff', version);
const directory = path.join(parent, platform);
const filename = values.platform === 'win32' ? 'oasdiff.exe' : 'oasdiff';
const binary = path.join(directory, filename);
const matchesVersion = async (executable) => {
  try {
    return (
      (
        await execute(executable, ['--version'], { timeout: 10000 })
      ).stdout.trim() === `oasdiff version ${version}`
    );
  } catch {
    return false;
  }
};

if (
  values.fresh ||
  !runnable ||
  !(await matchesVersion(binary)) ||
  !(await access(path.join(directory, 'LICENSE')).then(
    () => true,
    () => false,
  ))
) {
  await mkdir(parent, { recursive: true });
  const temporary = await mkdtemp(path.join(parent, '.download-'));
  try {
    const url = `https://github.com/oasdiff/oasdiff/releases/download/v${version}/oasdiff_${version}_${archive[0]}.tar.gz`;
    const response = await fetch(url, { signal: AbortSignal.timeout(120000) });
    if (!response.ok)
      throw new Error(`oasdiff download failed: ${response.status}`);
    const bytes = Buffer.from(await response.arrayBuffer());
    if (createHash('sha256').update(bytes).digest('hex') !== archive[1])
      throw new Error('oasdiff archive checksum mismatch.');
    const file = path.join(temporary, 'archive.tar.gz');
    await writeFile(file, bytes);
    await execute('tar', ['-xzf', file, '-C', temporary, filename, 'LICENSE'], {
      timeout: 30000,
    });
    await rm(file);
    await chmod(path.join(temporary, filename), 0o755);
    if (runnable && !(await matchesVersion(path.join(temporary, filename))))
      throw new Error('oasdiff version verification failed.');
    await mkdir(directory, { recursive: true });
    for (const entry of [filename, 'LICENSE'])
      await rename(path.join(temporary, entry), path.join(directory, entry));
  } finally {
    await rm(temporary, { recursive: true, force: true });
  }
}
if (values['out-dir']) {
  const destination = path.resolve(values['out-dir']);
  await mkdir(destination, { recursive: true });
  for (const entry of [filename, 'LICENSE'])
    await copyFile(path.join(directory, entry), path.join(destination, entry));
  await chmod(path.join(destination, filename), 0o755);
} else if (process.env.GITHUB_PATH && runnable)
  await appendFile(process.env.GITHUB_PATH, `${directory}\n`);
console.log(binary);
