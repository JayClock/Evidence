import {
  mkdir,
  mkdtemp,
  readFile,
  realpath,
  rm,
  writeFile,
} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import {
  createEmptyDomainModel,
  type DomainModelDocument,
} from '@evidence/schema';
import { workspacePaths, writeModelDirectory } from '@evidence/model-io';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  createProjectStore as recents,
  RECENT_PROJECTS_FILE,
  type ProjectStoreOptions,
} from './projectStoreService.js';
import {
  readWorkspaceSnapshot,
  workspaceFingerprint,
  saveWorkspace,
  createWorkspace,
  ModelSourceChangedError,
} from '@evidence/runtime';
import { deriveModelId } from '@evidence/schema';
import type { CreateProjectInput } from '@evidence/desktop-contracts/projects';
import { createStarterModels } from './starterModels.js';

// Exercise the same runtime operations and recent-project bookkeeping separately.
function createProjectStore(options: ProjectStoreOptions) {
  const store = recents(options);
  const failure = (error: unknown) => ({
    success: false as const,
    error: String(error),
    conflict: error instanceof ModelSourceChangedError,
  });
  return {
    ...store,
    async open(root: string) {
      try {
        const snapshot = await readWorkspaceSnapshot(root);
        return {
          ...store.remember(snapshot),
          issues: snapshot.issues,
          sourceDigest: snapshot.sourceDigest,
        };
      } catch (e) {
        return failure(e);
      }
    },
    async create(input: CreateProjectInput) {
      try {
        const doc = createStarterModels(
          options.starterModelsDirectory,
        ).createStarterDocument(input.templateId ?? 'blank', {
          name: input.name,
          modelId: input.modelId ?? deriveModelId(input.name),
        });
        return store.remember(
          await createWorkspace(input.targetPath, doc, {
            createDirectory: input.createDirectory,
          }),
        );
      } catch (e) {
        return failure(e);
      }
    },
    async write(root: string, doc: DomainModelDocument, digest?: string) {
      try {
        return {
          success: true as const,
          ...(await saveWorkspace(root, doc, digest)),
        };
      } catch (e) {
        return failure(e);
      }
    },
    fingerprint: (root: string) => workspaceFingerprint(root).catch(() => null),
  };
}
const starterModelsDirectory = path.resolve(
  import.meta.dirname,
  '../../../../apps/desktop/starter-models',
);

const domainModel = (): DomainModelDocument => ({
  ...createEmptyDomainModel({
    id: 'desktop-project',
    name: '桌面端项目（Desktop Project）',
    entryContextRefs: ['e0d0675e-06b3-5915-af89-0107287723fe'],
  }),
  entities: [
    {
      type: 'entity',
      id: 'e0d0675e-06b3-5915-af89-0107287723fe',
      key: 'context.procurement',
      category: 'context',
      kind: 'contract',
      name: 'Procurement',
      label: '采购',
      rootRefs: ['35f8cb1d-50ea-5a11-a3d0-20b967bfd12a'],
    },
    {
      type: 'entity',
      id: '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',
      key: 'evidence.contract',
      category: 'evidence',
      kind: 'contract',
      name: 'Procurement Contract',
      label: '采购协议',
      contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
      attributes: [
        {
          name: 'signed_at',
          timeRole: 'occurrence',
          label: '签署时间（Signed At）',
          meaning: '双方签署后由采购方登记。',
          valueType: 'timestamp',
          required: true,
          keyData: true,
        },
      ],
    },
  ],
});

describe('projectStore', () => {
  let tempRoot: string;
  let projectRoot: string;

  beforeEach(async () => {
    tempRoot = await mkdtemp(path.join(os.tmpdir(), 'evidence-desktop-'));
    projectRoot = path.join(tempRoot, 'repo');
    await writeModelDirectory(workspacePaths(projectRoot).model, domainModel());
  });

  afterEach(async () => {
    await rm(tempRoot, { recursive: true, force: true });
  });

  const store = () =>
    createProjectStore({
      starterModelsDirectory,
      recentProjectsFile: path.join(tempRoot, RECENT_PROJECTS_FILE),
      now: () => new Date('2026-11-11T08:00:00.000Z'),
    });

  it('opens a model source tree and remembers the project', async () => {
    const projectStore = store();
    const result = await projectStore.open(projectRoot);

    expect(result.success).toBe(true);

    if (!result.success) {
      return;
    }

    expect(result.project).toMatchObject({
      name: '桌面端项目（Desktop Project）',
      modelId: 'desktop-project',
      entityCount: 2,
      relationshipCount: 0,
      ruleCount: 0,
      lastOpenedAt: '2026-11-11T08:00:00.000Z',
    });
    expect(result.project.modelDirectory).toBe(
      await realpath(workspacePaths(projectRoot).model),
    );
    expect(result.issues).toEqual([]);

    const recent = await projectStore.listRecent();

    expect(recent.map(({ rootPath }) => rootPath)).toEqual([
      await realpath(projectRoot),
    ]);

    const persisted = JSON.parse(
      await readFile(path.join(tempRoot, RECENT_PROJECTS_FILE), 'utf8'),
    );

    expect(persisted).toHaveLength(1);
  });

  it('checks availability at read time and removes history without deleting projects', async () => {
    const projectStore = store();
    const opened = await projectStore.open(projectRoot);
    if (!opened.success) throw new Error(opened.error);
    expect(await projectStore.listRecent()).toMatchObject([{ exists: true }]);
    const targetPath = path.join(tempRoot, 'default', 'another');
    const created = await projectStore.create({
      targetPath,
      createDirectory: true,
      name: 'Another',
    });
    if (!created.success) throw new Error(created.error);
    expect(
      await projectStore.create({
        targetPath,
        createDirectory: true,
        name: 'Collision',
      }),
    ).toMatchObject({ success: false });
    await rm(opened.project.modelDirectory, { recursive: true });
    expect(await projectStore.listRecent()).toMatchObject([
      { exists: true },
      { exists: false },
    ]);
    await projectStore.removeRecent(opened.project.rootPath);
    expect(await store().listRecent()).toMatchObject([
      { rootPath: created.project.rootPath, exists: true },
    ]);
    await projectStore.removeRecent(created.project.rootPath);
    await expect(
      readFile(workspacePaths(targetPath).manifest, 'utf8'),
    ).resolves.toContain('Another');
  });

  it('refuses a folder without .evidence/model/model.json', async () => {
    const empty = path.join(tempRoot, 'empty');

    await writeModelDirectory(empty, createEmptyDomainModel());

    const result = await store().open(empty);

    expect(result.success).toBe(false);

    if (!result.success) {
      expect(result.error).toContain('.evidence/model');
    }
  });

  it('writes only changed files and stays idempotent', async () => {
    const projectStore = store();
    const document = domainModel();
    const first = await projectStore.write(projectRoot, document);

    expect(first.success).toBe(true);

    if (!first.success) {
      return;
    }

    expect(first.written).toEqual([]);

    const second = await projectStore.write(projectRoot, document);

    expect(second.success).toBe(true);

    if (second.success) {
      expect(second.written).toEqual([]);
      expect(second.removed).toEqual([]);
      expect(second.unchanged).toContain(
        'entities/evidence-contract--contract.json',
      );
    }

    const renamed: DomainModelDocument = {
      ...document,
      entities: document.entities.map((entity) =>
        entity.id === '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a'
          ? { ...entity, label: '采购合同' }
          : entity,
      ),
    };
    const third = await projectStore.write(projectRoot, renamed);

    expect(third.success).toBe(true);

    if (third.success) {
      expect(third.written).toEqual([
        'entities/evidence-contract--contract.json',
      ]);
      expect(third.unchanged).toEqual(
        expect.arrayContaining([
          'model.json',
          'entities/context-contract--procurement.json',
        ]),
      );

      const contents = await readFile(
        path.join(
          workspacePaths(projectRoot).model,
          'entities/evidence-contract--contract.json',
        ),
        'utf8',
      );

      expect(contents).toContain('采购合同');
    }
  });

  it('refuses to save a snapshot after an external change and does not load merge markers', async () => {
    const projectStore = store();
    const opened = await projectStore.open(projectRoot);
    if (!opened.success) throw new Error(opened.error);
    const file = path.join(
      workspacePaths(projectRoot).model,
      'entities/evidence-contract--contract.json',
    );
    const edited = (await readFile(file, 'utf8')).replace(
      '采购协议',
      'outside edit',
    );
    await writeFile(file, edited);
    const result = await projectStore.write(
      projectRoot,
      opened.document,
      opened.sourceDigest,
    );
    expect(result).toMatchObject({
      success: false,
      error: expect.stringContaining('WORKSPACE_CHANGED'),
    });
    expect(await readFile(file, 'utf8')).toBe(edited);
    await writeFile(file, '<<<<<<< HEAD');
    expect(await projectStore.open(projectRoot)).toMatchObject({
      success: false,
    });
    expect(await readFile(file, 'utf8')).toBe('<<<<<<< HEAD');
  });

  it('fingerprints the source tree so external writes are detectable', async () => {
    const projectStore = store();

    expect(await projectStore.fingerprint(projectRoot)).not.toBeNull();

    const entityFile = path.join(
      workspacePaths(projectRoot).model,
      'entities/evidence-contract--contract.json',
    );
    const before = await projectStore.fingerprint(projectRoot);
    const contents = await readFile(entityFile, 'utf8');

    await writeFile(entityFile, contents.replace('采购协议', '采购协议 v2'));

    expect(await projectStore.fingerprint(projectRoot)).not.toBe(before);
    expect(
      await projectStore.fingerprint(path.join(tempRoot, 'missing')),
    ).toBeNull();
  });
});

describe('projectStore.create', () => {
  let tempRoot: string;

  beforeEach(async () => {
    tempRoot = await mkdtemp(
      path.join(os.tmpdir(), 'evidence-desktop-create-'),
    );
  });

  afterEach(async () => {
    await rm(tempRoot, { recursive: true, force: true });
  });

  const store = () =>
    createProjectStore({
      starterModelsDirectory,
      recentProjectsFile: path.join(tempRoot, RECENT_PROJECTS_FILE),
      now: () => new Date('2026-11-11T08:00:00.000Z'),
    });

  it('writes a starter source tree and remembers it', async () => {
    const projectRoot = path.join(tempRoot, 'procurement-model');
    const workflows = path.join(projectRoot, '.github/workflows');
    await mkdir(workflows, { recursive: true });
    await writeFile(path.join(workflows, 'ci.yml'), 'user CI');
    const projectStore = store();
    const result = await projectStore.create({
      targetPath: projectRoot,
      name: '采购履约模型',
      modelId: 'procurement-demo',
      templateId: 'procurement',
    });

    expect(result.success).toBe(true);

    if (!result.success) {
      return;
    }

    expect(result.project).toMatchObject({
      name: '采购履约模型',
      modelId: 'procurement-demo',
      entityCount: result.document.entities.length,
      lastOpenedAt: '2026-11-11T08:00:00.000Z',
    });
    expect(result.project.modelDirectory).toBe(
      await realpath(workspacePaths(projectRoot).model),
    );

    const manifest = JSON.parse(
      await readFile(
        path.join(workspacePaths(projectRoot).model, 'model.json'),
        'utf8',
      ),
    );

    expect(manifest.id).toBe('procurement-demo');
    expect(result.document.entities.length).toBeGreaterThan(0);
    expect(await readFile(path.join(workflows, 'ci.yml'), 'utf8')).toBe(
      'user CI',
    );
    expect(
      await readFile(
        path.join(workflows, 'evidence-contract-gate.yml'),
        'utf8',
      ),
    ).toContain('revision: .evidence/delivery/release/openapi.json');

    const [recent] = await projectStore.listRecent();

    expect(recent?.rootPath).toBe(await realpath(projectRoot));

    const reopened = await projectStore.open(projectRoot);

    expect(reopened.success).toBe(true);

    if (reopened.success) {
      expect(reopened.document.entities.map(({ id }) => id).sort()).toEqual(
        result.document.entities.map(({ id }) => id).sort(),
      );
    }
  });

  it('derives the manifest id when the caller names none', async () => {
    const root = path.join(tempRoot, 'unnamed');
    await mkdir(root);
    const result = await store().create({
      targetPath: root,
      name: 'Procurement',
      templateId: 'blank',
    });

    expect(result.success).toBe(true);

    if (result.success) {
      expect(result.project.modelId).toBe('procurement');
    }
  });

  it('refuses a folder that already holds a model', async () => {
    const projectRoot = path.join(tempRoot, 'taken');

    await writeModelDirectory(workspacePaths(projectRoot).model, domainModel());

    const result = await store().create({
      targetPath: projectRoot,
      name: '采购履约模型',
      templateId: 'procurement',
    });

    expect(result.success).toBe(false);

    if (!result.success) {
      expect(result.error).toContain('WORKSPACE_ALREADY_EXISTS');
    }
  });

  it('rejects a regular file as a workspace without modifying it', async () => {
    const file = path.join(tempRoot, 'notes.txt');
    await writeFile(file, 'owner content');
    const original = await readFile(file);
    expect((await store().open(file)).success).toBe(false);
    expect((await store().write(file, domainModel())).success).toBe(false);
    expect(await readFile(file)).toEqual(original);
  });

  it('opens a blank start instead of calling it a broken tree', async () => {
    const projectRoot = path.join(tempRoot, 'blank-model');
    await mkdir(projectRoot);
    const projectStore = store();

    await projectStore.create({
      targetPath: projectRoot,
      name: '空白模型',
      templateId: 'blank',
    });

    const result = await projectStore.open(projectRoot);

    expect(result.success).toBe(true);

    if (result.success) {
      expect(result.document.entities).toEqual([]);
      expect(result.issues).toEqual([]);
    }
  });
});
