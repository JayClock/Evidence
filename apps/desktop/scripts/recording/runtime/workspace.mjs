import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { cp, readdir, readFile, readlink, stat } from 'node:fs/promises';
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

const fixtures = {
  'commodity-rfp': { directory: 'regression', config: true },
  'column-subscription': { directory: 'regression', config: true },
  procurement: { directory: 'acceptance' },
  'home-renovation': { directory: 'acceptance', config: true },
  'multi-context-procurement': { directory: 'models', config: true },
  'shared-evidence-performance': { directory: 'models', bare: true },
  'valid-traceable-subscription': { directory: 'models', bare: true },
};

export async function copyFixture(temp, name) {
  assert(Object.hasOwn(fixtures, name), 'Unknown recording fixture: ' + name);
  const { directory, bare, config } = fixtures[name];
  const source = path.join(
    root,
    'libs/evidence-model-core/tests/fixtures',
    directory,
    name,
  );
  const workspace = path.join(temp, name);
  const model = bare ? source : path.join(source, '.evidence/model');
  const manifest = path.join(model, 'model.json');
  assert((await stat(manifest)).isFile(), 'Missing model file: ' + manifest);
  await cp(model, path.join(workspace, '.evidence/model'), {
    recursive: true,
    filter: (file) => path.basename(file) !== '.DS_Store',
  });
  if (config)
    await cp(
      path.join(source, '.evidence/config.json'),
      path.join(workspace, '.evidence/config.json'),
    );
  return workspace;
}

export function demoWorkspace(env = process.env) {
  assert(
    env.EVIDENCE_DEMO_WORKSPACE?.trim(),
    'Demo not run. Set EVIDENCE_DEMO_WORKSPACE to a workspace with verified delivery files.',
  );
  return path.resolve(env.EVIDENCE_DEMO_WORKSPACE);
}

export async function copyDemoWorkspace(temp, source = demoWorkspace()) {
  const workspace = path.join(temp, 'demo-workspace');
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
