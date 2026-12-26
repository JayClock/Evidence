import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { expect, it } from 'vitest';
import {
  createEvidenceTools,
  TOOL_NAMES,
  type EvidenceMcpAppClient,
} from '@evidence/mcp';
import {
  createPaymentStory,
  createProcurementModel,
} from '@evidence/model-core/testing';
import {
  storyStepInstanceId,
  strictValidateDomainModel,
} from '@evidence/model-core';
import { applyModelPatches } from '@evidence/model-session';
import { isRecord } from '@evidence/schema';
import { openEditor } from './editor.js';
import { bindWorkspaceMcp } from './workspaceMcp.js';
import { createWorkspace, readWorkspaceSnapshot } from './workspaces.js';

function fixture() {
  const document = createProcurementModel();
  const base = createPaymentStory();
  const [sign, request, confirm] = base.steps;
  const title = '财务演练';
  document.stories = [
    { ...base, id: 'signing', steps: [sign!] },
    {
      ...base,
      id: 'requests',
      title,
      prerequisites: [{ storyId: 'signing' }],
      steps: [
        {
          ...request!,
          basedOn: ['signing#sign'],
          narration: '保留 requests#request 原文',
        },
      ],
    },
    {
      ...base,
      id: 'payments',
      prerequisites: [{ storyId: 'requests' }],
      steps: [{ ...confirm!, basedOn: ['requests#request', 'signing#sign'] }],
    },
    {
      ...base,
      id: 'after-deadline',
      kind: 'breach_branch',
      forkedFrom: { storyId: 'requests', stepId: 'request' },
      steps: [
        { ...confirm!, id: 'late-confirm', basedOn: ['requests#request'] },
      ],
    },
  ];
  document.journeys = [
    {
      type: 'journey',
      id: 'finance',
      title,
      rootStoryId: 'payments',
      roleBindings: [],
      prerequisiteBindings: [
        { targetRef: 'requests#signing', stepId: 'sign' },
        { targetRef: 'requests', stepId: 'request' },
      ],
    },
    {
      type: 'journey',
      id: 'request-only',
      title: '只走请款',
      rootStoryId: 'requests',
      roleBindings: [],
      prerequisiteBindings: [],
    },
  ];
  const read = {
    type: 'read_story' as const,
    id: 'read-request',
    title: '查阅请款',
    origin: 'authored' as const,
    primaryContextRef: base.primaryContextRef,
    prerequisites: [{ storyId: 'requests' }],
    steps: [
      {
        id: 'get',
        sequence: 1,
        actorRef: request!.actorRef,
        deniedActorRefs: [request!.targetActorRef!],
        readKind: 'canonical_detail' as const,
        targetEntityRef: request!.workObjectRef,
        sourceStepRef: 'requests#request',
      },
    ],
  };
  document.readStories = [
    read,
    {
      ...read,
      id: 'read-finance',
      prerequisites: [{ storyId: 'finance' }],
      steps: [{ ...read.steps[0]!, sourceStepRef: undefined }],
    },
  ];
  return document;
}

it('commits previewed typed references together, reopens on disk, and undoes once', async () => {
  const root = mkdtempSync(path.join(tmpdir(), 'mcp-rename-flow-'));
  const document = fixture();
  expect(strictValidateDomainModel(document).issues).toEqual([]);
  try {
    await createWorkspace(root, document);
    const editor = await openEditor(root);
    const initial = editor.snapshot();
    const binding = bindWorkspaceMcp(editor);
    try {
      const client = {
        getDomainModel: (options) =>
          binding.handle(initial.sessionId, {
            method: 'get_domain_model',
            ...options,
          }),
        commitOperator: (request) =>
          binding.handle(initial.sessionId, {
            method: 'commit_model_operator',
            request,
          }),
        readModelDiagnostics: () =>
          Promise.reject(new Error('sensors not run in this test')),
      } as Pick<
        EvidenceMcpAppClient,
        'getDomainModel' | 'commitOperator' | 'readModelDiagnostics'
      >;
      const tools = createEvidenceTools(client as EvidenceMcpAppClient);
      const tool = (name: string) => tools.find((item) => item.name === name)!;
      const preview = tool(TOOL_NAMES.previewFlowRename);
      const commit = tool(TOOL_NAMES.rename_flow);
      const replay = tool(TOOL_NAMES.evaluateRuleOrScenario);
      const before = (
        await replay.run({ mode: 'scenario', storyId: 'finance' })
      ).value;
      expect(before).toMatchObject({
        steps: expect.arrayContaining([
          expect.objectContaining({
            ref: 'requests#request',
            status: 201,
            values: expect.objectContaining({ requested_minor_units: 200 }),
          }),
        ]),
      });

      const rename = {
        source: { kind: 'story', id: 'requests' },
        mode: 'id',
        newId: 'finance-requests',
      };
      const { value } = await preview.run({ rename });
      const { previewRevision, changes } = value as {
        previewRevision: string;
        changes: { path: string; before: string; after: string }[];
      };
      expect(value).toMatchObject({
        externalReferenceWarning: expect.stringContaining('外部'),
      });
      expect(editor.snapshot()).toEqual(initial);
      expect(changes.map(({ path }) => path).sort()).toEqual(
        [
          `/stories/${initial.document.stories.findIndex(({ id }) => id === 'requests')}/id`,
          `/stories/${initial.document.stories.findIndex(({ id }) => id === 'after-deadline')}/forkedFrom/storyId`,
          `/stories/${initial.document.stories.findIndex(({ id }) => id === 'after-deadline')}/steps/0/basedOn/0`,
          `/stories/${initial.document.stories.findIndex(({ id }) => id === 'payments')}/prerequisites/0/storyId`,
          `/stories/${initial.document.stories.findIndex(({ id }) => id === 'payments')}/steps/0/basedOn/0`,
          '/journeys/0/prerequisiteBindings/0/targetRef',
          '/journeys/0/prerequisiteBindings/1/targetRef',
          '/journeys/1/rootStoryId',
          `/readStories/${initial.document.readStories.findIndex(({ id }) => id === 'read-request')}/prerequisites/0/storyId`,
          `/readStories/${initial.document.readStories.findIndex(({ id }) => id === 'read-request')}/steps/0/sourceStepRef`,
        ].sort(),
      );
      expect(await commit.run({ rename, previewRevision })).toMatchObject({
        value: {
          success: true,
          revision: 1,
          undoable: true,
          renameChanges: changes,
          createdIds: [],
          checkStatus: 'unavailable',
        },
      });
      expect(editor.snapshot().document).toEqual(
        applyModelPatches(
          initial.document,
          changes.map(({ path, after }) => ({
            op: 'replace',
            path,
            value: after,
          })),
        ),
      );
      const after = (await replay.run({ mode: 'scenario', storyId: 'finance' }))
        .value;
      if (!isRecord(before) || !Array.isArray(before.steps) || !isRecord(after))
        throw Error('Missing replay steps');
      const oldRef = 'requests#request';
      const newRef = 'finance-requests#request';
      const oldInstance = storyStepInstanceId(oldRef, {});
      const newInstance = storyStepInstanceId(newRef, {});
      // The typed provenance moves with the request. Values and conclusions must not.
      const expected = JSON.stringify(before.steps, (key, value: unknown) => {
        if (key === 'storyId' && value === rename.source.id)
          return rename.newId;
        if (
          value === oldRef &&
          ['ref', 'stepRef', 'fromStepRef', 'toStepRef', 'reference'].includes(
            key,
          )
        )
          return newRef;
        if (
          value === oldInstance &&
          ['instanceId', 'requestInstanceId'].includes(key)
        )
          return newInstance;
        if (key === 'parentInstanceIds' && Array.isArray(value))
          return value.map((id) => (id === oldInstance ? newInstance : id));
        return value;
      });
      expect(after.steps).toEqual(JSON.parse(expected));
      await expect(
        replay.run({ mode: 'scenario', storyId: 'requests' }),
      ).rejects.toThrow('没有找到故事');

      const reopened = await openEditor(root, { readOnly: true });
      try {
        const { document: saved } = reopened.snapshot();
        expect(
          saved.stories.find(({ id }) => id === 'finance-requests')?.steps[0]
            ?.narration,
        ).toBe('保留 requests#request 原文');
        expect(
          saved.readStories.find(({ id }) => id === 'read-request')?.steps[0],
        ).toMatchObject({
          sourceStepRef: 'finance-requests#request',
          actorRef: document.readStories[0]!.steps[0]!.actorRef,
          deniedActorRefs: document.readStories[0]!.steps[0]!.deniedActorRefs,
        });
        expect(strictValidateDomainModel(saved).issues).toEqual([]);
      } finally {
        await reopened.close();
      }
      editor.edit({
        method: 'model.undo',
        params: {
          sessionId: initial.sessionId,
          operationId: 'undo-rename',
          expectedRevision: 1,
        },
      });
      await editor.flush();
      expect(editor.snapshot().canUndo).toBe(false);
      expect((await readWorkspaceSnapshot(root)).document).toEqual(
        initial.document,
      );
    } finally {
      binding.close();
      await editor.close();
    }
  } finally {
    rmSync(root, { force: true, recursive: true });
  }
});
