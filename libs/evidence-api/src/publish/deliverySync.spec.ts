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
import { digestOf } from '@evidence-poc/evidence-model-core';
import { createAcceptanceModel } from '../testing/acceptance.js';
import { digestBytes } from '@evidence-poc/evidence-model-io';
import { planDelivery } from './deliveryPlan.js';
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
