import {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  rmSync,
  readFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { exampleRoot } from '../../tests/support/fulfillmentExamples.js';
import {
  initializeWorkspace,
  readModelDirectory,
  writeModelDirectory,
} from '@evidence/model-io';
import { API_FIXTURES } from '@evidence/api/testing';
import { deliveryStatusFile, planDelivery } from '@evidence/api';
import { digestBytes, prettyCanonicalJson } from '@evidence/schema';
import { compareDiffTargets, OasdiffError } from '../index.js';

it('compares model directories and returns the full diff without touching inputs', async () => {
  const directory = mkdtempSync(path.join(tmpdir(), 'api-diff-'));
  try {
    const root = `${API_FIXTURES}full-lifecycle/fm`;
    const { document } = await readModelDirectory(root);
    const target = path.join(directory, 'current');
    await writeModelDirectory(target, document);
    const manifest = path.join(target, 'model.json');
    const original = readFileSync(manifest, 'utf8');
    const options = { base: root, target };
    expect(await compareDiffTargets(options)).toMatchObject({
      kind: 'compared',
      diff: {
        hasBreakingChanges: false,
        changes: [],
        changelog: expect.any(String),
        details: {},
        baseModelDigest: expect.any(String),
        targetModelDigest: expect.any(String),
      },
    });
    expect(readFileSync(manifest, 'utf8')).toBe(original);
    document.manifest.id = 'other';
    await writeModelDirectory(target, document);
    await expect(compareDiffTargets(options)).rejects.toThrow(
      'API_MODEL_MISMATCH',
    );
    writeFileSync(manifest, 'not json');
    expect(await compareDiffTargets(options)).toMatchObject({
      kind: 'invalid-model',
      diagnostics: expect.arrayContaining([
        expect.objectContaining({
          code: 'FM_INVALID',
          location: 'model.json',
          message: expect.stringContaining('invalid JSON'),
        }),
      ]),
    });
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

it('returns a tool failure distinct from a breaking change', async () => {
  vi.stubEnv('EVIDENCE_OASDIFF_BIN', '/missing/oasdiff');
  try {
    const root = `${API_FIXTURES}full-lifecycle/fm`;
    const comparison = compareDiffTargets({ base: root, target: root });
    await expect(comparison).rejects.toBeInstanceOf(OasdiffError);
    await expect(comparison).rejects.toThrow('oasdiff failed');
  } finally {
    vi.unstubAllEnvs();
  }
});

it.each([
  ['', 'API_DIFF_INPUT_REQUIRED: base'],
  ['relative', 'PATH_NOT_ABSOLUTE: base must be an absolute path'],
])('refuses an invalid diff base %j', async (base, error) => {
  await expect(
    compareDiffTargets({ base, target: path.resolve('target') }),
  ).rejects.toThrow(error);
});

it('compares two independently rebuilt model releases using oasdiff', async () => {
  const directory = mkdtempSync(path.join(tmpdir(), 'api-service-diff-'));
  try {
    const releases = await Promise.all(
      ['v1', 'v2'].map(async (version) => {
        const source = path.join(
          exampleRoot(`order-evolution/${version}`),
          '.evidence',
          'model',
        );
        const { document, issues } = await readModelDirectory(source);
        expect(issues).toEqual([]);
        const root = path.join(directory, version);
        mkdirSync(root);
        const workspace = await initializeWorkspace(root, document);
        const plan = await planDelivery(
          (await readModelDirectory(workspace.model)).document,
        );
        if (plan.status !== 'synced') throw Error(JSON.stringify(plan.issues));
        expect(plan.files.map(({ path }) => path)).toEqual(['openapi.json']);
        mkdirSync(workspace.release, { recursive: true });
        const entry = path.join(workspace.release, 'openapi.json');
        const bytes = plan.files[0]!.content;
        writeFileSync(entry, bytes);
        const status = path.join(workspace.release, deliveryStatusFile);
        writeFileSync(
          status,
          prettyCanonicalJson({
            status: plan.status,
            modelId: plan.modelId,
            modelDigest: plan.modelDigest,
            outputs: { 'openapi.json': digestBytes(bytes) },
          }),
        );
        return {
          root: workspace.root,
          entry,
          status,
          model: workspace.model,
          bytes,
        };
      }),
    );
    const base = releases[0]!;
    const target = releases[1]!;
    await expect(
      compareDiffTargets({ base: base.entry, target: target.model }),
    ).rejects.toThrow('API_DIFF_INPUT_MISMATCH');
    expect(
      await compareDiffTargets({ base: base.root, target: base.entry }),
    ).toMatchObject({
      kind: 'compared',
      diff: { hasBreakingChanges: false, changes: [] },
    });
    expect(
      await compareDiffTargets({ base: base.root, target: target.root }),
    ).toMatchObject({
      kind: 'compared',
      diff: {
        changes: expect.arrayContaining([
          expect.objectContaining({ id: expect.any(String) }),
        ]),
      },
    });
    expect(
      await compareDiffTargets({ base: target.entry, target: base.entry }),
    ).toMatchObject({
      kind: 'compared',
      diff: { hasBreakingChanges: true },
    });
    for (const { entry, bytes } of releases)
      expect(readFileSync(entry, 'utf8')).toBe(bytes);
    const recorded = readFileSync(base.status, 'utf8');
    writeFileSync(base.entry, target.bytes);
    for (const operand of [base.root, base.entry]) {
      await expect(
        compareDiffTargets({ base: operand, target: target.root }),
      ).rejects.toThrow(/^OPENAPI_BASELINE_MODIFIED:/);
    }
    expect(readFileSync(base.status, 'utf8')).toBe(recorded);
    expect(readFileSync(base.entry, 'utf8')).toBe(target.bytes);
    const standalone = path.join(base.root, 'standalone.json');
    writeFileSync(standalone, target.bytes);
    await expect(
      compareDiffTargets({ base: standalone, target: target.root }),
    ).resolves.toMatchObject({ kind: 'compared', diff: { changes: [] } });
    rmSync(base.status);
    await expect(
      compareDiffTargets({ base: base.root, target: target.root }),
    ).rejects.toThrow(/^OPENAPI_BASELINE_UNOWNED:/);
    const legacy = {
      ...JSON.parse(base.bytes),
      paths: { '/orders': { $ref: './paths/orders.json' } },
    };
    const units = path.join(path.dirname(base.entry), 'paths');
    mkdirSync(units);
    writeFileSync(path.join(units, 'orders.json'), '{}');
    writeFileSync(base.entry, JSON.stringify(legacy));
    await expect(
      compareDiffTargets({ base: base.root, target: target.root }),
    ).rejects.toThrow('OPENAPI_SPLIT_OBSOLETE');
    rmSync(base.entry);
    await expect(
      compareDiffTargets({ base: base.root, target: target.root }),
    ).rejects.toThrow('OPENAPI_BASELINE_MISSING');
    await expect(
      compareDiffTargets({ base: base.entry, target: target.entry }),
    ).rejects.toThrow('OPENAPI_BASELINE_MISSING');
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}, 15000);
