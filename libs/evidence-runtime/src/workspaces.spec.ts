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
  readWorkspaceSnapshot,
  saveWorkspace,
  workspaceFingerprint,
  createWorkspace,
  ModelSourceChangedError,
} from './workspaces.js';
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

describe('workspace persistence', () => {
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

  it('reads the canonical root, model and issues', async () => {
    expect(await readWorkspaceSnapshot(projectRoot)).toMatchObject({
      root: await realpath(projectRoot),
      document: domainModel(),
      issues: [],
    });
  });
  it('refuses a folder without .evidence/model/model.json', async () => {
    const empty = path.join(tempRoot, 'empty');
    await writeModelDirectory(empty, createEmptyDomainModel());
    await expect(readWorkspaceSnapshot(empty)).rejects.toThrow(
      '.evidence/model',
    );
  });
  it('writes only changed files and stays idempotent', async () => {
    const document = domainModel();
    expect((await saveWorkspace(projectRoot, document)).written).toEqual([]);
    const second = await saveWorkspace(projectRoot, document);
    expect(second.written).toEqual([]);
    expect(second.removed).toEqual([]);
    expect(second.unchanged).toContain(
      'entities/evidence-contract--contract.json',
    );
    const renamed: DomainModelDocument = {
      ...document,
      entities: document.entities.map((entity) =>
        entity.id === '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a'
          ? { ...entity, label: '采购合同' }
          : entity,
      ),
    };
    const third = await saveWorkspace(projectRoot, renamed);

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
  });
  it('refuses to save a snapshot after an external change and does not load merge markers', async () => {
    const opened = await readWorkspaceSnapshot(projectRoot);
    const file = path.join(
      workspacePaths(projectRoot).model,
      'entities/evidence-contract--contract.json',
    );
    const edited = (await readFile(file, 'utf8')).replace(
      '采购协议',
      'outside edit',
    );
    await writeFile(file, edited);

    const save = saveWorkspace(
      projectRoot,
      opened.document,
      opened.sourceDigest,
    );
    await expect(save).rejects.toBeInstanceOf(ModelSourceChangedError);
    await expect(save).rejects.toThrow('WORKSPACE_CHANGED');
    expect(await readFile(file, 'utf8')).toBe(edited);
    await writeFile(file, '<<<<<<< HEAD');
    await expect(readWorkspaceSnapshot(projectRoot)).rejects.toThrow();
    expect(await readFile(file, 'utf8')).toBe('<<<<<<< HEAD');
  });
  it('fingerprints the source tree so external writes are detectable', async () => {
    expect(await workspaceFingerprint(projectRoot)).not.toBeNull();

    const entityFile = path.join(
      workspacePaths(projectRoot).model,
      'entities/evidence-contract--contract.json',
    );
    const before = await workspaceFingerprint(projectRoot);
    const contents = await readFile(entityFile, 'utf8');

    await writeFile(entityFile, contents.replace('采购协议', '采购协议 v2'));

    expect(await workspaceFingerprint(projectRoot)).not.toBe(before);

    await expect(
      workspaceFingerprint(path.join(tempRoot, 'missing')),
    ).rejects.toThrow();
  });
  it('refuses a folder that already holds a model or a claimed directory', async () => {
    await expect(createWorkspace(projectRoot, domainModel())).rejects.toThrow(
      'WORKSPACE_ALREADY_EXISTS',
    );
    await expect(
      createWorkspace(projectRoot, domainModel(), { createDirectory: true }),
    ).rejects.toMatchObject({ code: 'EEXIST' });
  });
  it('rejects a regular file as a workspace without modifying it', async () => {
    const file = path.join(tempRoot, 'notes.txt');
    await writeFile(file, 'owner content');
    await expect(readWorkspaceSnapshot(file)).rejects.toThrow();
    await expect(saveWorkspace(file, domainModel())).rejects.toThrow();
    expect(await readFile(file, 'utf8')).toBe('owner content');
  });
  it('opens a blank start instead of calling it a broken tree', async () => {
    const root = path.join(tempRoot, 'blank');
    await mkdir(root);
    await createWorkspace(root, createEmptyDomainModel({ name: '空白模型' }));
    expect(await readWorkspaceSnapshot(root)).toMatchObject({
      document: { entities: [] },
      issues: [],
    });
  });
});
