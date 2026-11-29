import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const cwd = fileURLToPath(new URL('..', import.meta.url));
const run = (...args) =>
  execFileSync(process.execPath, ['apps/cli/dist/cli.js', ...args], {
    cwd,
    stdio: 'inherit',
  });

const examples = [
  { name: 'digital-advertising', scopes: ['context.advertising-order'] },
  { name: 'agile-sprint', scopes: ['context.sprint'] },
  { name: 'shared-settlement', scopes: ['context.performance'] },
  {
    name: 'b2b-escrow',
    scopes: [
      'context.procurement',
      'context.escrow',
      'context.fulfillment',
      'context.settlement',
    ],
  },
  // This example ships OpenAPI and leaves its HTTP acceptance stories incomplete.
  { name: 'full-spectrum-procurement', scopes: [], formats: ['--openapi'] },
];

for (const { name, scopes, formats = [] } of examples) {
  const root = `examples/${name}`;
  run(
    'check',
    '--workspace',
    root,
    ...scopes.flatMap((scope) => ['--scope', scope]),
  );
  run('export', '--workspace', root, '--verify', ...formats);
}
