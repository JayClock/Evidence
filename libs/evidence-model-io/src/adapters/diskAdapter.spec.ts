import * as fs from 'node:fs';
import {
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { serializeDomainModel } from '@evidence/model-core';
import {
  createPaymentStory,
  createCatalogModel,
  createProcurementModel,
} from '@evidence/model-core/testing';

import {
  commitModelDirectory,
  modelDigestOf,
  ModelSourceChangedError,
  readModelDirectory,
  writeModelDirectory,
} from '../index.js';

vi.mock('node:fs', async (importOriginal) => {
  const actual = await importOriginal<typeof fs>();
  return { ...actual, renameSync: vi.fn(actual.renameSync) };
});

const canonical = (document: ReturnType<typeof createProcurementModel>) => ({
  ...document,
  entities: [...document.entities].sort((left, right) =>
    left.id.localeCompare(right.id),
  ),
  relationships: [...document.relationships].sort((left, right) =>
    left.id.localeCompare(right.id),
  ),
  rules: [...document.rules].sort((left, right) =>
    left.id.localeCompare(right.id),
  ),
});

const readAll = async (root: string) => {
  const entries = await readdir(root, { recursive: true, withFileTypes: true });

  return entries
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))
    .sort();
};

describe('writeModelDirectory', () => {
  let root: string;

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'evidence-model-'));
  });

  afterEach(async () => {
    await rm(root, { recursive: true, force: true });
  });

  it('returns the verified commit digest and refuses a second write from the old revision', async () => {
    const original = createProcurementModel();
    await writeModelDirectory(root, original);
    const expectedDigest = modelDigestOf(
      (await readModelDirectory(root)).files,
    );
    const next = structuredClone(original);
    next.manifest.name = 'Updated';
    const committed = await commitModelDirectory(root, next, {
      expectedDigest,
    });
    expect(committed.written).toEqual(['model.json']);
    expect(committed.sourceDigest).toBe(
      modelDigestOf((await readModelDirectory(root)).files),
    );
    await expect(
      commitModelDirectory(root, original, { expectedDigest }),
    ).rejects.toBeInstanceOf(ModelSourceChangedError);
    expect((await readModelDirectory(root)).document.manifest.name).toBe(
      'Updated',
    );
  });

  it('restores the original story and its dependents when multi-file publication is interrupted', async () => {
    const original = createProcurementModel();
    const story = createPaymentStory();
    original.stories = [story];
    original.journeys = [
      {
        type: 'journey',
        id: 'finance',
        title: '财务演练',
        rootStoryId: story.id,
        prerequisiteBindings: [],
        roleBindings: [],
      },
    ];
    await writeModelDirectory(root, original);
    const before = await readModelDirectory(root);
    const next = structuredClone(original);
    next.stories[0]!.id = 'revised-payment';
    next.journeys[0]!.rootStoryId = 'revised-payment';
    const journeyFile = join(root, before.sourcePaths.get('finance')!);
    const interrupted = vi.mocked(fs.renameSync);
    const rename = interrupted.getMockImplementation()!;
    interrupted.mockImplementation((source, target) => {
      if (target === journeyFile && String(source).endsWith('/content'))
        throw Error('interrupted at journey publication');
      rename(source, target);
    });
    try {
      await expect(
        commitModelDirectory(root, next, {
          expectedDigest: modelDigestOf(before.files),
          sourcePaths: before.sourcePaths,
        }),
      ).rejects.toThrow('interrupted at journey publication');
    } finally {
      interrupted.mockReset();
    }
    expect((await readModelDirectory(root)).files).toEqual(before.files);
    expect((await readAll(root)).some((file) => file.includes('.stage-'))).toBe(
      false,
    );
  });

  it('writes the manifest and the three source trees', async () => {
    const result = await writeModelDirectory(root, createProcurementModel());

    expect(result.written).toContain('model.json');
    expect(result.written).toContain(
      'entities/evidence-contract--procurement.json',
    );
    expect(result.written).toContain(
      'relationships/relation--request-references-contract.json',
    );
    expect(result.written).toContain('rules/rule--payment-completed.json');
    expect(result.removed).toEqual([]);
    expect((await readAll(root)).some((path) => path.includes('.tmp-'))).toBe(
      false,
    );
  });

  it('commits against the original bytes of unchanged domain stories', async () => {
    const model = createCatalogModel();
    const story = model.domainStories?.[0];
    if (!story) throw new Error('Expected catalog domain story');
    const file = 'domain-stories/domain-story--publish.json';
    await writeModelDirectory(root, model);
    const bytes = JSON.stringify(
      Object.fromEntries(Object.entries(story).reverse()),
    );
    await writeFile(join(root, file), bytes);
    const digest = async () =>
      modelDigestOf((await readModelDirectory(root)).files);
    model.manifest.name = 'First edit';
    const first = await commitModelDirectory(root, model, {
      expectedDigest: await digest(),
    });
    expect(first.unchanged).toContain(file);
    expect(await readFile(join(root, file), 'utf8')).toBe(bytes);
    expect(first.sourceDigest).toBe(await digest());
    expect(first.savedDocument).toEqual(
      (await readModelDirectory(root)).document,
    );
    model.manifest.name = 'Second edit';
    const second = await commitModelDirectory(root, model, {
      expectedDigest: first.sourceDigest,
    });
    expect(second.sourceDigest).toBe(await digest());
    await writeFile(join(root, file), bytes + ' ');
    model.manifest.name = 'Must not overwrite';
    await expect(
      commitModelDirectory(root, model, {
        expectedDigest: second.sourceDigest,
      }),
    ).rejects.toBeInstanceOf(ModelSourceChangedError);
    expect((await readModelDirectory(root)).document.manifest.name).toBe(
      'Second edit',
    );
  });

  it('preserves untouched domain story bytes and detects external changes', async () => {
    const model = createCatalogModel();
    const file = 'domain-stories/domain-story--publish.json';
    await writeModelDirectory(root, model);
    const bytes = JSON.stringify(model.domainStories![0]);
    await writeFile(join(root, file), bytes);
    const loaded = await readModelDirectory(root);
    expect(loaded.document.domainStories).toEqual(model.domainStories);
    expect((await writeModelDirectory(root, model)).unchanged).toContain(file);
    expect(await readFile(join(root, file), 'utf8')).toBe(bytes);
    model.domainStories![0]!.title = '改版';
    expect((await writeModelDirectory(root, model)).written).toEqual([file]);
    await expect(
      writeModelDirectory(root, model, { expectedFiles: loaded.files }),
    ).rejects.toThrow(ModelSourceChangedError);
    delete model.domainStories;
    expect((await writeModelDirectory(root, model)).removed).toEqual([file]);
  });
  it('writes, updates and removes an individual story file', async () => {
    const model = createProcurementModel();
    await writeModelDirectory(root, model);
    model.stories.push(createPaymentStory());
    const path = 'stories/story--payment.json';
    expect((await writeModelDirectory(root, model)).written).toEqual([path]);
    model.stories[0]!.title = '申请付款';
    expect((await writeModelDirectory(root, model)).written).toEqual([path]);
    expect((await readModelDirectory(root)).document.stories).toEqual(
      model.stories,
    );
    model.stories = [];
    expect((await writeModelDirectory(root, model)).removed).toEqual([path]);
  });

  it('reads back an equivalent document', async () => {
    const model = createProcurementModel();

    await writeModelDirectory(root, model);

    const parsed = await readModelDirectory(root);

    expect(parsed.issues).toEqual([]);
    expect(canonical(parsed.document)).toEqual(canonical(model));
  });

  it('is idempotent: a second write touches nothing', async () => {
    const model = createProcurementModel();

    await writeModelDirectory(root, model);

    const second = await writeModelDirectory(root, model);

    expect(second.written).toEqual([]);
    expect(second.removed).toEqual([]);
    expect(second.unchanged.length).toBe(serializeDomainModel(model).length);
  });

  it('only rewrites the file that changed', async () => {
    const model = createProcurementModel();

    await writeModelDirectory(root, model);

    const edited = createProcurementModel();

    edited.entities.find(
      (entity) => entity.id === '186b3e07-8be8-5cea-ad93-f899c416d066',
    )!.label = '付款申请';

    const result = await writeModelDirectory(root, edited);

    expect(result.written).toEqual([
      'entities/evidence-fulfillment-request--payment.json',
    ]);
    expect(
      JSON.parse(
        await readFile(
          join(root, 'entities/evidence-fulfillment-request--payment.json'),
          'utf8',
        ),
      ).label,
    ).toBe('付款申请');
  });

  it('removes files of deleted objects', async () => {
    const model = createProcurementModel();

    await writeModelDirectory(root, model);

    const reduced = createProcurementModel();

    reduced.entities = reduced.entities.filter(
      (entity) => entity.id !== '3c0e5263-42ec-5f9e-aeb0-40fcae87db65',
    );
    reduced.relationships = reduced.relationships.filter(
      (relationship) =>
        relationship.sourceRef !== '3c0e5263-42ec-5f9e-aeb0-40fcae87db65' &&
        relationship.targetRef !== '3c0e5263-42ec-5f9e-aeb0-40fcae87db65',
    );

    const result = await writeModelDirectory(root, reduced);

    expect(result.removed).toEqual([
      'entities/participant-party--seller-sales.json',
    ]);
  });

  it('keeps ignored JSON outside stale-file cleanup and retained destinations', async () => {
    const model = createProcurementModel();
    await writeModelDirectory(root, model);
    const relative = 'entities/generated/scratch.json';
    await mkdir(join(root, 'entities/generated'));
    await writeFile(join(root, relative), 'unmanaged');
    const snapshot = await readModelDirectory(root);
    expect((await writeModelDirectory(root, model)).removed).toEqual([]);
    await expect(
      commitModelDirectory(root, model, {
        sourcePaths: new Map([[model.entities[0]!.id, relative]]),
        expectedDigest: snapshot.sourceDigest,
      }),
    ).rejects.toThrow('MODEL_UNSAFE_PATH');
    expect(await readFile(join(root, relative), 'utf8')).toBe('unmanaged');
  });
  it('never touches trees owned by other skills', async () => {
    await writeModelDirectory(root, createProcurementModel());
    await mkdir(join(root, 'validation'), { recursive: true });
    await writeFile(join(root, 'validation', 'suite.json'), '{}');

    const reduced = createProcurementModel();

    reduced.entities = reduced.entities.filter(
      (entity) => entity.id !== '3c0e5263-42ec-5f9e-aeb0-40fcae87db65',
    );
    reduced.relationships = reduced.relationships.filter(
      (relationship) =>
        relationship.sourceRef !== '3c0e5263-42ec-5f9e-aeb0-40fcae87db65' &&
        relationship.targetRef !== '3c0e5263-42ec-5f9e-aeb0-40fcae87db65',
    );

    const result = await writeModelDirectory(root, reduced);

    expect(result.removed).not.toContain('validation/suite.json');
    expect(await readFile(join(root, 'validation', 'suite.json'), 'utf8')).toBe(
      '{}',
    );
  });

  it('sorts keys when requested', async () => {
    await writeModelDirectory(root, createProcurementModel(), {
      sortKeys: true,
    });

    const manifest = JSON.parse(
      await readFile(join(root, 'model.json'), 'utf8'),
    ) as Record<string, unknown>;

    expect(Object.keys(manifest)).toEqual([
      'entryContextRefs',
      'id',
      'name',
      'ruleLanguage',
      'type',
    ]);
  });

  it('reports a missing source tree instead of throwing', async () => {
    await rm(root, { recursive: true, force: true });
    root = await mkdtemp(join(tmpdir(), 'evidence-model-'));

    const parsed = await readModelDirectory(root);

    expect(parsed.document.entities).toEqual([]);
    expect(parsed.issues.map((issue) => issue.message)).toEqual([
      'model.json is required at the model root.',
    ]);
  });
});
