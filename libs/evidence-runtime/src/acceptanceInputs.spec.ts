import {
  mkdtempSync,
  cpSync,
  rmSync,
  writeFileSync,
  readFileSync,
  appendFileSync,
  readdirSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { expect, it, onTestFinished } from 'vitest';
import { openWorkspace } from '@evidence/model-io';
import { suiteManifest } from '@evidence/acceptance';
import { acceptanceInputs } from './acceptanceInputs.js';
import { deliverySource } from './delivery.js';

function fixture(mode: 'full' | 'tests' | 'model' = 'full') {
  const root = mkdtempSync(resolve(tmpdir(), 'acceptance-source-'));
  onTestFinished(() => rmSync(root, { recursive: true, force: true }));
  const copy = (relative: string) =>
    cpSync(
      resolve(
        import.meta.dirname,
        '../../../examples/performance-agreement/.evidence',
        relative,
      ),
      resolve(root, '.evidence', relative),
      { recursive: true },
    );
  copy('model');
  if (mode !== 'model') copy('acceptance/' + suiteManifest);
  if (mode === 'full') copy('delivery/release');
  return openWorkspace(root);
}

it('checks the actual executable suite and referenced OpenAPI units, never Bruno files or a digest sidecar', async () => {
  const w = fixture();

  const manifest = resolve(w.acceptance, suiteManifest);
  const current = await acceptanceInputs(w.root);
  writeFileSync(resolve(w.acceptance, 'collection.bru'), 'modified');
  await current.verify();
  expect(current.current.identity.contractMode).toBe('published');
  const equivalent = JSON.stringify({ projection: current.current.suite });
  writeFileSync(manifest, equivalent);
  expect((await acceptanceInputs(w.root)).current.identity).toEqual(
    current.current.identity,
  );
  const tampered = JSON.parse(equivalent);
  tampered.projection.flows[0].steps[0].assertions['$.total'] = 123;
  writeFileSync(manifest, JSON.stringify(tampered));
  await expect(acceptanceInputs(w.root)).rejects.toThrow(
    'ACCEPTANCE_INPUT_STALE',
  );
  writeFileSync(manifest, equivalent);
  const file = resolve(
    w.release,
    'paths',
    readdirSync(resolve(w.release, 'paths'))[0]!,
  );
  writeFileSync(
    file,
    JSON.stringify({
      ...JSON.parse(readFileSync(file, 'utf8')),
      description: 'edited',
    }),
  );
  await expect(acceptanceInputs(w.root)).rejects.toThrow(
    'ACCEPTANCE_INPUT_STALE',
  );
  rmSync(resolve(w.release, 'openapi.json'));
  await expect(acceptanceInputs(w.root)).rejects.toThrow(
    'ACCEPTANCE_INPUT_STALE',
  );
}, 20000);

it('detects input changes between capture and handoff, including model-only baselines and tests-only workspaces', async () => {
  const w = fixture('tests'),
    base = fixture('model');
  const inputs = await acceptanceInputs(w.root, base.root);
  expect(inputs.current.identity.contractMode).toBe('manifest');
  expect(inputs.baseline?.identity.contractMode).toBe('manifest');
  await inputs.verify();
  for (const file of [
    w.manifest,
    base.manifest,
    resolve(w.acceptance, suiteManifest),
  ]) {
    const content = readFileSync(file);
    appendFileSync(file, ' ');
    await expect(inputs.verify()).rejects.toThrow('ACCEPTANCE_INPUT_CHANGED');
    writeFileSync(file, content);
  }
  writeFileSync(w.config, '{"acceptance":{"timeoutMs":7000}}');
  await expect(inputs.verify()).rejects.toThrow('ACCEPTANCE_INPUT_CHANGED');
}, 20000);

it('checks generation under a second short read section before the first request', async () => {
  const w = fixture();
  const { sourceDigest } = await deliverySource(w.root);
  let generation = 0;
  const inputs = await acceptanceInputs(w.root, undefined, {
    sourceDigest,
    isCurrent: () => true,
    publication: { read: (collect) => collect(++generation) },
  });
  expect(generation).toBe(1);
  await expect(inputs.verify()).rejects.toThrow('ACCEPTANCE_INPUT_CHANGED');
  expect(generation).toBe(2);
}, 20000);
