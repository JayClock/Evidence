import { execFile } from 'node:child_process';
import { mkdir, open, readFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const execute = promisify(execFile);
const version = JSON.parse(
  await readFile(
    new URL(
      '../libs/evidence-acceptance/src/fuzz/schemathesis-version.json',
      import.meta.url,
    ),
    'utf8',
  ),
);
const cache = fileURLToPath(
  new URL('../node_modules/.cache/evidence/schemathesis/', import.meta.url),
);
const directory = path.join(cache, version);
const windows = process.platform === 'win32';
const bin = path.join(directory, windows ? 'Scripts' : 'bin');
const python = path.join(bin, windows ? 'python.exe' : 'python');
const schemathesis = path.join(
  bin,
  windows ? 'schemathesis.exe' : 'schemathesis',
);
const packageSpec = `schemathesis==${version}`;
const run = (command, args) =>
  execute(command, args, { timeout: 180_000, windowsHide: true });

const matchesVersion = async () => {
  try {
    const { stdout } = await run(schemathesis, ['--version']);
    return stdout.trim() === `schemathesis, version ${version}`;
  } catch {
    return false;
  }
};

if (!(await matchesVersion())) {
  await mkdir(cache, { recursive: true });
  const lockPath = `${directory}.lock`;
  const lock = await open(lockPath, 'wx').catch((error) => {
    if (error.code === 'EEXIST')
      throw new Error(`Schemathesis setup is locked at ${lockPath}.`);
    throw error;
  });
  try {
    if (!(await matchesVersion())) {
      const hasUv = await run('uv', ['--version']).then(
        () => true,
        () => false,
      );
      if (hasUv) {
        await run('uv', ['venv', '--clear', '--python', '3.12', directory]);
        await run('uv', ['pip', 'install', '--python', python, packageSpec]);
      } else {
        const systemPython = windows ? 'python' : 'python3';
        await run(systemPython, [
          '-c',
          'import sys; sys.exit(sys.version_info < (3, 11))',
        ]).catch(() => {
          throw new Error('Install uv or Python 3.11+ to run pnpm fuzz:setup.');
        });
        await run(systemPython, ['-m', 'venv', '--clear', directory]);
        await run(python, [
          '-m',
          'pip',
          'install',
          '--disable-pip-version-check',
          packageSpec,
        ]);
      }
      if (!(await matchesVersion()))
        throw new Error(`Schemathesis ${version} failed version verification.`);
    }
  } finally {
    await lock.close();
    await rm(lockPath, { force: true });
  }
}
console.log(schemathesis);
