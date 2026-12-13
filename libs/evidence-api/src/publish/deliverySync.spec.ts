import {
  mkdtemp,
  readdir,
  realpath,
  readFile,
  writeFile,
  mkdir,
  rm,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { digestOf } from '@evidence/model-core';
import { createCatalogModel } from '@evidence/model-core/testing';
import { createAcceptanceModel } from '../testing/acceptance.js';
import { digestBytes } from '@evidence/schema';
import { planDelivery, type DeliveryPlan } from './deliveryPlan.js';
import { writeDelivery } from './deliverySync.js';

let out: string;
beforeEach(async () => {
  out = await realpath(await mkdtemp(path.join(tmpdir(), 'evidence-draft-')));
});
afterEach(async () => rm(out, { recursive: true, force: true }));

it('syncs deterministically and keeps the last valid tree when any rule blocks the draft', async () => {
  const model = createAcceptanceModel();
  const ready = await planDelivery(model);
  expect(ready).toMatchObject({
    status: 'synced',
    modelDigest: digestOf(model),
  });
  const source = path.join(out, '..', 'model');
  const first = await writeDelivery(out, ready, source);
  expect(first.changedFiles).toContain('openapi.json');
  const manifest = await readFile(path.join(out, 'manifest.json'), 'utf8');
  const outputs = JSON.parse(manifest).outputs;
  expect(Object.keys(outputs)).toContain('openapi.json');
  for (const [file, value] of Object.entries(outputs)) {
    const bytes = await readFile(path.join(out, file));
    expect(value).toEqual({ sha256: digestBytes(bytes), bytes: bytes.length });
  }
  expect((await writeDelivery(out, ready, source)).changedFiles).toEqual([]);
  model.rules[0]!.expression = '(';
  const blocked = await planDelivery(model);
  expect(blocked.status).toBe('blocked');
  expect((await writeDelivery(out, blocked, source)).changedFiles).toEqual([
    'delivery-status.json',
  ]);
  expect(await readFile(path.join(out, 'manifest.json'), 'utf8')).toBe(
    manifest,
  );
  expect(
    JSON.parse(await readFile(path.join(out, 'delivery-status.json'), 'utf8')),
  ).toMatchObject({ status: 'blocked', issues: expect.any(Array) });
});

it('uses the canonical document digest even when syntax blocks delivery', async () => {
  const model = createAcceptanceModel();
  model.manifest.name = '';
  expect(await planDelivery(model)).toMatchObject({
    status: 'blocked',
    modelDigest: digestOf(model),
    issues: [expect.objectContaining({ code: 'FM_INVALID' })],
  });
});

it.each([
  ['before_write', 'previous == null || next.status != "archived"', undefined],
  [
    'on_write',
    'operation == "update" || size(publisher.chapters) >= 0',
    undefined,
  ],
  ['on_write', 'size(publisher.unmodeled) >= 0', 'cel.unknownAttribute'],
  ['before_write', 'undeclared != null', 'cel.undeclaredIdentifier'],
] as const)(
  'checks %s CEL against the aggregate write environment: %s',
  async (event, expression, expected) => {
    const model = createCatalogModel();
    const rule = model.rules.find(({ trigger }) => trigger?.event === event)!;
    rule.expression = expression;
    const plan = await planDelivery(model);
    expect(plan.status).toBe(expected ? 'blocked' : 'synced');
    expect(
      plan.issues
        .filter(({ severity }) => severity === 'error')
        .map(({ code }) => code),
    ).toEqual(expected ? [expected] : []);
  },
);

it('prunes managed obsolete units, preserves unrelated files and rejects a superseded commit', async () => {
  const model = createAcceptanceModel();
  const plan = await planDelivery(model);
  expect(plan.status).toBe('synced');
  await mkdir(path.join(out, 'paths'));
  await writeFile(path.join(out, 'paths', 'obsolete.json'), '{}');
  await writeFile(path.join(out, 'paths', 'notes.md'), 'owner edit');
  await writeFile(
    path.join(out, 'manifest.json'),
    JSON.stringify({
      modelId: plan.modelId,
      outputs: { 'paths/obsolete.json': { sha256: digestBytes('{}') } },
    }),
  );
  await expect(
    writeDelivery(out, plan, undefined, {
      beforeCommit() {
        throw new Error('SOURCE_CHANGED');
      },
    }),
  ).rejects.toThrow('SOURCE_CHANGED');
  expect(await readdir(path.join(out, 'paths'))).toEqual([
    'notes.md',
    'obsolete.json',
  ]);
  await writeDelivery(out, plan);
  expect(await readdir(path.join(out, 'paths'))).not.toContain('obsolete.json');
  expect(await readFile(path.join(out, 'paths', 'notes.md'), 'utf8')).toBe(
    'owner edit',
  );
  await expect(
    writeDelivery(out, { ...plan, modelId: 'other' }),
  ).rejects.toThrow('DELIVERY_MODEL_MISMATCH');
});

// Regression for 2cf78303c. While staged files are pending, a reader still sees the old draft.
it.each([false, true])(
  'holds the draft lock through staging and releases it after publication (abort: %s)',
  async (abort) => {
    const plan = (revision: number): DeliveryPlan => ({
      status: 'synced',
      modelId: 'draft-model',
      modelDigest: `revision-${revision}`,
      issues: [],
      files: ['openapi.json', 'paths/order.json'].map((path) => ({
        path,
        content: `${revision}:${path}`,
      })),
    });
    await writeDelivery(out, plan(1));
    const read = async () =>
      Promise.all(
        [
          'openapi.json',
          'paths/order.json',
          'manifest.json',
          'delivery-status.json',
        ].map((file) => readFile(path.join(out, file), 'utf8')),
      );
    const baseline = await read();
    const ready = Promise.withResolvers<void>();
    const proceed = Promise.withResolvers<void>();
    const staged = writeDelivery(out, plan(2), undefined, {
      async beforeCommit() {
        ready.resolve();
        await proceed.promise;
        if (abort) throw new Error('SOURCE_CHANGED');
      },
    });
    const settled = abort
      ? expect(staged).rejects.toThrow('SOURCE_CHANGED')
      : staged;
    try {
      await ready.promise;
      await expect(writeDelivery(out, plan(3))).rejects.toThrow(
        'DELIVERY_BUSY',
      );
      expect(await read()).toEqual(baseline);
    } finally {
      proceed.resolve();
      await settled;
    }
    if (abort) expect(await read()).toEqual(baseline);
    else
      expect((await read()).slice(0, 2)).toEqual([
        '2:openapi.json',
        '2:paths/order.json',
      ]);
    await writeDelivery(out, plan(3));
    expect((await read()).slice(0, 2)).toEqual([
      '3:openapi.json',
      '3:paths/order.json',
    ]);
  },
);
