import { selectAllRoutes } from '../testing/selectedRoutes.js';
import type { HypermediaFormat } from '../http/hypermedia.js';
import {
  mkdtempSync,
  readFileSync,
  readdirSync,
  renameSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { fullLifecycleIndex } from '../testing/fixtures.js';
import { planContextDelivery } from './contextDelivery.js';

async function planSelectedContexts(
  model: Parameters<typeof planContextDelivery>[0],
  format?: HypermediaFormat,
) {
  return planContextDelivery(
    model,
    format,
    selectAllRoutes((await fullLifecycleIndex()).document),
  );
}
import {
  verifyContextDelivery,
  writeContextDelivery,
} from './contextDeliveryOutput.js';

let root: string;
let out: string;
beforeEach(() => {
  root = mkdtempSync(path.join(realpathSync(tmpdir()), 'context-delivery-'));
  out = path.join(root, '.evidence/delivery');
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

it('updates ready outputs, retains blocked bytes, and restores the complete aggregate on repair', async () => {
  const model = structuredClone((await fullLifecycleIndex()).document);
  const complete = await planSelectedContexts(model);
  expect(writeContextDelivery(out, complete)).toMatchObject({
    synced: 4,
    blocked: 0,
  });
  expect(writeContextDelivery(out, complete).changedFiles).toEqual([]);
  const procurement = path.join(
    out,
    'contexts/b42f9151-623d-5450-b4a0-8d9713d923bf/openapi.json',
  );
  const before = readFileSync(procurement);
  const rule = model.rules.find(
    ({ contextRef }) => contextRef === 'b42f9151-623d-5450-b4a0-8d9713d923bf',
  )!;
  const expression = rule.expression;
  rule.expression = '(';
  const partial = await planSelectedContexts(model);
  expect(writeContextDelivery(out, partial)).toMatchObject({
    synced: 3,
    blocked: 1,
  });
  expect(readFileSync(procurement)).toEqual(before);
  const aggregate = path.join(out, 'openapi.json');
  expect(JSON.parse(readFileSync(aggregate, 'utf8'))).toEqual(
    partial.aggregate,
  );
  expect(verifyContextDelivery(out, partial)).toEqual([]);
  writeFileSync(aggregate, '{}');
  expect(verifyContextDelivery(out, partial)).toEqual(['openapi.json']);
  rule.expression = expression;
  expect(
    writeContextDelivery(out, await planSelectedContexts(model)),
  ).toMatchObject({ synced: 4, blocked: 0 });
  expect(readdirSync(out).sort()).toEqual([
    'contexts',
    'delivery-status.json',
    'manifest.json',
    'openapi.json',
  ]);
  expect(JSON.parse(readFileSync(aggregate, 'utf8'))).toEqual(
    complete.aggregate,
  );
});

it('rejects symlinked artifacts and an output owned by another model source', async () => {
  const { document } = await fullLifecycleIndex();
  const plan = await planSelectedContexts(document);
  const source = path.join(root, 'one.evidence.json');
  writeContextDelivery(out, plan, source);
  expect(() =>
    writeContextDelivery(out, plan, path.join(root, 'two.evidence.json')),
  ).toThrow('DELIVERY_MODEL_MISMATCH');
  if (process.platform === 'win32') return; // Creating symlinks requires Windows developer mode.
  const aggregate = path.join(out, 'openapi.json');
  writeFileSync(source, 'model source');
  rmSync(aggregate);
  symlinkSync(source, aggregate);
  expect(() => writeContextDelivery(out, plan, source)).toThrow(
    'DELIVERY_UNSAFE_OUTPUT',
  );
  expect(readFileSync(source, 'utf8')).toBe('model source');
  expect(readdirSync(out).sort()).toEqual([
    'contexts',
    'delivery-status.json',
    'manifest.json',
    'openapi.json',
  ]);
});

it('upgrades owned v10 drafts while preserving edited and unrelated workspace files', async () => {
  const { document } = await fullLifecycleIndex();
  const plan = await planSelectedContexts(document);
  writeContextDelivery(out, plan);
  const legacy = path.join(out, 'services');
  renameSync(path.join(out, 'contexts'), legacy);
  const [edited, pristine] = plan.contexts;
  const notes = path.join(legacy, edited!.contextId, 'README.md');
  writeFileSync(notes, 'local notes');
  writeFileSync(path.join(legacy, 'notes.md'), 'other');
  expect(verifyContextDelivery(out, plan)).toContain(
    `services/${pristine!.contextId}/openapi.json`,
  );
  writeContextDelivery(out, plan);
  expect(readFileSync(notes, 'utf8')).toBe('local notes');
  expect(readdirSync(legacy).sort()).toEqual(
    [edited!.contextId, 'notes.md'].sort(),
  );
  expect(verifyContextDelivery(out, plan)).toEqual([]);
});
