import { execFile } from 'node:child_process';
import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, promisify } from 'node:util';
import { startLocalFuzzStub } from '../libs/evidence-acceptance/dist/fuzz/index.js';

const { values } = parseArgs({ options: { example: { type: 'string' } } });
const root = fileURLToPath(new URL('..', import.meta.url));
const examplesDir = path.join(root, 'examples');
const examples = (await readdir(examplesDir, { withFileTypes: true }))
  .filter(
    (entry) =>
      entry.isDirectory() &&
      (values.example === undefined || entry.name === values.example),
  )
  .map(({ name }) => name)
  .sort();
if (!examples.length)
  throw new Error(`Unknown fulfillment example: ${values.example}`);

const execute = promisify(execFile);
const cli = path.join(root, 'apps/cli/dist/cli.js');
for (const example of examples) {
  const workspace = path.join(examplesDir, example);
  console.log(`Fuzzing ${example}`);
  let stub;
  try {
    stub = await startLocalFuzzStub(workspace);
    const { stdout, stderr } = await execute(
      process.execPath,
      [
        cli,
        'fuzz',
        '--workspace',
        workspace,
        '--target',
        stub.targetUrl,
        '--seed',
        '1',
        '--max-examples',
        '10',
      ],
      { cwd: root, maxBuffer: 32 * 1024 * 1024 },
    );
    process.stdout.write(stdout);
    if (stderr) process.stderr.write(stderr);
  } catch (error) {
    process.exitCode = 1;
    if (error.stdout) process.stderr.write(error.stdout);
    if (error.stderr) process.stderr.write(error.stderr);
    if (!error.stdout && !error.stderr) console.error(error.message);
  } finally {
    await stub?.close();
  }
}
