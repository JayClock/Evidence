import { execFile } from 'node:child_process';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, promisify } from 'node:util';
import { startLocalFuzzStub } from '../libs/evidence-acceptance/dist/fuzz/index.js';

const { values } = parseArgs({
  options: { example: { type: 'string' }, schemathesis: { type: 'string' } },
});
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
const command = values.schemathesis ? path.resolve(values.schemathesis) : 'uvx';
const prefix = values.schemathesis
  ? []
  : ['--from', 'schemathesis==4.35.0', 'schemathesis'];
for (const example of examples) {
  const workspace = path.join(examplesDir, example);
  console.log(`Fuzzing ${example}`);
  const scratch = await mkdtemp(
    path.join(tmpdir(), 'evidence-contract-check-'),
  );
  let stub;
  try {
    stub = await startLocalFuzzStub(workspace);
    const { stdout, stderr } = await execute(
      command,
      [
        ...prefix,
        'run',
        path.join(workspace, '.evidence/delivery/release/openapi.json'),
        '--url',
        stub.targetUrl,
        '--mode',
        'negative',
        '--phases',
        'coverage,fuzzing',
        '--checks',
        'not_a_server_error,status_code_conformance,content_type_conformance,response_schema_conformance',
        '--generation-database',
        ':memory:',
        '--max-redirects',
        '0',
        '--seed',
        '1',
        '--max-examples',
        '10',
      ],
      { cwd: scratch, maxBuffer: 32 * 1024 * 1024 },
    );
    process.stdout.write(stdout);
    if (stderr) process.stderr.write(stderr);
  } catch (error) {
    process.exitCode = 1;
    if (error.stdout) process.stderr.write(error.stdout);
    if (error.stderr) process.stderr.write(error.stderr);
    if (!error.stdout && !error.stderr) console.error(error.message);
  } finally {
    try {
      await stub?.close();
    } finally {
      await rm(scratch, { recursive: true, force: true });
    }
  }
}
