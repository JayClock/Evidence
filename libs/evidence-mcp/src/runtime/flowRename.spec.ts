import {
  FlowRenameCommitSchema,
  type FlowRenameRequest,
} from '@evidence/model-session/contracts';
import {
  createPaymentStory,
  createProcurementModel,
} from '@evidence/model-core/testing';
import {
  resolveJourneyLineage,
  strictValidateDomainModel,
} from '@evidence/model-core';
import type { DomainModelDocument } from '@evidence/schema';
import { expect, it, vi } from 'vitest';
import { createEvidenceTools, TOOL_NAMES } from '../server/toolset.js';
import { createInProcessMcpSession } from './inProcessMcpSession.js';

function createDocument() {
  const document = createProcurementModel();
  const payment = createPaymentStory();
  document.stories = [payment];
  document.journeys = [
    {
      type: 'journey',
      title: payment.title,
      id: 'finance',
      rootStoryId: payment.id,
      prerequisiteBindings: [],
      roleBindings: [],
    },
  ];
  document.readStories = [
    {
      type: 'read_story',
      id: 'lookup',
      title: '查阅 finance',
      origin: 'ai_derived',
      primaryContextRef: payment.primaryContextRef,
      prerequisites: [{ storyId: 'finance', alias: 'ledger' }],
      steps: [
        {
          id: 'get',
          sequence: 1,
          actorRef: payment.steps[0]!.actorRef,
          targetEntityRef: payment.steps[0]!.workObjectRef,
          readKind: 'canonical_detail',
        },
      ],
    },
  ];
  return document;
}

function fixture(document: DomainModelDocument = createDocument()) {
  const maintainReads = vi.fn(() => []);
  const session = createInProcessMcpSession({
    rootPath: '/repo',
    modelRoot: '/repo/.evidence/model',
    initial: { document, revision: 1 },
    maintainReads,
  });
  const tools = createEvidenceTools(session.client);
  return {
    ...session,
    maintainReads,
    preview: tools.find(({ name }) => name === TOOL_NAMES.previewFlowRename)!,
    commit: tools.find(({ name }) => name === TOOL_NAMES.rename_flow)!,
  };
}

const rename = {
  source: { kind: 'journey', id: 'finance' },
  mode: 'id',
  newId: 'ledger-flow',
} as const;

it('moves a journey and its generated read reference without changing the same-titled story or regenerating reads', async () => {
  const { preview, commit, getSnapshot, maintainReads } = fixture();
  const before = getSnapshot();
  const result = await preview.run({ rename });
  expect(getSnapshot()).toEqual(before);
  expect(result.value).toMatchObject({
    changes: [
      { path: '/journeys/0/id', before: 'finance', after: 'ledger-flow' },
      {
        path: '/readStories/0/prerequisites/0/storyId',
        before: 'finance',
        after: 'ledger-flow',
      },
    ],
  });
  const confirmed = FlowRenameCommitSchema.safeParse({
    rename,
    previewRevision: findRevision(result.value),
  });
  expect(confirmed.success).toBe(true);
  if (!confirmed.success) throw confirmed.error;
  expect(await commit.run(confirmed.data)).toMatchObject({
    value: { success: true, revision: 2, createdIds: [] },
  });
  const { document } = getSnapshot();
  expect(document.stories).toEqual(before.document.stories);
  expect(document.readStories[0]).toEqual({
    ...before.document.readStories[0],
    prerequisites: [{ storyId: 'ledger-flow', alias: 'ledger' }],
  });
  expect(document.journeys).toEqual([
    { ...before.document.journeys[0], id: 'ledger-flow' },
  ]);
  expect(maintainReads).not.toHaveBeenCalled();
});

it('rewrites owned role slots and scoped input references without treating an independent alias as a story ID', async () => {
  const document = createDocument();
  const original = document.stories[0]!;
  const receipt = original.steps[2]!;
  const context = 'e46db8a0-bbfc-402a-a68d-790d92d83153';
  const role = '3c5054b8-c11e-46e9-a5d7-c367ac802288';
  document.entities.push(
    {
      type: 'entity',
      id: context,
      key: 'context.assembly',
      name: 'Assembly',
      label: '合编',
      category: 'context',
      kind: 'pre_contract',
    },
    {
      type: 'entity',
      id: role,
      key: 'role.payment-proof',
      name: 'Payment Proof',
      label: '付款凭证',
      category: 'role',
      kind: 'evidence',
      contextRef: context,
    },
  );
  document.relationships.push({
    type: 'relationship',
    id: 'relation.confirmation-slot',
    kind: 'plays_role',
    label: '作为付款凭证',
    sourceRef: receipt.workObjectRef,
    targetRef: role,
  });
  document.stories.push(
    {
      ...original,
      id: 'provider',
      inputs: [{ id: 'request', entityRef: original.steps[1]!.workObjectRef }],
      steps: [receipt],
    },
    {
      ...original,
      id: 'caller',
      primaryContextRef: context,
      prerequisites: [{ storyId: original.id, stepId: 'request' }],
      steps: [
        {
          ...receipt,
          id: 'slot',
          workObjectRef: role,
          basedOn: ['payment#request'],
          values: {},
        },
      ],
    },
    { ...original, id: 'independent' },
    {
      ...original,
      id: 'alias-user',
      prerequisites: [
        { storyId: 'independent', stepId: 'request', alias: 'payment' },
      ],
      steps: [{ ...receipt, basedOn: ['payment#request'] }],
    },
  );
  document.journeys.push({
    type: 'journey',
    id: 'delegated-finance',
    title: '协作付款',
    rootStoryId: 'caller',
    prerequisiteBindings: [],
    roleBindings: [
      {
        slotStepRef: 'caller#slot',
        providerStoryId: 'provider',
        returnStepId: 'confirm',
        inputBindings: { request: 'payment#request' },
      },
    ],
  });
  expect(strictValidateDomainModel(document).issues).toEqual([]);
  const { preview, commit, getSnapshot } = fixture(document);
  for (const [id, newId, field, previous, replacement] of [
    [
      'payment',
      'request-origin',
      'inputBindings/request',
      'payment#request',
      'request-origin#request',
    ],
    [
      'provider',
      'receipt-provider',
      'providerStoryId',
      'provider',
      'receipt-provider',
    ],
    [
      'caller',
      'payment-caller',
      'slotStepRef',
      'caller#slot',
      'payment-caller#slot',
    ],
  ] as const) {
    const operation = { source: { kind: 'story', id }, mode: 'id', newId };
    const result = await preview.run({ rename: operation });
    expect(result.value).toMatchObject({
      changes: expect.arrayContaining([
        {
          path: `/journeys/1/roleBindings/0/${field}`,
          before: previous,
          after: replacement,
        },
      ]),
    });
    expect(
      await commit.run({
        rename: operation,
        previewRevision: findRevision(result.value),
      }),
    ).toMatchObject({ value: { success: true } });
  }
  const migrated = getSnapshot().document;
  expect(migrated.stories.find(({ id }) => id === 'alias-user')).toEqual(
    document.stories.find(({ id }) => id === 'alias-user'),
  );
  expect(
    resolveJourneyLineage(migrated, 'delegated-finance').steps.map(
      ({ ref }) => ref,
    ),
  ).toEqual([
    'request-origin#sign',
    'request-origin#request',
    'payment-caller/@slot/receipt-provider#confirm',
  ]);
});

function findRevision(value: unknown) {
  if (typeof value === 'object' && value && 'previewRevision' in value)
    return value.previewRevision;
  throw Error('Missing preview revision');
}

it('rejects invalid identity, duplicate IDs, stale previews and destinations not covered by confirmation', async () => {
  const { preview, commit, getSnapshot, replace } = fixture();
  const before = getSnapshot();
  const invalid: [FlowRenameRequest, string][] = [
    [
      { ...rename, source: { kind: 'story', id: 'finance' } },
      'flowRename.sourceNotFound',
    ],
    [
      { ...rename, source: { kind: 'journey', id: 'missing' } },
      'flowRename.sourceNotFound',
    ],
    [{ ...rename, newId: 'payment' }, 'flowRename.idTaken'],
    [{ ...rename, newId: before.document.rules[0]!.id }, 'flowRename.idTaken'],
  ];
  for (const [candidate, code] of invalid)
    expect(await preview.run({ rename: candidate })).toMatchObject({
      isError: true,
      value: { code },
    });
  const previewRevision = findRevision((await preview.run({ rename })).value);
  expect(
    await commit.run({
      rename: { ...rename, newId: 'unconfirmed' },
      previewRevision,
    }),
  ).toMatchObject({
    isError: true,
    value: { code: 'flowRename.stalePreview' },
  });
  expect(getSnapshot()).toEqual(before);
  replace({
    document: { ...before.document, readme: '并行编辑' },
    revision: 2,
  });
  const updated = getSnapshot();
  expect(await commit.run({ rename, previewRevision })).toMatchObject({
    isError: true,
    value: { code: 'flowRename.stalePreview' },
  });
  expect(getSnapshot()).toEqual(updated);
});

it('changes only the display title, without touching references or other flows', async () => {
  const { preview, commit, getSnapshot } = fixture();
  const before = getSnapshot();
  const title = {
    source: { kind: 'journey', id: 'finance' },
    mode: 'title',
    newTitle: '财务演练新标题',
  };
  const result = await preview.run({ rename: title });
  expect(result.value).toMatchObject({
    changes: [
      { path: '/journeys/0/title', before: '正常付款', after: title.newTitle },
    ],
  });
  expect(result.value).not.toHaveProperty('externalReferenceWarning');
  expect(
    await commit.run({
      rename: title,
      previewRevision: findRevision(result.value),
    }),
  ).toMatchObject({ value: { success: true } });
  const expected = before.document;
  expected.journeys[0]!.title = title.newTitle;
  expect(getSnapshot().document).toEqual(expected);
});
