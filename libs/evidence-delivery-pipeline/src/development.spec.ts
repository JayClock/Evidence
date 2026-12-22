import {
  existsSync,
  mkdtempSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import ts from 'typescript';
import { expect, it, onTestFinished } from 'vitest';
import {
  initializeWorkspace,
  readModelRoot,
  readWorkspaceConfig,
  writeWorkspaceConfig,
  type WorkspaceDeliveryConfig,
} from '@evidence/model-io';
import { createCatalogModel } from '@evidence/model-core/testing';
import { readDevelopmentSummary, startWorkspaceMock } from './development.js';
import { rebuildMarkdown } from './publishedMarkdown.js';
import {
  planWorkspaceDeliverables,
  commitWorkspaceDeliverables,
  verifyWorkspaceDeliverables,
} from './syncDeliverables.js';

const types = 'types/api.d.ts';
const scenarios = 'mock/scenarios.json';
const handlers = 'mock/msw/handlers.ts';
const all = {
  types: ['typescript'],
  mock: ['http', 'msw'],
} satisfies WorkspaceDeliveryConfig['development'];
async function setup(commodity = false) {
  const root = mkdtempSync(path.join(tmpdir(), 'development-'));
  onTestFinished(() => rmSync(root, { recursive: true, force: true }));
  const fixture = path.resolve(
    import.meta.dirname,
    '../../evidence-model-core/tests/fixtures/regression/commodity-rfp',
  );
  const config = commodity ? readWorkspaceConfig(fixture) : {};
  const document = commodity
    ? (await readModelRoot(path.join(fixture, '.evidence/model'))).document
    : createCatalogModel();
  const workspace = await initializeWorkspace(root, document);
  const directory = path.join(workspace.delivery, 'development');
  const file = (name: string) => path.join(directory, name);
  const configure = async (
    development?: WorkspaceDeliveryConfig['development'],
  ) =>
    writeWorkspaceConfig(root, {
      ...config,
      delivery: {
        ...config.delivery,
        githubWorkflows: false,
        agentsMd: false,
        development,
      },
    });
  const plan = (scope = {}) =>
    planWorkspaceDeliverables(workspace, document, scope);
  const publish = async (scope = {}) => {
    const output = await plan(scope);
    await commitWorkspaceDeliverables(workspace, output);
    return output;
  };
  const verify = async (scope = {}) =>
    verifyWorkspaceDeliverables(
      workspace,
      await plan({ ...scope, verify: true }),
    );
  return {
    root,
    directory,
    file,
    workspace,
    configure,
    plan,
    publish,
    verify,
    document,
  };
}

it('publishes only selected products, repairs missing files and retires only unchanged owned outputs', async () => {
  const { directory, file, workspace, configure, publish, verify } =
    await setup();
  await configure();
  const off = await publish();
  expect(existsSync(directory)).toBe(false);
  for (const [choice, expected] of [
    [{ types: ['typescript'] }, [types]],
    [{ mock: ['http'] }, [scenarios]],
    [{ mock: ['msw'] }, [scenarios, handlers]],
    [all, [types, scenarios, handlers]],
  ] satisfies [WorkspaceDeliveryConfig['development'], string[]][]) {
    await configure(choice);
    const output = await publish();
    expect(Object.keys(output.developmentFiles!).sort()).toEqual(
      [...expected, 'manifest.json'].sort(),
    );
    expect(output.acceptanceFiles?.['evidence-acceptance.json']).toEqual(
      off.acceptanceFiles?.['evidence-acceptance.json'],
    );
    for (const name of [types, scenarios, handlers])
      expect(existsSync(file(name))).toBe(expected.includes(name));
    expect(await verify()).toEqual([]);
  }
  const original = readFileSync(file(handlers));
  rmSync(file(handlers));
  expect(await verify()).toContainEqual({
    kind: 'missing',
    path: '.evidence/delivery/development/' + handlers,
  });
  await publish();
  expect(readFileSync(file(handlers))).toEqual(original);
  const notes = file('custom.ts');
  writeFileSync(notes, 'owned by the user');
  writeFileSync(file(handlers), 'edited');
  expect(await verify()).toContainEqual({
    kind: 'modified',
    path: '.evidence/delivery/development/' + handlers,
  });
  await configure();
  expect(await verify()).toContainEqual({
    kind: 'extra',
    path: '.evidence/delivery/development/' + types,
  });
  await expect(publish()).rejects.toThrow('DEVELOPMENT_UNOWNED');
  expect(readFileSync(file(handlers), 'utf8')).toBe('edited');
  expect(existsSync(file(types))).toBe(true);
  writeFileSync(file(handlers), original);
  await publish();
  for (const name of [types, scenarios, handlers, 'manifest.json'])
    expect(existsSync(file(name))).toBe(false);
  expect(readFileSync(notes, 'utf8')).toBe('owned by the user');
  expect(existsSync(workspace.release)).toBe(true);
}, 30000);

it.each([types, handlers])(
  'preserves hand-written %s and aborts the entire generation',
  async (name) => {
    const { file, configure, publish, workspace } = await setup();
    await configure(all);
    mkdirSync(path.dirname(file(name)), { recursive: true });
    writeFileSync(file(name), 'local');
    await expect(publish()).rejects.toThrow('DEVELOPMENT_UNOWNED');
    expect(readFileSync(file(name), 'utf8')).toBe('local');
    expect(existsSync(path.join(workspace.release, 'openapi.json'))).toBe(
      false,
    );
  },
);

it('invalidates replay after either partial publication, never via GitHub-only, and restores it from a full batch', async () => {
  const { root, file, configure, publish, verify, document, workspace } =
    await setup();
  const flowId = 'publish__domain__new__input-forbidden-field';
  await configure(all);
  const initial = await publish();
  expect(initial.development?.flows).toContain(flowId);
  expect(readDevelopmentSummary(root)?.stale).toBe(false);
  const index = readFileSync(workspace.index, 'utf8');
  expect(index).toContain('mock/msw/handlers.ts');
  rmSync(workspace.index);
  await rebuildMarkdown(workspace);
  expect(readFileSync(workspace.index, 'utf8')).toEqual(index);
  expect(await verify({ tests: true })).toEqual([]);
  expect(await verify({ openapi: true })).toEqual([]);
  const server = await startWorkspaceMock(root, flowId, 0);
  server.close();
  const stale = async () => {
    await expect(startWorkspaceMock(root, flowId, 0)).rejects.toThrow(
      'evidence export',
    );
  };
  for (const scope of [{ openapi: true }, { tests: true }]) {
    const before = readFileSync(file(scenarios));
    document.manifest.name += ' changed';
    await publish({ openapi: false, tests: false });
    expect(readDevelopmentSummary(root)?.stale).toBe(false);
    await publish(scope);
    expect(readFileSync(file(scenarios))).toEqual(before);
    expect(readDevelopmentSummary(root)?.stale).toBe(true);
    await stale();
    await publish();
    expect(readDevelopmentSummary(root)?.stale).toBe(false);
  }
  for (const target of [
    file(scenarios),
    path.join(workspace.release, 'openapi.json'),
    path.join(workspace.acceptance, 'evidence-acceptance.json'),
  ]) {
    const original = readFileSync(target);
    writeFileSync(target, '{}');
    await stale();
    writeFileSync(target, original);
  }
  const manifest = JSON.parse(readFileSync(file('manifest.json'), 'utf8'));
  manifest.types.options.defaultNonNullable = true;
  writeFileSync(
    file('manifest.json'),
    JSON.stringify(manifest, null, 2) + '\n',
  );
  await stale();
  expect(await verify()).toContainEqual({
    kind: 'modified',
    path: '.evidence/delivery/development/manifest.json',
  });
}, 60000);

it('compiles isolated request, HAL success and field-error consumers against the release alone', async () => {
  const { file, configure, publish, root } = await setup(true);
  await configure(all);
  await publish({ openapi: true });
  expect(existsSync(file(scenarios))).toBe(false);
  const client = path.join(root, 'client.ts');
  writeFileSync(
    client,
    `
    import type { operations } from './.evidence/delivery/development/types/api';
    type Sign = operations['signContractCommodityOrder'];
    type Input = Sign['requestBody']['content']['application/json'];
    const input: Input = { sku: 'cotton-01', quantity: 3, unit_price_minor: 1500 };
    // @ts-expect-error generated identifier
    const id: Input = {...input, id:'wrong'};
    // @ts-expect-error service clock
    const time: Input = {...input, signed_at:'wrong'};
    // @ts-expect-error computed total
    const total: Input = {...input, total_amount_minor:4500};
    // @ts-expect-error required quantity
    const missing: Input = {sku:'cotton-01', unit_price_minor:1500};
    declare const success: Sign['responses'][201]['content']['application/hal+json'];
    const fields: [string,string,number] = [success.id,success.signed_at,success.total_amount_minor];
    declare const problem: Sign['responses'][422]['content']['application/problem+json'];
    const pointer: string | undefined = problem.errors?.[0]?.pointer;
  `,
  );
  const program = ts.createProgram([client], {
    strict: true,
    types: [],
    noEmit: true,
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
  });
  expect(
    ts
      .getPreEmitDiagnostics(program)
      .map((d) => ts.flattenDiagnosticMessageText(d.messageText, '\n')),
  ).toEqual([]);
}, 15000);
