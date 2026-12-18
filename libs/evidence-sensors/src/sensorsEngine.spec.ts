import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { createAcceptanceModel } from '@evidence/api/testing';
import { buildDeliveryRoutes } from '@evidence/api';
import { mkdtempSync, rmSync } from 'node:fs';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { onTestFinished } from 'vitest';
import { writeModelDirectory } from '@evidence/model-io';
import { createSensorsEngine } from './sensorsEngine.js';

const goldenModel = fileURLToPath(
  new URL(
    '../../evidence-model-core/tests/fixtures/models/valid-traceable-subscription',
    import.meta.url,
  ),
);

describe('createSensorsEngine', () => {
  it('reads the model directly and needs no interpreter', async () => {
    const engine = createSensorsEngine({
      now: () => new Date('2026-11-11T09:00:00.000Z'),
    });

    const outcome = await engine.runFullSensors({
      modelRoot: goldenModel,
      scopeRefs: ['96f16a76-8ee3-583d-a94a-b482dd97066e'],
    });

    expect(outcome.report.timestamp).toBe('2026-11-11T09:00:00.000Z');
    expect(outcome.report.passed).toBe(true);
    expect(outcome.report.unavailableSensors).toEqual([]);
    expect(outcome.keyData?.keyDataCount).toBe(14);
  });

  it('checks saved entry contexts only when requested and rejects an empty manifest scope', async () => {
    const engine = createSensorsEngine();
    const input = { target: 'api', modelRoot: goldenModel } as const;
    await expect(engine.checkStageGate(input)).resolves.toMatchObject({
      passed: false,
      scopeRefs: [],
    });
    await expect(
      engine.checkStageGate({ ...input, scopeRefs: 'manifest' }),
    ).resolves.toMatchObject({
      passed: true,
      scopeRefs: ['96f16a76-8ee3-583d-a94a-b482dd97066e'],
    });
    const root = mkdtempSync(path.join(tmpdir(), 'empty-api-gate-'));
    onTestFinished(() => rmSync(root, { recursive: true, force: true }));
    const modelRoot = path.join(root, '.evidence/model');
    const document = createAcceptanceModel();
    document.manifest.entryContextRefs = [];
    await writeModelDirectory(modelRoot, document);
    const empty = await engine.checkStageGate({
      target: 'api',
      modelRoot,
      scopeRefs: 'manifest',
    });
    expect(empty.passed).toBe(false);
    expect(empty.errors).toContain(
      'no scope supplied; downstream never consumes an unbounded model',
    );
  });

  it('does not turn a draft refresh or an obsolete saved report into release authorization', async () => {
    const engine = createSensorsEngine();
    const document = createAcceptanceModel();
    const route = buildDeliveryRoutes(document).find(
      (route) =>
        route.method === 'POST' &&
        route.fields.some(
          (field) => field.required && field.valueType !== 'timestamp',
        ),
    )!;
    const field = route.fields.find(
      (field) => field.required && field.valueType !== 'timestamp',
    )!;
    const baseline = structuredClone(document);
    const entity = baseline.entities.find(
      (entity) => entity.id === route.entityRef,
    )!;
    entity.attributes!.find(({ name }) => name === field.name)!.required =
      false;
    const root = mkdtempSync(path.join(tmpdir(), 'selected-api-gate-'));
    onTestFinished(() => rmSync(root, { recursive: true, force: true }));
    const modelRoot = path.join(root, '.evidence/model');
    await writeModelDirectory(modelRoot, document);
    const gate = await engine.checkStageGate({
      target: 'api',
      modelRoot,
      scopeRefs: [route.contextRef],
      baseDocument: baseline,
    });
    expect(gate.passed).toBe(false);

    expect(
      gate.errors.some((error) => error.startsWith('API_BREAKING_CHANGE:')),
    ).toBe(true);
    const checked = await engine.runFullSensors({
      modelRoot: goldenModel,
      scopeRefs: ['96f16a76-8ee3-583d-a94a-b482dd97066e'],
    });
    const stale = await engine.checkStageGate({
      target: 'api',
      modelRoot: goldenModel,
      scopeRefs: ['96f16a76-8ee3-583d-a94a-b482dd97066e'],
      fmCheck: { ...checked.fmCheck!, modelDigest: 'old' },
    });
    expect(stale.passed).toBe(false);
    expect(stale.errors).toContain('FM 检查与当前模型摘要不一致，请重新检查。');
  });

  it('does not demand publication of dormant entities', async () => {
    const engine = createSensorsEngine();
    const input = {
      modelRoot: goldenModel,
      scopeRefs: ['96f16a76-8ee3-583d-a94a-b482dd97066e'],
    };
    const apiGate = await engine.checkStageGate({ ...input, target: 'api' });
    expect(apiGate.errors).toEqual([]);
  });
});
