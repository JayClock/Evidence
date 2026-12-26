import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createEmptyDomainModel } from '@evidence/schema';
import { workspacePaths } from '@evidence/model-io';
import { afterEach, beforeEach, expect, it } from 'vitest';
import {
  createProjectCatalog,
  RECENT_PROJECTS_FILE,
} from './projectCatalog.js';
let root: string;
const document = createEmptyDomainModel({
  id: 'desktop-project',
  name: '桌面端项目（Desktop Project）',
});
const now = () => new Date('2026-11-11T08:00:00.000Z');
const store = (starterModelsDirectory = root) =>
  createProjectCatalog({
    starterModelsDirectory,
    recentProjectsFile: path.join(root, RECENT_PROJECTS_FILE),
    draftDirectory: path.join(root, 'drafts'),
    now,
  });
beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'catalog-'));
});
afterEach(() => rm(root, { recursive: true, force: true }));
it('reads legacy summaries, moves reopened projects to the front and retains only twenty', async () => {
  const file = path.join(root, 'workspace-recents.json');
  const legacy = {
    rootPath: root,
    modelDirectory: workspacePaths(root).model,
    name: 'legacy',
    modelId: 'old',
    entityCount: 2,
    relationshipCount: 3,
    ruleCount: 4,
    lastOpenedAt: '2025-01-01T00:00:00.000Z',
  };
  await writeFile(file, JSON.stringify([legacy]));
  const catalog = store();
  expect(await catalog.listRecent()).toEqual([{ ...legacy, exists: false }]);
  for (let i = 1; i <= 19; i++)
    catalog.remember({ root: path.join(root, String(i)), document });
  expect(catalog.remember({ root, document }).project).toEqual({
    ...legacy,
    name: document.manifest.name,
    modelId: 'desktop-project',
    entityCount: 0,
    relationshipCount: 0,
    ruleCount: 0,
    lastOpenedAt: now().toISOString(),
  });
  catalog.remember({ root: path.join(root, '20'), document });
  const recent = await store().listRecent();
  expect(recent.map((p) => p.rootPath)).toEqual([
    path.join(root, '20'),
    root,
    ...Array.from({ length: 18 }, (_, i) => path.join(root, String(19 - i))),
  ]);
  expect(JSON.parse(await readFile(file, 'utf8'))).toHaveLength(20);
});
it('checks availability at read time and removes history without deleting projects', async () => {
  const catalog = store();
  const { model, manifest } = workspacePaths(root);
  await mkdir(model, { recursive: true });
  catalog.remember({ root, document });
  expect(await catalog.listRecent()).toMatchObject([{ exists: true }]);
  await rm(model, { recursive: true });
  expect(await catalog.listRecent()).toMatchObject([{ exists: false }]);
  await mkdir(model);
  await writeFile(manifest, 'owner content');
  expect(await catalog.listRecent()).toMatchObject([{ exists: true }]);
  await catalog.removeRecent(root);
  expect(await store().listRecent()).toEqual([]);
  expect(await readFile(manifest, 'utf8')).toBe('owner content');
});
it.each(['', '{', '[{}]'])('recovers invalid history %j', async (text) => {
  await writeFile(path.join(root, RECENT_PROJECTS_FILE), text);
  const catalog = store();
  expect(await catalog.listRecent()).toEqual([]);
  catalog.remember({ root, document });
  expect(await store().listRecent()).toHaveLength(1);
});
it('lists shipped models with their public template and archetype IDs', () => {
  const starterModelsDirectory = path.resolve(
    import.meta.dirname,
    '../../../../../apps/desktop/starter-models',
  );
  expect(store(starterModelsDirectory).listTemplates()).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ id: 'blank', entityCount: 0 }),
      expect.objectContaining({
        id: 'procurement',
        archetypeId: 'goods-procurement',
      }),
      expect.objectContaining({
        id: 'freight-transport',
        archetypeId: 'freight-transport',
        name: '三方货运调度与托运履约',
      }),
    ]),
  );
});

it('recognizes only direct draft children', async () => {
  const catalog = store();
  const id = 'e0d0675e-06b3-5915-af89-0107287723fe';
  for (const name of ['drafts', 'drafts-other', 'drafts/nested']) {
    const dir = path.join(root, name, id);
    await mkdir(dir, { recursive: true });
    expect(catalog.isDraft(dir)).toBe(name === 'drafts');
  }
  expect(catalog.isDraft(root)).toBe(false);
  expect(
    catalog.remember({ root: path.join(root, 'drafts', id), document }).project
      .draft,
  ).toBe(true);
});
