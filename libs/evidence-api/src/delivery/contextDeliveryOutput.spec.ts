import { selectAllRoutes } from '../testing/selectedRoutes.js';
import type { HypermediaFormat } from '../http/hypermedia.js';
import {
  mkdtempSync,
  readFileSync,
  readdirSync,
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

it('updates ready outputs, retains blocked bytes, and restores the complete gateway on repair', async () => {
  const model = structuredClone((await fullLifecycleIndex()).document);
  const complete = await planSelectedContexts(model);
  expect(writeContextDelivery(out, complete)).toMatchObject({
    synced: 4,
    blocked: 0,
  });
  expect(writeContextDelivery(out, complete).changedFiles).toEqual([]);
  const procurement = path.join(
    out,
    'services/b42f9151-623d-5450-b4a0-8d9713d923bf/openapi.json',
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
  const gateway = path.join(out, 'openapi.json');
  expect(JSON.parse(readFileSync(gateway, 'utf8'))).toMatchObject({
    'x-evidence-delivery-state': 'partial',
  });
  expect(verifyContextDelivery(out, partial)).toEqual([]);
  writeFileSync(gateway, '{}');
  expect(verifyContextDelivery(out, partial)).toEqual(['openapi.json']);
  rule.expression = expression;
  expect(
    writeContextDelivery(out, await planSelectedContexts(model)),
  ).toMatchObject({ synced: 4, blocked: 0 });
  expect(readdirSync(out).sort()).toEqual([
    'delivery-status.json',
    'manifest.json',
    'openapi.json',
    'services',
  ]);
  expect(
    JSON.parse(readFileSync(gateway, 'utf8'))['x-evidence-delivery-state'],
  ).toBe('complete');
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
  const gateway = path.join(out, 'openapi.json');
  writeFileSync(source, 'model source');
  rmSync(gateway);
  symlinkSync(source, gateway);
  expect(() => writeContextDelivery(out, plan, source)).toThrow(
    'DELIVERY_UNSAFE_OUTPUT',
  );
  expect(readFileSync(source, 'utf8')).toBe('model source');
  expect(readdirSync(out).sort()).toEqual([
    'delivery-status.json',
    'manifest.json',
    'openapi.json',
    'services',
  ]);
});
