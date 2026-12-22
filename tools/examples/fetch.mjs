import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { checkout, lockedRevision } from './checkout.mjs';

const root = fileURLToPath(new URL('../../examples/', import.meta.url));
const usage = 'Usage: pnpm examples:fetch [--check] <name> [name...]';

try {
  const { values, positionals } = parseArgs({
    options: { check: { type: 'boolean' } },
    allowPositionals: true,
  });
  if (!positionals.length) throw new Error(usage);
  const lock = JSON.parse(
    readFileSync(new URL('../../examples.lock.json', import.meta.url), 'utf8'),
  );
  const selections = [...new Set(positionals)].map((name) => [
    name,
    lockedRevision(lock, name),
  ]);
  for (const [name, revision] of selections)
    console.log(`${name} ${checkout(root, name, revision, values)}`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
