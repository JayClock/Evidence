import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { cp, readdir, readFile, readlink } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = fileURLToPath(new URL('../../../../../', import.meta.url));

export async function readAcceptancePlan(workspace) {
  const file = path.join(
    workspace,
    '.evidence/acceptance/evidence-acceptance.json',
  );
  const plan = JSON.parse(await readFile(file, 'utf8'));
  assert.ok(
    plan?.kind === 'AcceptancePlan' &&
      Object.keys(plan).length === 3 &&
      Object.hasOwn(plan, 'source') &&
      Object.hasOwn(plan, 'data') &&
      Array.isArray(plan.data?.flows),
    `${file}: expected current AcceptancePlan`,
  );
  return plan;
}

export async function fileDigest(file) {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest('hex');
}

// Include names and link targets. Do not follow links out of the packaged bundle.
export async function treeDigest(directory) {
  const hash = createHash('sha256');
  async function visit(dir) {
    const entries = await readdir(dir, { withFileTypes: true });
    for (const item of entries.sort((a, b) => (a.name < b.name ? -1 : 1))) {
      if (item.name === '.DS_Store') continue;
      const file = path.join(dir, item.name);
      if (item.isDirectory()) await visit(file);
      else
        hash.update(
          JSON.stringify([
            path.relative(directory, file).split(path.sep).join('/'),
            item.isSymbolicLink()
              ? ['link', await readlink(file)]
              : await fileDigest(file),
          ]),
        );
    }
  }
  await visit(directory);
  return hash.digest('hex');
}

export async function copyExample(temp, example) {
  assert.match(example, /^[a-z0-9-]+$/);
  const source = path.join(root, 'examples', example);
  const workspace = path.join(temp, example);
  for (const name of [
    'AGENTS.md',
    '.github/workflows',
    '.evidence/INDEX.md',
    '.evidence/markdown.json',
    '.evidence/model',
    '.evidence/config.json',
    '.evidence/acceptance',
    '.evidence/delivery',
    '.evidence/stories',
  ]) {
    await cp(path.join(source, name), path.join(workspace, name), {
      recursive: true,
      filter: (_, dest) => !dest.endsWith('.DS_Store'),
    });
  }
  return workspace;
}
