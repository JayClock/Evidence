import { execFile } from 'node:child_process';
import { cp, mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { createSensorsEngine } from '../../libs/evidence-sensors/dist/index.js';
import { discoverExamples } from '../example-workspaces.mjs';

// Build cli and evidence-sensors with Nx before running this script.
const root = fileURLToPath(new URL('../../', import.meta.url));
const examples = join(root, 'examples');
const { workspaces } = discoverExamples(examples);
const run = promisify(execFile);
const sensors = createSensorsEngine();

for (const name of workspaces.filter((name) => name !== 'business')) {
  const source = join(examples, name, '.evidence');
  const workspace = await mkdtemp(join(tmpdir(), 'evidence-strict-delivery-'));
  const target = join(workspace, '.evidence');
  try {
    await cp(join(source, 'model'), join(target, 'model'), { recursive: true });
    for (const file of ['config.json', 'delivery/selection.json']) {
      try {
        await cp(join(source, file), join(target, file));
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
    }
    const modelRoot = join(target, 'model');
    const { entryContextRefs: scopeRefs } = JSON.parse(
      await readFile(join(modelRoot, 'model.json'), 'utf8'),
    );
    const { fmCheck, report } = await sensors.runFullSensors({
      modelRoot,
      scopeRefs,
    });
    if (!fmCheck?.valid || report.blockCount)
      throw new Error(
        [
          ...(fmCheck?.errors ?? []),
          ...report.issues
            .filter(({ severity }) => severity === 'block')
            .map(({ message }) => message),
        ].join('\n'),
      );
    await run(
      process.execPath,
      [
        join(root, 'apps/cli/dist/cli.js'),
        'export',
        '--no-agents-md',
        '--workspace',
        workspace,
      ],
      { cwd: root, maxBuffer: 8 * 1024 * 1024 },
    );
    const contract = JSON.parse(
      await readFile(join(target, 'delivery/release/openapi.json'), 'utf8'),
    );
    const acceptance = await readdir(join(target, 'acceptance'), {
      recursive: true,
    });
    if (
      !contract.openapi?.startsWith('3.1.') ||
      !acceptance.some(
        (file) => file.endsWith('.bru') && !file.endsWith('folder.bru'),
      )
    )
      throw new Error(
        'OpenAPI 3.1 contract or Bruno requests were not generated.',
      );
    console.log(
      `${name} passed FM, full sensors, OpenAPI and Bruno (${report.warnCount} warnings)`,
    );
  } catch (error) {
    console.error(`${name}\n${error.stderr || error.message}`);
    process.exitCode = 1;
  } finally {
    await rm(workspace, { recursive: true, force: true });
  }
}
