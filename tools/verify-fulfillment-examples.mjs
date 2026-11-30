import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const cwd = fileURLToPath(new URL('..', import.meta.url));
const run = (...args) =>
  execFileSync(process.execPath, ['apps/cli/dist/cli.js', ...args], {
    cwd,
    stdio: 'inherit',
  });

for (const entry of readdirSync(join(cwd, 'examples'), {
  withFileTypes: true,
})) {
  if (!entry.isDirectory()) continue;
  const root = join('examples', entry.name);
  const manifest = JSON.parse(
    readFileSync(join(cwd, root, '.evidence/model/model.json'), 'utf8'),
  );
  if (!manifest.entryContextRefs?.length)
    throw new Error(root + ': missing entry contexts');
  run(
    'check',
    '--workspace',
    root,
    ...manifest.entryContextRefs.flatMap((scope) => ['--scope', scope]),
  );
  run('export', '--workspace', root, '--verify');
}
