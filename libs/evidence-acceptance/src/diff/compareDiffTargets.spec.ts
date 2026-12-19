import { mkdtempSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  writeDirectoryAtomically,
  readModelDirectory,
  writeModelDirectory,
} from '@evidence/model-io';
import { API_FIXTURES, fixtureContract } from '@evidence/api/testing';
import { bundleOpenApiContract, splitOpenApiContract } from '@evidence/api';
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

it('compares a standalone baseline with split revisions and detects a removed operation', async () => {
  const directory = mkdtempSync(path.join(tmpdir(), 'api-service-diff-'));
  try {
    const { document } = await readModelDirectory(
      `${API_FIXTURES}full-lifecycle/fm`,
    );
    const contract = fixtureContract(document).openapi;
    const split = splitOpenApiContract(contract);
    const outputs = Object.fromEntries(
      split.files.map(({ path, content }) => [path, content]),
    );
    const base = path.join(directory, 'baseline.json');
    const revision = path.join(directory, 'candidate');
    const target = path.join(revision, 'openapi.json');
    writeFileSync(base, JSON.stringify(bundleOpenApiContract(split.files)));
    const options = { base, target };
    await expect(
      compareDiffTargets({
        ...options,
        target: API_FIXTURES + 'full-lifecycle/fm',
      }),
    ).rejects.toThrow('API_DIFF_INPUT_MISMATCH');
    expect(
      await compareDiffTargets({ ...options, target: base }),
    ).toMatchObject({
      kind: 'compared',
      diff: { hasBreakingChanges: false },
    });
    const file = split.pathFileByPath.get('/product-procurements')!;
    const item = JSON.parse(outputs[file]!);
    delete item.post;
    writeDirectoryAtomically(revision, {
      ...outputs,
      [file]: JSON.stringify(item),
    });
    expect(await compareDiffTargets(options)).toMatchObject({
      kind: 'compared',
      diff: {
        hasBreakingChanges: true,
        changelog: expect.stringContaining('/product-procurements'),
      },
    });
    writeDirectoryAtomically(revision, outputs);
    expect(await compareDiffTargets(options)).toMatchObject({
      kind: 'compared',
      diff: { hasBreakingChanges: false },
    });
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
