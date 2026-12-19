import { mkdtempSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  writeDirectoryAtomically,
  readModelDirectory,
  writeModelDirectory,
} from '@evidence/model-io';
import { API_FIXTURES } from '@evidence/api/testing';
import { bundleOpenApiContract, splitOpenApiContract } from '@evidence/api';
import { fixtureContract } from '@evidence/api/testing';
import { runDiff } from './diffCommand.js';

it('compares model directories as JSON or Markdown without touching inputs', async () => {
  const directory = mkdtempSync(path.join(tmpdir(), 'api-diff-'));
  try {
    const root = `${API_FIXTURES}full-lifecycle/fm`;
    const { document } = await readModelDirectory(root);
    const target = path.join(directory, 'current');
    await writeModelDirectory(target, document);
    const manifest = path.join(target, 'model.json');
    const original = readFileSync(manifest, 'utf8');
    const options = {
      base: root,
      target,
      format: 'json',
    } as const;
    const same = await runDiff(options);
    expect(same.exitCode).toBe(0);
    expect(same.output).toMatchObject({
      hasBreakingChanges: false,
      changes: [],
      details: {},
    });
    const summary = await runDiff({ ...options, format: 'markdown' });
    expect(typeof summary.output).toBe('string');
    expect(readFileSync(manifest, 'utf8')).toBe(original);
    document.manifest.id = 'other';
    await writeModelDirectory(target, document);
    expect(await runDiff(options)).toMatchObject({
      exitCode: 2,
      error: expect.stringContaining('API_MODEL_MISMATCH'),
    });
    writeFileSync(manifest, 'not json');
    expect(await runDiff(options)).toMatchObject({
      exitCode: 2,
      output: {
        valid: false,
        diagnostics: expect.arrayContaining([
          expect.objectContaining({
            code: 'FM_INVALID',
            location: 'model.json',
            message: expect.stringContaining('invalid JSON'),
          }),
        ]),
      },
    });
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

it('returns a tool failure distinct from a breaking change', async () => {
  vi.stubEnv('EVIDENCE_OASDIFF_BIN', '/missing/oasdiff');
  try {
    const root = `${API_FIXTURES}full-lifecycle/fm`;
    const result = await runDiff({
      base: root,
      target: root,
      format: 'json',
    });
    expect(result.exitCode).toBe(2);
    expect(result.error).toContain('oasdiff failed');
    expect(result.output).toBeNull();
  } finally {
    vi.unstubAllEnvs();
  }
});

it.each([
  ['', 'API_DIFF_INPUT_REQUIRED: base'],
  ['relative', 'PATH_NOT_ABSOLUTE: base must be an absolute path'],
])('refuses an invalid diff base %j', async (base, error) => {
  expect(
    await runDiff({ base, target: path.resolve('target'), format: 'json' }),
  ).toEqual({ exitCode: 2, error, output: null });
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
    const options = { base, target, format: 'json' } as const;
    expect(
      await runDiff({ ...options, target: `${API_FIXTURES}full-lifecycle/fm` }),
    ).toMatchObject({
      exitCode: 2,
      error: expect.stringContaining('API_DIFF_INPUT_MISMATCH'),
    });
    expect(await runDiff({ ...options, target: base })).toMatchObject({
      exitCode: 0,
      output: { hasBreakingChanges: false },
    });
    const file = split.pathFileByPath.get('/product-procurements')!;
    const item = JSON.parse(outputs[file]!);
    delete item.post;
    writeDirectoryAtomically(revision, {
      ...outputs,
      [file]: JSON.stringify(item),
    });
    expect(await runDiff({ ...options, format: 'markdown' })).toMatchObject({
      exitCode: 1,
      output: expect.stringContaining('/product-procurements'),
    });
    writeDirectoryAtomically(revision, outputs);
    expect(await runDiff(options)).toMatchObject({
      exitCode: 0,
      output: { hasBreakingChanges: false },
    });
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
